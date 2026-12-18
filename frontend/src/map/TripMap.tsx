import { useEffect, useRef, useState, type RefObject } from 'react'
import { setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { HeatmapLayer } from '../trip/heatmap'
import type { TripPlan } from '../trip/types'
import { useAtlas } from '../state/atlas'
import { isNight, nightBands } from '../trip/timeline'
import { CheckpointTip } from '../ui/map/CheckpointTip'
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
  const [hover, setHover] = useState<CheckpointHover | null>(null)

  useEffect(() => {
    const controller = new TripMapController(containerRef.current!)
    controller.onCheckpointHover = setHover
    // The playhead hour changes every frame; the map follows it without React.
    const unsubscribe = useAtlas.subscribe((state, previous) => {
      if (state.hour !== previous.hour) controller.setHour(state.hour)
    })
    controllerRef.current = controller
    return () => {
      unsubscribe()
      controller.destroy()
      controllerRef.current = null
    }
  }, [controllerRef])

  useEffect(() => {
    if (!plan) return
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
      {plan && hover && <CheckpointTip plan={plan} hover={hover} />}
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
