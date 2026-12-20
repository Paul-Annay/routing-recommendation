import { useState, type FormEvent } from 'react'
import type { Place, TripRequest } from '../../api/client'
import { checkTrip } from '../checkTrip'
import { Button } from '../primitives/Button'
import { Spinner } from '../primitives/Progress'
import { Segmented } from '../primitives/Segmented'
import { DeparturePicker } from './DeparturePicker'
import { FieldError } from './FieldError'
import { LoadField } from './LoadField'
import { PlaceField } from './PlaceField'
import css from './SentenceForm.module.css'

const SPACINGS = [10, 25, 50] as const

interface SentenceFormProps {
  initial: TripRequest
  loading: boolean
  /** Field messages from the API, keyed by its parameter names. */
  serverErrors: Record<string, string>
  /** The zone of the last planned trip's origin, such as "MST". */
  originZone: { originLabel: string; name: string } | null
  onSubmit: (trip: TripRequest) => void
}

/** "Haul 42,000 lb from Denver to Salt Lake City, leaving Sat 6:00 AM MST". */
export function SentenceForm({ initial, loading, serverErrors, originZone, onSubmit }: SentenceFormProps) {
  const [origin, setOrigin] = useState<Place | null>(initial.origin)
  const [destination, setDestination] = useState<Place | null>(initial.destination)
  const [departure, setDeparture] = useState(initial.departure)
  const [load, setLoad] = useState(String(initial.loadLb))
  const [spacing, setSpacing] = useState<TripRequest['intervalMiles']>(initial.intervalMiles)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const shown = { ...serverErrors, ...errors }
  /** Editing a field hides its message, the server's too, until the next submit. */
  const edited = (field: string) => setErrors((previous) => ({ ...previous, [field]: '' }))
  const zone = originZone && origin?.label === originZone.originLabel ? originZone.name : 'origin time'

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const found = checkTrip(origin, destination, departure, load)
    setErrors(found)
    if (Object.keys(found).length > 0 || !origin || !destination) return
    onSubmit({ origin, destination, departure, loadLb: Number(load), intervalMiles: spacing })
  }

  return (
    <form className={css.form} onSubmit={submit} noValidate aria-label="Trip">
      <span className={css.brand}>Field Atlas</span>
      <div className={css.sentence}>
        {'Haul '}
        <LoadField value={load} onChange={(next) => (setLoad(next), edited('load_lb'))} error={shown.load_lb} />{' '}
        <span className="fa-unit">lb</span>
        {' from '}
        <PlaceField label="From" value={origin} onChange={(place) => (setOrigin(place), edited('origin'))} error={shown.origin} />
        {' to '}
        <PlaceField
          label="To"
          value={destination}
          onChange={(place) => (setDestination(place), edited('destination'))}
          error={shown.destination}
        />
        {', leaving '}
        <DeparturePicker
          value={departure}
          onChange={(next) => (setDeparture(next), edited('departure'))}
          zone={zone}
          error={shown.departure}
        />
      </div>
      <div className={css.right}>
        <span className="fa-label">
          Check every
        </span>
        <span className={css.field}>
          <Segmented
            label="Check the weather every"
            mono
            value={spacing}
            onChange={(next) => (setSpacing(next), edited('interval_miles'))}
            options={SPACINGS.map((miles) => ({ value: miles, label: `${miles} mi` }))}
          />
          <FieldError id="spacing-error" message={shown.interval_miles} />
        </span>
        <Button type="submit" disabled={loading} aria-busy={loading}>
          {loading ? (
            <>
              <Spinner /> Planning…
            </>
          ) : (
            'Plan trip'
          )}
        </Button>
      </div>
    </form>
  )
}
