import { useEffect, useRef, useState, type RefObject } from 'react'
import { setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { HeatmapLayer } from '../trip/heatmap'
import type { TripPlan } from '../trip/types'
import { useAtlas } from '../state/atlas'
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
      {plan && hover && <CheckpointTip plan={plan} hover={hover} />}
    </>
  )
}
