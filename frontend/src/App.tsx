import { useCallback, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import LinearProgress from '@mui/material/LinearProgress'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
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
import { TripSummary } from './ui/TripSummary'

/** Opens on a real trip so the first screen is never an empty form. */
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
  const [trip, setTrip] = useState<TripRequest>(FIRST_TRIP)
  const [chosenRouteId, setChosenRouteId] = useState<string | null>(null)
  const [heatLayer, setHeatLayer] = useState<HeatmapLayer>('risk')
  const controllerRef = useRef<TripMapController | null>(null)
  const { data: plan, error, isFetching } = useTripPlan(trip)

  const selectedRouteId =
    plan && plan.routes.some((route) => route.id === chosenRouteId) ? chosenRouteId! : plan && topRoute(plan).id
  const onHour = useCallback((hour: number) => controllerRef.current?.setHour(hour), [])
  const fieldErrors = error instanceof ApiError ? error.fields : {}
  const originZone = plan
    ? { originLabel: trip.origin.label, name: zoneName(plan.departure, plan.routes[0]?.checkpoints[0]?.position) }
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
            setChosenRouteId(null)
            setTrip(next)
          }}
        />
      </header>
      <aside className={css.column} aria-live="polite">
        <Box sx={{ height: '100%', overflowY: 'auto', p: 3 }}>
          <Stack spacing={1.5}>
            {isFetching && (
              <Box>
                <Typography variant="body2" sx={{ mb: 1 }}>
                  Finding truck routes and checking the weather. Long trips take up to 10 seconds.
                </Typography>
                <LinearProgress />
              </Box>
            )}
            {error && !isFetching && <Alert severity="error">{error.message}</Alert>}
            {plan && selectedRouteId && (
              <Box sx={{ opacity: isFetching ? 0.5 : 1 }}>
                <TripSummary plan={plan} selectedRouteId={selectedRouteId} onSelectRoute={setChosenRouteId} />
              </Box>
            )}
          </Stack>
        </Box>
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
