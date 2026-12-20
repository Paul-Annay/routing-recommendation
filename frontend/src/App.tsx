import { useRef, useState } from 'react'
import { ApiError, type TripRequest } from './api/client'
import { useTripPlan } from './api/queries'
import css from './App.module.css'
import type { TripMapController } from './map/controller'
import { TripMap } from './map/TripMap'
import { topRoute } from './trip/explain'
import type { HeatmapLayer } from './trip/heatmap'
import { zoneName } from './trip/zones'
import { SentenceForm } from './ui/form/SentenceForm'
import { LayerSwitch } from './ui/map/LayerSwitch'
import { Legend } from './ui/map/Legend'
import { MapControls } from './ui/map/MapControls'
import overlays from './ui/map/MapOverlays.module.css'
import { MapStatus } from './ui/map/MapStatus'
import { ProgressBar } from './ui/primitives/Progress'
import { Dock } from './ui/dock/Dock'
import { VerdictColumn } from './ui/verdict/VerdictColumn'

/** The sentence starts filled with a real trip, so planning one is a single click. */
function firstTrip(): TripRequest {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const day = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`
  return {
    origin: { label: 'Denver, Colorado', lat: 39.7392, lon: -104.9849 },
    destination: { label: 'Salt Lake City, Utah', lat: 40.7596, lon: -111.8868 },
    departure: `${day}T06:00`,
    loadLb: 42_000,
    intervalMiles: 25,
  }
}

const FIRST_TRIP = firstTrip()

export default function App() {
  // Nothing is planned until the driver asks, so opening the page costs the shared services nothing.
  const [trip, setTrip] = useState<TripRequest | null>(null)
  /** The route whose checkpoints are open in the column; it is also the route drawn in risk colours. */
  const [column, setColumn] = useState<{ openRouteId: string | null; wentBack: boolean }>({ openRouteId: null, wentBack: false })
  const [heatLayer, setHeatLayer] = useState<HeatmapLayer>('risk')
  const controllerRef = useRef<TripMapController | null>(null)
  const { data: plan, error, isFetching, refetch } = useTripPlan(trip)

  const selectedRouteId =
    plan && plan.routes.some((route) => route.id === column.openRouteId) ? column.openRouteId! : plan && topRoute(plan).id
  const fieldErrors = error instanceof ApiError ? error.fields : {}
  const originZone = plan
    ? { originLabel: trip!.origin.label, name: zoneName(plan.departure, plan.routes[0]?.checkpoints[0]?.position) }
    : null

  return (
    <div className={css.app}>
      <header className={css.top}>
        <SentenceForm
          initial={FIRST_TRIP}
          loading={isFetching}
          serverErrors={fieldErrors}
          originZone={originZone}
          onSubmit={(next) => {
            setColumn({ openRouteId: null, wentBack: false })
            setTrip(next)
          }}
        />
        {isFetching && <ProgressBar label="Planning the trip" />}
      </header>
      <aside className={css.column} aria-live="polite">
        <VerdictColumn
          plan={plan}
          loading={isFetching}
          error={error}
          openRouteId={column.openRouteId}
          wentBack={column.wentBack}
          onOpenRoute={(routeId) => setColumn({ openRouteId: routeId, wentBack: false })}
          onBack={() => setColumn({ openRouteId: null, wentBack: true })}
          onRetry={() => void refetch()}
        />
      </aside>
      <section className={css.map} aria-label="Map">
        <TripMap plan={plan} heatLayer={heatLayer} selectedRouteId={selectedRouteId} controllerRef={controllerRef} />
        <LayerSwitch value={heatLayer} onChange={setHeatLayer} />
        <MapControls controllerRef={controllerRef} />
        <Legend layer={heatLayer} />
        {isFetching && (
          <>
            <div className={overlays.dimmed} />
            <MapStatus replanning={plan !== undefined} />
          </>
        )}
      </section>
      <footer className={css.dock}>
        {plan && (
<Dock plan={plan} />
        )}
      </footer>
    </div>
  )
}
