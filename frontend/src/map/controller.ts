import {
  Map as MapLibreMap,
  NavigationControl,
  Popup,
  type ExpressionSpecification,
  type GeoJSONSource,
  type MapLayerMouseEvent,
} from 'maplibre-gl'
import { color, motion, prefersReducedMotion } from '../../design/tokens/tokens'
import { RISK_COLOR } from '../trip/explain'
import { heatmapWeight, heatPoints, type HeatmapLayer } from '../trip/heatmap'
import { buildTrack, type Track } from '../trip/track'
import type { TripPlan } from '../trip/types'
import { atlasStyle, BASEMAP_URL } from './basemap'
import { checkpointPoints, endPoints, planBounds, routeLines, truckPoints } from './features'
import { checkpointDetails } from './popup'
import { casingGradient, riskGradient, riskStops } from './routeStyle'

const CONTINENTAL_US: [number, number, number, number] = [-125, 24, -66, 50]
const FONT = ['Noto Sans Bold']
/** The column and dock sit outside the map, so only the floating controls need room. */
const FIT_PADDING = { left: 24, right: 64, top: 72, bottom: 24 }
const EMPTY = { type: 'FeatureCollection' as const, features: [] }

/**
 * Owns the MapLibre map. React hands it a trip once; the slider then calls setHour many times a
 * second, which only moves trucks and re-weights the heatmap: no React renders, no data uploads
 * for the heatmap.
 */
export class TripMapController {
  private readonly map: MapLibreMap
  private readonly ready: Promise<void>
  private plan: TripPlan | null = null
  private tracks: Track[] = []
  private hour = 0
  private heatLayer: HeatmapLayer = 'risk'
  private selectedRouteId = ''

  constructor(container: HTMLElement) {
    this.map = new MapLibreMap({
      container,
      style: BASEMAP_URL,
      transformStyle: (_previous, next) => atlasStyle(next),
      bounds: CONTINENTAL_US,
      attributionControl: { customAttribution: `Routes © TomTom · Weather © Open-Meteo · Build ${__APP_VERSION__}` },
    })
    this.map.addControl(new NavigationControl({ showCompass: false }))
    this.ready = new Promise((resolve) => this.map.once('load', () => resolve()))
    void this.ready.then(() => this.addLayers())
  }

  async showPlan(plan: TripPlan): Promise<void> {
    await this.ready
    this.plan = plan
    this.tracks = plan.routes.map((route) => buildTrack(route, plan.departure))
    this.hour = 0
    this.source('routes').setData(routeLines(plan))
    this.source('checkpoints').setData(checkpointPoints(plan))
    this.source('ends').setData(endPoints(plan))
    this.source('heat').setData(heatPoints(plan.forecast, this.heatLayer))
    this.applySelection()
    this.applyHour()
    this.map.fitBounds(planBounds(plan), {
      padding: FIT_PADDING,
      duration: prefersReducedMotion() ? 0 : motion.camera,
    })
  }

  setHour(hour: number): void {
    this.hour = hour
    if (this.plan && this.map.getLayer('heat')) this.applyHour()
  }

  async setHeatLayer(layer: HeatmapLayer): Promise<void> {
    this.heatLayer = layer
    await this.ready
    if (this.plan) this.source('heat').setData(heatPoints(this.plan.forecast, layer))
  }

  async selectRoute(routeId: string): Promise<void> {
    this.selectedRouteId = routeId
    await this.ready
    this.applySelection()
  }

  destroy(): void {
    this.map.remove()
  }

  /** The chosen route is drawn in risk colours over an ink casing; the others are dashed ink. */
  private applySelection(): void {
    const route = this.plan?.routes.find((r) => r.id === this.selectedRouteId)
    if (!route) return
    this.source('selected').setData({
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: route.path },
      properties: {},
    })
    this.map.setPaintProperty('route-casing', 'line-gradient', casingGradient())
    this.map.setPaintProperty('route-risk', 'line-gradient', riskGradient(riskStops(route)))
    this.map.setFilter('route-alternates', ['!=', ['get', 'routeId'], route.id])

    const onSelected: ExpressionSpecification = ['==', ['get', 'routeId'], route.id]
    this.map.setPaintProperty('checkpoints', 'circle-radius', ['case', onSelected, 5, 3])
    this.map.setPaintProperty('checkpoints', 'circle-stroke-width', ['case', onSelected, 2, 1.2])
    this.map.setPaintProperty('checkpoints', 'circle-stroke-opacity', ['case', onSelected, 1, 0.6])
    this.map.setLayoutProperty('checkpoints', 'circle-sort-key', ['case', onSelected, 1, 0])
    this.map.setPaintProperty('trucks', 'circle-color', ['case', onSelected, color.accent, color.ink3])
  }

  private applyHour(): void {
    this.source('trucks').setData(truckPoints(this.tracks, this.hour))
    this.map.setPaintProperty('heat', 'heatmap-weight', heatmapWeight(this.hour))
  }

  private source(id: string): GeoJSONSource {
    return this.map.getSource(id) as GeoJSONSource
  }

  private addLayers(): void {
    for (const id of ['heat', 'routes', 'checkpoints', 'ends', 'trucks']) {
      this.map.addSource(id, { type: 'geojson', data: EMPTY })
    }
    // line-progress, which the risk gradient reads, needs line metrics.
    this.map.addSource('selected', { type: 'geojson', data: EMPTY, lineMetrics: true })
    // Weather and routes go under the place names, so the names stay readable.
    const labels = this.map.getStyle().layers.find((layer) => layer.type === 'symbol')?.id

    this.map.addLayer(
      {
        id: 'heat',
        type: 'heatmap',
        source: 'heat',
        paint: {
          'heatmap-weight': heatmapWeight(0),
          'heatmap-radius': ['interpolate', ['exponential', 2], ['zoom'], 3, 14, 6, 60, 9, 260],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 3, 0.6, 9, 1],
          'heatmap-color': [
            'interpolate', ['linear'], ['heatmap-density'],
            0, 'rgba(0,0,0,0)',
            0.2, RISK_COLOR.moderate,
            0.45, RISK_COLOR.high,
            0.7, RISK_COLOR.severe,
            1, RISK_COLOR.no_travel,
          ],
          'heatmap-opacity': 0.6,
        },
      },
      labels,
    )
    this.map.addLayer(
      {
        id: 'route-alternates',
        type: 'line',
        source: 'routes',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': color.ink, 'line-opacity': 0.45, 'line-width': 2, 'line-dasharray': [3, 2.5] },
      },
      labels,
    )
    for (const [id, width] of [['route-casing', 9], ['route-risk', 6]] as const) {
      this.map.addLayer(
        {
          id,
          type: 'line',
          source: 'selected',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-width': width, 'line-gradient': casingGradient(0) },
        },
        labels,
      )
    }
    this.map.addLayer({
      id: 'checkpoints',
      type: 'circle',
      source: 'checkpoints',
      paint: {
        'circle-color': color.panel,
        'circle-radius': 3,
        'circle-stroke-color': color.ink,
        'circle-stroke-width': 1.2,
      },
    })
    this.map.addLayer({
      id: 'ends',
      type: 'circle',
      source: 'ends',
      paint: {
        'circle-radius': 6,
        'circle-color': ['match', ['get', 'end'], 'origin', color.ink, color.panel],
        'circle-stroke-color': color.ink,
        'circle-stroke-width': ['match', ['get', 'end'], 'origin', 0, 2.5],
      },
    })
    this.map.addLayer({
      id: 'trucks',
      type: 'circle',
      source: 'trucks',
      paint: {
        'circle-color': color.ink3,
        'circle-radius': 11,
        'circle-stroke-color': color.panel,
        'circle-stroke-width': 2,
        'circle-opacity': ['case', ['get', 'arrived'], 0.55, 1],
      },
    })
    this.map.addLayer({
      id: 'truck-numbers',
      type: 'symbol',
      source: 'trucks',
      layout: {
        'text-field': ['to-string', ['get', 'number']],
        'text-font': FONT,
        'text-size': 12,
        'text-allow-overlap': true,
        'text-ignore-placement': true,
      },
      paint: { 'text-color': color.onAccent },
    })
    this.applySelection()

    this.map.on('click', 'checkpoints', (event) => this.showCheckpoint(event))
    this.map.on('mouseenter', 'checkpoints', () => (this.map.getCanvas().style.cursor = 'pointer'))
    this.map.on('mouseleave', 'checkpoints', () => (this.map.getCanvas().style.cursor = ''))
  }

  private showCheckpoint(event: MapLayerMouseEvent): void {
    const feature = event.features?.[0]
    if (!feature || !this.plan) return
    const { routeId, index } = feature.properties as { routeId: string; index: number }
    const number = this.plan.routes.findIndex((route) => route.id === routeId) + 1
    const checkpoint = this.plan.routes[number - 1].checkpoints[index]
    new Popup({ maxWidth: '260px' })
      .setLngLat(checkpoint.position)
      .setDOMContent(checkpointDetails(checkpoint, number))
      .addTo(this.map)
  }
}
