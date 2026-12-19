import { useEffect, useRef, useState, type RefObject } from 'react'
import { setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { HeatmapLayer } from '../trip/heatmap'
import type { TripPlan } from '../trip/types'
import { sameCheckpoint, useAtlas } from '../state/atlas'
import { isNight, nightBands } from '../trip/timeline'
import { CheckpointPulse, CheckpointTip } from '../ui/map/CheckpointTip'
import { TripMapController, type CheckpointHover } from './controller'

// MapLibre 6 can't find its worker inside a Vite build without this.
setWorkerUrl(workerUrl)

interface TripMapProps {
  plan: TripPlan | undefined
  heatLayer: HeatmapLayer
  selectedRouteId: string | undefined
  /** Filled with the map's controller, so the slider can move the map without React. */
  controllerRef: RefObject<TripMapController | null>
}

export function TripMap({ plan, heatLayer, selectedRouteId, controllerRef }: TripMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const nightRef = useRef<HTMLDivElement>(null)
  /** A checkpoint hovered on the map gets a card; one hovered elsewhere only a pulse. */
  const [tip, setTip] = useState<CheckpointHover | null>(null)
  const [pulse, setPulse] = useState<CheckpointHover | null>(null)

  useEffect(() => {
    const controller = new TripMapController(containerRef.current!)
    const { setHoveredCheckpoint, setHoveredRoute } = useAtlas.getState()
    controller.onCheckpointHover = (hover) => {
      setTip(hover)
      setHoveredCheckpoint(hover && { routeId: hover.routeId, index: hover.index })
    }
    controller.onRouteHover = setHoveredRoute
    // The playhead hour changes every frame; the map follows it without React.
    const unsubscribe = useAtlas.subscribe((state, previous) => {
      if (state.hour !== previous.hour) controller.setHour(state.hour)
      if (state.hoveredRouteId !== previous.hoveredRouteId) controller.setHoveredRoute(state.hoveredRouteId)
      if (state.arrival !== previous.arrival) controller.playArrival()
      if (!sameCheckpoint(state.hoveredCheckpoint, previous.hoveredCheckpoint)) {
        const checkpoint = state.hoveredCheckpoint
        controller.markCheckpoint(checkpoint)
        setPulse(checkpoint && controller.checkpointPoint(checkpoint))
      }
    })
    controllerRef.current = controller
    return () => {
      unsubscribe()
      controller.destroy()
      controllerRef.current = null
    }
  }, [controllerRef])

  useEffect(() => {
    if (!plan) {
      void controllerRef.current?.clearPlan()
      if (nightRef.current) nightRef.current.style.opacity = '0'
      return
    }
    useAtlas.getState().reset()
    void controllerRef.current?.showPlan(plan)

    // Night at the origin dims the map and turns the trucks' headlights on.
    const nights = nightBands(plan.departure, plan.routes[0]?.path[0] ?? [0, 0])
    let wasNight: boolean | null = null
    const follow = (hour: number) => {
      const night = isNight(nights, hour)
      if (night === wasNight) return
      wasNight = night
      nightRef.current!.style.opacity = night ? '0.1' : '0'
      void controllerRef.current?.setNight(night)
    }
    follow(useAtlas.getState().hour)
    return useAtlas.subscribe((state) => follow(state.hour))
  }, [plan, controllerRef])

  useEffect(() => {
    void controllerRef.current?.setHeatLayer(heatLayer)
  }, [heatLayer, controllerRef])

  useEffect(() => {
    if (selectedRouteId) void controllerRef.current?.selectRoute(selectedRouteId)
  }, [selectedRouteId, controllerRef])

  return (
    <>
      <div ref={containerRef} style={{ position: 'absolute', inset: 0 }} />
      <div ref={nightRef} style={NIGHT_STYLE} aria-hidden />
      {plan && pulse && <CheckpointPulse plan={plan} at={pulse} />}
      {plan && tip && <CheckpointTip plan={plan} hover={tip} />}
    </>
  )
}

const NIGHT_STYLE = {
  position: 'absolute',
  inset: 0,
  zIndex: 1,
  background: 'var(--fa-night)',
  opacity: 0,
  pointerEvents: 'none',
  transition: 'opacity 400ms var(--fa-ease-in-out)',
} as const
