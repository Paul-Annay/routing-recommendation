import { useState, type FormEvent } from 'react'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import type { Place, TripRequest } from '../api/client'
import { checkTrip, MAX_LOAD_LB } from './checkTrip'
import { PlaceField } from './PlaceField'

const INTERVALS = [10, 25, 50] as const

interface TripFormProps {
  initial: TripRequest
  loading: boolean
  /** Field messages from the API, keyed by its parameter names. */
  serverErrors: Record<string, string>
  onSubmit: (trip: TripRequest) => void
}

export function TripForm({ initial, loading, serverErrors, onSubmit }: TripFormProps) {
  const [origin, setOrigin] = useState<Place | null>(initial.origin)
  const [destination, setDestination] = useState<Place | null>(initial.destination)
  const [departure, setDeparture] = useState(initial.departure)
  const [load, setLoad] = useState(String(initial.loadLb))
  const [interval, setIntervalMiles] = useState<TripRequest['intervalMiles']>(initial.intervalMiles)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const shown = { ...serverErrors, ...errors }
  /** Editing a field hides its message, the server's too, until the next submit. */
  const edited = (field: string) => setErrors((previous) => ({ ...previous, [field]: '' }))

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const found = checkTrip(origin, destination, departure, load)
    setErrors(found)
    if (Object.keys(found).length > 0 || !origin || !destination) return
    onSubmit({ origin, destination, departure, loadLb: Number(load), intervalMiles: interval })
  }

  return (
    <Stack component="form" spacing={2} onSubmit={submit} noValidate>
      <PlaceField label="From" value={origin} onChange={(place) => (setOrigin(place), edited('origin'))} error={shown.origin} />
      <PlaceField label="To" value={destination} onChange={(place) => (setDestination(place), edited('destination'))} error={shown.destination} />
      <Stack direction="row" spacing={2}>
        <TextField
          label="Departure (origin time)"
          type="datetime-local"
          value={departure}
          onChange={(e) => (setDeparture(e.target.value), edited('departure'))}
          error={Boolean(shown.departure)}
          helperText={shown.departure}
          sx={{ flex: 3 }}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          label="Load (lb)"
          type="number"
          value={load}
          onChange={(e) => (setLoad(e.target.value), edited('load_lb'))}
          error={Boolean(shown.load_lb)}
          helperText={shown.load_lb}
          sx={{ flex: 2 }}
          slotProps={{ htmlInput: { min: 0, max: MAX_LOAD_LB, step: 1000, inputMode: 'numeric' } }}
        />
      </Stack>
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <Typography variant="body2" id="interval-label">
          Check weather every
        </Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={interval}
          onChange={(_, value: TripRequest['intervalMiles'] | null) => value && setIntervalMiles(value)}
          aria-labelledby="interval-label"
        >
          {INTERVALS.map((miles) => (
            <ToggleButton key={miles} value={miles}>
              {miles} mi
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Stack>
      {shown.interval_miles && (
        <Typography variant="body2" color="error">
          {shown.interval_miles}
        </Typography>
      )}
      <Button type="submit" variant="contained" size="large" disabled={loading}>
        {loading ? 'Planning…' : 'Plan trip'}
      </Button>
    </Stack>
  )
}
