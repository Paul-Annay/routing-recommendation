import { useCallback, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { ApiError, type TripRequest } from './api/client'
import { useTripPlan } from './api/queries'
import type { TripMapController } from './map/controller'
import { TripMap } from './map/TripMap'
import { topRoute } from './trip/explain'
import type { HeatmapLayer } from './trip/heatmap'
import { HeatLayerPicker, RiskLegend } from './ui/MapOverlay'
import { TimeSlider } from './ui/TimeSlider'
import { TripForm } from './ui/TripForm'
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

  return (
    <Box
      component="main"
      sx={{
        height: '100dvh',
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '400px 1fr' },
        gridTemplateRows: { xs: '55dvh 1fr', md: '1fr' },
      }}
    >
      <Box sx={{ order: { xs: 2, md: 1 }, overflowY: 'auto', p: 2.5, borderRight: { md: 1 }, borderColor: { md: 'divider' } }}>
        <Typography variant="h5" component="h1" sx={{ fontWeight: 700 }}>
          Safest route
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Three truck routes, checked against the weather at the hour the truck gets there.
        </Typography>
        <TripForm
          initial={FIRST_TRIP}
          loading={isFetching}
          serverErrors={fieldErrors}
          onSubmit={(next) => {
            setChosenRouteId(null)
            setTrip(next)
          }}
        />
        <Stack spacing={1.5} sx={{ mt: 3 }} aria-live="polite">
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
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 3 }}>
          Version {__APP_VERSION__}
        </Typography>
      </Box>
      <Box sx={{ order: { xs: 1, md: 2 }, position: 'relative', minHeight: 0 }}>
        <TripMap plan={plan} heatLayer={heatLayer} selectedRouteId={selectedRouteId} controllerRef={controllerRef} />
        <Stack spacing={1} sx={{ position: 'absolute', top: 12, left: 12, alignItems: 'flex-start' }}>
          <HeatLayerPicker value={heatLayer} onChange={setHeatLayer} />
          <RiskLegend />
        </Stack>
        {plan && (
          <Paper
            elevation={3}
            sx={{ position: 'absolute', left: 12, right: 12, bottom: 36, px: 2, py: 1, maxWidth: 760, mx: 'auto' }}
          >
            <TimeSlider key={plan.departure + plan.routes.map((r) => r.id).join()} departure={plan.departure} onHour={onHour} />
          </Paper>
        )}
      </Box>
    </Box>
  )
}
