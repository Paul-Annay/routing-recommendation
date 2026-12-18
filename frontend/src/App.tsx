import { useCallback, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { ApiError, type TripRequest } from './api/client'
import { useTripPlan } from './api/queries'
import css from './App.module.css'
import type { TripMapController } from './map/controller'
import { TripMap } from './map/TripMap'
import { topRoute } from './trip/explain'
import type { HeatmapLayer } from './trip/heatmap'
import { zoneName } from './trip/zones'
import { SentenceForm } from './ui/form/SentenceForm'
import { HeatLayerPicker, RiskLegend } from './ui/MapOverlay'
import { TimeSlider } from './ui/TimeSlider'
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
  const { data: plan, error, isFetching } = useTripPlan(trip)

  const selectedRouteId =
    plan && plan.routes.some((route) => route.id === column.openRouteId) ? column.openRouteId! : plan && topRoute(plan).id
  const onHour = useCallback((hour: number) => controllerRef.current?.setHour(hour), [])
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
        />
      </aside>
      <section className={css.map} aria-label="Map">
        <TripMap plan={plan} heatLayer={heatLayer} selectedRouteId={selectedRouteId} controllerRef={controllerRef} />
        <Stack spacing={1} sx={{ position: 'absolute', top: 12, left: 12, alignItems: 'flex-start' }}>
          <HeatLayerPicker value={heatLayer} onChange={setHeatLayer} />
          <RiskLegend />
        </Stack>
      </section>
      <footer className={css.dock}>
        {plan && (
          <Box sx={{ px: 3.5, py: 1.5 }}>
            <TimeSlider key={plan.departure + plan.routes.map((r) => r.id).join()} departure={plan.departure} onHour={onHour} />
          </Box>
        )}
      </footer>
    </div>
  )
}
