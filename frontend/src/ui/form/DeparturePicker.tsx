import { useId, useState } from 'react'
import { cx } from '../cx'
import { Popover } from '../primitives/Popover'
import { Segmented } from '../primitives/Segmented'
import { departureDays, formatDeparture, withDate, withTime } from './departure'
import { FieldError } from './FieldError'
import css from './SentenceForm.module.css'

interface DeparturePickerProps {
  value: string
  onChange: (value: string) => void
  /** "MST" once the origin's zone is known, otherwise "origin time". */
  zone: string
  error?: string
}

export function DeparturePicker({ value, onChange, zone, error }: DeparturePickerProps) {
  const [open, setOpen] = useState(false)
  const [days] = useState(() => departureDays(new Date()))
  const id = useId()

  return (
    <>
      <span className={css.field}>
        <Popover
          open={open}
          onClose={() => setOpen(false)}
          label="Departure"
          trigger={
            <button
              type="button"
              className={cx(css.value, error && css.invalid)}
              aria-label={`Leaving ${formatDeparture(value)} ${zone}. Change`}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${id}-error` : undefined}
              onClick={() => setOpen(!open)}
            >
              {formatDeparture(value)}
            </button>
          }
        >
          <div className={css.stack}>
            <span className="fa-label">Leaving · {zone}</span>
            <Segmented
              label="Day"
              mono
              value={value.slice(0, 10)}
              onChange={(date) => onChange(withDate(value, date))}
              options={days.map((day) => ({ value: day.date, label: day.label, disabled: day.disabled }))}
            />
            <label className={css.hint} htmlFor={`${id}-time`}>
              Time at the origin
            </label>
            <input
              id={`${id}-time`}
              type="time"
              step={900}
              className={css.time}
              value={value.slice(11, 16)}
              onChange={(event) => event.target.value && onChange(withTime(value, event.target.value))}
            />
          </div>
        </Popover>
        <FieldError id={`${id}-error`} message={error} />
      </span>
      {' '}
      <span className="fa-unit">{zone}</span>
    </>
  )
}
