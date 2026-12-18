import {
  Map as MapLibreMap,
  NavigationControl,
  Popup,
  type ExpressionSpecification,
  type GeoJSONSource,
  type MapLayerMouseEvent,
} from 'maplibre-gl'
import { RISK_COLOR, RISK_LEVELS } from '../trip/explain'
import { heatmapWeight, heatPoints, type HeatmapLayer } from '../trip/heatmap'
import { buildTrack, type Track } from '../trip/track'
import type { TripPlan } from '../trip/types'
import { atlasStyle, BASEMAP_URL } from './basemap'
import { checkpointPoints, planBounds, routeLines, truckPoints } from './features'
import { checkpointDetails } from './popup'

const CONTINENTAL_US: [number, number, number, number] = [-125, 24, -66, 50]
const ROUTE_COLOR = '#1f3a5f'
const OTHER_ROUTE_COLOR = '#8a96a3'
const FONT = ['Noto Sans Bold']
/** Room for the layer picker and legend above, and the slider below. */
const FIT_PADDING = { top: 110, bottom: 150, left: 50, right: 60 }

const riskColor: ExpressionSpecification = [
  'match',
  ['get', 'level'],
  ...RISK_LEVELS.flatMap((level, i) => [i, RISK_COLOR[level]]),
  RISK_COLOR.low,
] as unknown as ExpressionSpecification

const isSelected = (routeId: string): ExpressionSpecification => ['==', ['get', 'routeId'], routeId]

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
    this.source('heat').setData(heatPoints(plan.forecast, this.heatLayer))
    this.applyHour()
    this.map.fitBounds(planBounds(plan), { padding: FIT_PADDING, duration: 600 })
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
    const selected = isSelected(routeId)
    this.map.setPaintProperty('route-line', 'line-color', ['case', selected, ROUTE_COLOR, OTHER_ROUTE_COLOR])
    this.map.setPaintProperty('route-line', 'line-width', ['case', selected, 6, 3.5])
    this.map.setLayoutProperty('route-line', 'line-sort-key', ['case', selected, 1, 0])
    this.map.setPaintProperty('trucks', 'circle-color', ['case', selected, ROUTE_COLOR, OTHER_ROUTE_COLOR])
  }

  destroy(): void {
    this.map.remove()
  }

  private applyHour(): void {
    this.source('trucks').setData(truckPoints(this.tracks, this.hour))
    this.map.setPaintProperty('heat', 'heatmap-weight', heatmapWeight(this.hour))
  }

  private source(id: string): GeoJSONSource {
    return this.map.getSource(id) as GeoJSONSource
  }

  private addLayers(): void {
    const empty = { type: 'FeatureCollection' as const, features: [] }
    for (const id of ['heat', 'routes', 'checkpoints', 'trucks']) {
      this.map.addSource(id, { type: 'geojson', data: empty })
    }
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
            0.2, 'rgba(249,168,37,0.45)',
            0.45, RISK_COLOR.high,
            0.7, RISK_COLOR.severe,
            1, RISK_COLOR.no_travel,
          ],
          'heatmap-opacity': 0.7,
        },
      },
      labels,
    )
    this.map.addLayer(
      {
        id: 'route-casing',
        type: 'line',
        source: 'routes',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 9, 'line-opacity': 0.8 },
      },
      labels,
    )
    this.map.addLayer(
      {
        id: 'route-line',
        type: 'line',
        source: 'routes',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': OTHER_ROUTE_COLOR, 'line-width': 3.5 },
      },
      labels,
    )
    this.map.addLayer({
      id: 'checkpoints',
      type: 'circle',
      source: 'checkpoints',
      layout: { 'circle-sort-key': ['get', 'level'] },
      paint: {
        'circle-color': riskColor,
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 3, 8, 7],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 1.5,
      },
    })
    this.map.addLayer({
      id: 'trucks',
      type: 'circle',
      source: 'trucks',
      paint: {
        'circle-color': OTHER_ROUTE_COLOR,
        'circle-radius': 11,
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 2.5,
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
      paint: { 'text-color': '#ffffff' },
    })
    if (this.selectedRouteId) void this.selectRoute(this.selectedRouteId)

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
