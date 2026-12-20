import { Map as MapLibreMap, type ExpressionSpecification, type GeoJSONSource, type MapLayerMouseEvent, type SymbolLayerSpecification } from 'maplibre-gl'
import { color, light, motion, prefersReducedMotion, riskColorExpression } from '../../design/tokens/tokens'
import { RISK_COLOR } from '../trip/explain'
import { heatmapWeight, heatPoints, type HeatmapLayer } from '../trip/heatmap'
import { buildTrack, type Track } from '../trip/track'
import type { TripPlan } from '../trip/types'
import type { CheckpointRef } from '../state/atlas'
import { atlasStyle, BASEMAP_URL } from './basemap'
import { blockCells, blockColor, blockFilter, blockHeight } from './blocks'
import { checkpointId, checkpointPoints, endPoints, planBounds, routeLines, truckPoints } from './features'
import { destinationIcon, headlightsIcon, ICON_PIXEL_RATIO, truckIcon } from './icons'
import { casingGradient, riskGradient, riskStops } from './routeStyle'

const CONTINENTAL_US: [number, number, number, number] = [-125, 24, -66, 50]
/** The column and dock sit outside the map; the padding clears the layer switch, controls and legend. */
const FIT_PADDING = { left: 32, right: 72, top: 72, bottom: 104 }
const EMPTY = { type: 'FeatureCollection' as const, features: [] }
const SOURCES = ['blocks', 'heat', 'routes', 'checkpoints', 'ends', 'trucks'] as const
const TILT_3D = 45

/** A checkpoint under the pointer, and where it is on screen. */
export interface CheckpointHover {
  routeId: string
  index: number
  x: number
  y: number
  /** The map's size, so a card beside the checkpoint can stay inside it. */
  width: number
  height: number
}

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
  /** The checkpoint and route under the map pointer. */
  private pointerFid: number | null = null
  private pointerRouteId: string | null = null
  /** The checkpoint drawn hovered, wherever the hover came from. */
  private markedFid: number | null = null
  private hoveredRouteId: string | null = null
  /** How far the arrival has played: the chosen route drawn (0 to 1) and the blocks risen (0 to 1). */
  private reveal = 1
  private wave = 1
  private arrivalFrame = 0
  /** The whole hour the block filter was last set for; the filter only changes when it does. */
  private blockHour = -1
  /** Called when the pointer moves onto a checkpoint, or off every checkpoint (null). */
  onCheckpointHover: (hover: CheckpointHover | null) => void = () => {}
  /** Called when the pointer moves onto a route line, or off every route (null). */
  onRouteHover: (routeId: string | null) => void = () => {}

  constructor(container: HTMLElement) {
    this.map = new MapLibreMap({
      container,
      style: BASEMAP_URL,
      transformStyle: (_previous, next) => atlasStyle(next),
      bounds: CONTINENTAL_US,
      // The arrow keys move the playhead, not the map.
      keyboard: false,
      attributionControl: { customAttribution: `Routes © TomTom · Weather © Open-Meteo · Build ${__APP_VERSION__}` },
    })
    this.ready = new Promise((resolve) => this.map.once('load', () => resolve()))
    void this.ready.then(() => this.addLayers())
  }

  async showPlan(plan: TripPlan): Promise<void> {
    await this.ready
    this.plan = plan
    this.hoverCheckpoint(null)
    this.hoverRoute(null)
    this.map.removeFeatureState({ source: 'checkpoints' })
    this.markedFid = null
    this.hoveredRouteId = null
    this.tracks = plan.routes.map((route) => buildTrack(route, plan.departure))
    this.hour = 0
    this.source('routes').setData(routeLines(plan))
    this.source('checkpoints').setData(checkpointPoints(plan))
    this.source('ends').setData(endPoints(plan))
    this.source('heat').setData(heatPoints(plan.forecast, this.heatLayer))
    this.source('blocks').setData(blockCells(plan.forecast, plan.interval_miles))
    this.blockHour = -1
    this.applySelection()
    this.applyHour()
    this.fit()
    this.playArrival()
  }

  /**
   * The results arriving: the chosen route draws itself from origin to destination over 600 ms,
   * then the weather blocks rise in a wave along the corridor over 500 ms. Instant under reduced motion.
   */
  playArrival(): void {
    cancelAnimationFrame(this.arrivalFrame)
    if (!this.plan) return
    if (prefersReducedMotion()) return this.applyArrival(1, 1)
    const start = performance.now()
    const step = (now: number) => {
      const elapsed = now - start
      const reveal = easeOut(Math.min(1, elapsed / ARRIVAL.drawMs))
      const wave = Math.min(1, Math.max(0, (elapsed - ARRIVAL.waveDelayMs) / ARRIVAL.waveMs))
      this.applyArrival(reveal, wave)
      if (wave < 1) this.arrivalFrame = requestAnimationFrame(step)
    }
    this.applyArrival(0, 0)
    this.arrivalFrame = requestAnimationFrame(step)
  }

  private applyArrival(reveal: number, wave: number): void {
    const route = this.plan?.routes.find((r) => r.id === this.selectedRouteId)
    if (!route || !this.map.getLayer('route-risk')) return
    if (reveal !== this.reveal) {
      this.reveal = reveal
      this.map.setPaintProperty('route-casing', 'line-gradient', casingGradient(reveal))
      this.map.setPaintProperty('route-risk', 'line-gradient', riskGradient(riskStops(route), reveal))
    }
    if (wave !== this.wave) {
      this.wave = wave
      this.map.setPaintProperty('blocks', 'fill-extrusion-height', blockHeight(this.hour, wave))
    }
  }

  /** Takes the trip off the map, so a failed or cleared plan never leaves an earlier trip showing. */
  async clearPlan(): Promise<void> {
    await this.ready
    if (!this.plan) return
    cancelAnimationFrame(this.arrivalFrame)
    this.plan = null
    this.tracks = []
    this.hoverCheckpoint(null)
    this.hoverRoute(null)
    this.map.removeFeatureState({ source: 'checkpoints' })
    this.markedFid = null
    for (const id of SOURCES) this.source(id).setData(EMPTY)
    this.source('selected').setData(EMPTY)
    this.map.setLayoutProperty('headlights', 'visibility', 'none')
  }

  /** Frames every route of the trip, or the continental US before a trip is planned. */
  fit(): void {
    const bounds = this.plan ? planBounds(this.plan) : CONTINENTAL_US
    // The dock appears with the first trip and shrinks the map; measure it before framing.
    this.map.resize()
    this.map.fitBounds(bounds, { padding: FIT_PADDING, duration: cameraMs() })
  }

  zoomBy(delta: number): void {
    this.map.zoomTo(this.map.getZoom() + delta, { duration: cameraMs() / 2 })
  }

  /** Tilts the map for the 3D weather blocks, or back to flat. */
  setTilted(tilted: boolean): void {
    this.map.easeTo({ pitch: tilted ? TILT_3D : 0, duration: cameraMs() })
  }

  setHour(hour: number): void {
    this.hour = hour
    if (this.plan && this.map.getLayer('heat')) this.applyHour()
  }

  async setHeatLayer(layer: HeatmapLayer): Promise<void> {
    this.heatLayer = layer
    await this.ready
    if (this.plan) this.source('heat').setData(heatPoints(this.plan.forecast, layer))
    this.applyLayerVisibility()
  }

  /** Headlights come on while the playhead is at night at the origin. */
  async setNight(night: boolean): Promise<void> {
    await this.ready
    this.map.setLayoutProperty('headlights', 'visibility', night ? 'visible' : 'none')
  }

  async selectRoute(routeId: string): Promise<void> {
    this.selectedRouteId = routeId
    await this.ready
    this.applySelection()
  }

  /** Draws one checkpoint hovered: larger and filled with its risk colour. */
  markCheckpoint(checkpoint: CheckpointRef | null): void {
    const fid = checkpoint && this.plan ? this.fidOf(checkpoint) : null
    if (fid === this.markedFid || !this.map.getSource('checkpoints')) return
    if (this.markedFid !== null) this.map.setFeatureState({ source: 'checkpoints', id: this.markedFid }, { hovered: false })
    this.markedFid = fid
    if (fid !== null) this.map.setFeatureState({ source: 'checkpoints', id: fid }, { hovered: true })
  }

  /** Where a checkpoint is on screen, for a card or pulse beside it. */
  checkpointPoint(checkpoint: CheckpointRef): CheckpointHover | null {
    const route = this.plan?.routes.find((r) => r.id === checkpoint.routeId)
    const position = route?.checkpoints[checkpoint.index]?.position
    if (!position) return null
    const point = this.map.project(position)
    const { clientWidth: width, clientHeight: height } = this.map.getContainer()
    return { ...checkpoint, x: point.x, y: point.y, width, height }
  }

  /** The hovered route's line thickens and the others fade; its truck stays solid. */
  setHoveredRoute(routeId: string | null): void {
    this.hoveredRouteId = routeId
    if (this.map.getLayer('route-alternates')) this.applyEmphasis()
  }

  destroy(): void {
    cancelAnimationFrame(this.arrivalFrame)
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
    this.map.setPaintProperty('route-casing', 'line-gradient', casingGradient(this.reveal))
    this.map.setPaintProperty('route-risk', 'line-gradient', riskGradient(riskStops(route), this.reveal))
    this.map.setFilter('route-alternates', ['!=', ['get', 'routeId'], route.id])

    const onSelected: ExpressionSpecification = ['==', ['get', 'routeId'], route.id]
    const hovered: ExpressionSpecification = ['boolean', ['feature-state', 'hovered'], false]
    this.map.setPaintProperty('checkpoints', 'circle-radius', ['case', hovered, 7, onSelected, 5, 3])
    this.map.setPaintProperty('checkpoints', 'circle-color', ['case', hovered, riskColorExpression as unknown as ExpressionSpecification, color.panel])
    this.map.setPaintProperty('checkpoints', 'circle-stroke-width', ['case', onSelected, 2, 1.2])
    this.map.setPaintProperty('checkpoints', 'circle-stroke-opacity', ['case', onSelected, 1, 0.6])
    this.map.setLayoutProperty('checkpoints', 'circle-sort-key', ['case', onSelected, 1, 0])
    this.map.setLayoutProperty('trucks', 'icon-image', ['case', onSelected, 'truck-selected', 'truck'])
    this.map.setLayoutProperty('trucks', 'symbol-sort-key', ['case', onSelected, 1, 0])
    this.applyEmphasis()
  }

  private applyEmphasis(): void {
    const hovered = this.hoveredRouteId
    const isHovered: ExpressionSpecification = ['==', ['get', 'routeId'], hovered ?? '']
    const selectedFades = hovered !== null && hovered !== this.selectedRouteId
    this.map.setPaintProperty('route-alternates', 'line-width', ['case', isHovered, 3.5, 2])
    this.map.setPaintProperty('route-alternates', 'line-opacity', hovered === null ? 0.45 : ['case', isHovered, 0.45, 0.3])
    this.map.setPaintProperty('route-casing', 'line-width', hovered === this.selectedRouteId ? 11 : 9)
    for (const id of ['route-casing', 'route-risk']) this.map.setPaintProperty(id, 'line-opacity', selectedFades ? 0.3 : 1)
    const lead = hovered ?? this.selectedRouteId
    this.map.setPaintProperty('trucks', 'icon-opacity', ['case', ['get', 'arrived'], 0.55, ['==', ['get', 'routeId'], lead], 1, 0.55])
  }

  private fidOf({ routeId, index }: CheckpointRef): number {
    return checkpointId(this.plan!.routes.findIndex((route) => route.id === routeId) + 1, index)
  }

  private applyHour(): void {
    this.source('trucks').setData(truckPoints(this.tracks, this.hour))
    this.map.setPaintProperty('heat', 'heatmap-weight', heatmapWeight(this.hour))
    this.map.setPaintProperty('blocks', 'fill-extrusion-height', blockHeight(this.hour, this.wave))
    this.map.setPaintProperty('blocks', 'fill-extrusion-color', blockColor(this.hour))
    const whole = Math.floor(this.hour)
    if (whole !== this.blockHour) {
      this.blockHour = whole
      this.map.setFilter('blocks', blockFilter(this.hour))
    }
  }

  /** Risk is drawn as 3D blocks; wind, rain and snow as a heatmap. */
  private applyLayerVisibility(): void {
    const risk = this.heatLayer === 'risk'
    this.map.setLayoutProperty('blocks', 'visibility', risk ? 'visible' : 'none')
    this.map.setLayoutProperty('heat', 'visibility', risk ? 'none' : 'visible')
  }

  private source(id: string): GeoJSONSource {
    return this.map.getSource(id) as GeoJSONSource
  }

  private addLayers(): void {
    for (const id of SOURCES) {
      // Checkpoints keep their own ids, so one can be marked hovered with feature state.
      this.map.addSource(id, { type: 'geojson', data: EMPTY, ...(id === 'checkpoints' && { promoteId: 'fid' }) })
    }
    // line-progress, which the risk gradient reads, needs line metrics.
    this.map.addSource('selected', { type: 'geojson', data: EMPTY, lineMetrics: true })
    // Weather and routes go under the place names, so the names stay readable.
    const labels = this.map.getStyle().layers.find((layer) => layer.type === 'symbol')?.id
    this.map.setLight({ anchor: light.anchor, position: [...light.position], color: light.color, intensity: light.intensity })
    this.map.addImage('truck', truckIcon(color.ink2), { pixelRatio: ICON_PIXEL_RATIO })
    this.map.addImage('truck-selected', truckIcon(color.accent), { pixelRatio: ICON_PIXEL_RATIO })
    this.map.addImage('destination', destinationIcon(), { pixelRatio: ICON_PIXEL_RATIO })
    this.map.addImage('headlights', headlightsIcon(), { pixelRatio: ICON_PIXEL_RATIO })

    this.map.addLayer(
      {
        id: 'blocks',
        type: 'fill-extrusion',
        source: 'blocks',
        filter: blockFilter(0),
        paint: {
          'fill-extrusion-color': blockColor(0),
          'fill-extrusion-height': blockHeight(0),
          'fill-extrusion-height-transition': { duration: 0 },
          'fill-extrusion-opacity': 0.9,
        },
      },
      labels,
    )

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
    this.map.addLayer(
      {
        id: 'route-hit',
        type: 'line',
        source: 'routes',
        paint: { 'line-color': color.ink, 'line-opacity': 0, 'line-width': 16 },
      },
      labels,
    )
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
      filter: ['==', ['get', 'end'], 'origin'],
      paint: {
        'circle-radius': 6,
        'circle-color': color.ink,
        'circle-stroke-color': color.panel,
        'circle-stroke-width': 2,
      },
    })
    const turned: SymbolLayerSpecification['layout'] = {
      'icon-rotate': ['get', 'heading'],
      'icon-rotation-alignment': 'map',
      'icon-pitch-alignment': 'map',
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    }
    this.map.addLayer({
      id: 'headlights',
      type: 'symbol',
      source: 'trucks',
      filter: ['!', ['get', 'arrived']],
      layout: { ...turned, 'icon-image': 'headlights', 'icon-anchor': 'bottom', 'icon-offset': [0, -15], visibility: 'none' },
    })
    this.map.addLayer({
      id: 'trucks',
      type: 'symbol',
      source: 'trucks',
      layout: { ...turned, 'icon-image': 'truck', 'icon-size': 0.75 },
      paint: { 'icon-opacity': ['case', ['get', 'arrived'], 0.55, 1] },
    })
    // The destination stands upright on the map, above everything, even when the map is tilted.
    this.map.addLayer({
      id: 'destination',
      type: 'symbol',
      source: 'ends',
      filter: ['==', ['get', 'end'], 'destination'],
      layout: {
        'icon-image': 'destination',
        'icon-anchor': 'bottom',
        'icon-pitch-alignment': 'viewport',
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      },
    })
    this.applySelection()
    this.applyLayerVisibility()

    this.map.on('mousemove', 'route-hit', (event) => this.hoverRoute(event))
    this.map.on('mouseleave', 'route-hit', () => this.hoverRoute(null))
    this.map.on('mousemove', 'checkpoints', (event) => this.hoverCheckpoint(event))
    this.map.on('mouseleave', 'checkpoints', () => this.hoverCheckpoint(null))
  }

  private hoverCheckpoint(event: MapLayerMouseEvent | null): void {
    const feature = event?.features?.[0]
    const fid = typeof feature?.id === 'number' ? feature.id : null
    if (fid === this.pointerFid) return
    this.pointerFid = fid
    this.map.getCanvas().style.cursor = fid === null ? '' : 'pointer'
    if (!feature || fid === null) return this.onCheckpointHover(null)
    const { routeId, index } = feature.properties as { routeId: string; index: number }
    this.onCheckpointHover(this.checkpointPoint({ routeId, index }))
  }

  private hoverRoute(event: MapLayerMouseEvent | null): void {
    const routeId = (event?.features?.[0]?.properties as { routeId?: string } | undefined)?.routeId ?? null
    if (routeId === this.pointerRouteId) return
    this.pointerRouteId = routeId
    this.onRouteHover(routeId)
  }
}

const ARRIVAL = { drawMs: 600, waveDelayMs: 400, waveMs: 500 }
const easeOut = (t: number) => 1 - (1 - t) ** 3

const cameraMs = () => (prefersReducedMotion() ? 0 : motion.camera)
