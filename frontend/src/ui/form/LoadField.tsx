import { useId, useState } from 'react'
import { cx } from '../cx'
import { MAX_LOAD_LB } from '../checkTrip'
import { Popover } from '../primitives/Popover'
import { FieldError } from './FieldError'
import css from './SentenceForm.module.css'

/** Where the brief's load rules start: over these weights, wind is one level worse. */
const RULE_MARKS = [30_000, 40_000]

interface LoadFieldProps {
  value: string
  onChange: (value: string) => void
  error?: string
}

export function LoadField({ value, onChange, error }: LoadFieldProps) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const pounds = Number(value)
  const valid = value.trim() !== '' && Number.isInteger(pounds)

  return (
    <span className={css.field}>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        label="Load weight"
        trigger={
          <button
            type="button"
            className={cx(css.value, error && css.invalid)}
            aria-label={`Load: ${value || 'not set'} pounds. Change`}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
            onClick={() => setOpen(!open)}
          >
            {valid ? pounds.toLocaleString('en-US') : value || '—'}
          </button>
        }
      >
        <div className={css.stack}>
          <label className="fa-label" htmlFor={`${id}-input`}>
            Load weight
          </label>
          <span>
            <input
              id={`${id}-input`}
              className={css.number}
              inputMode="numeric"
              value={value}
              onChange={(event) => onChange(event.target.value.replace(/[^\d]/g, ''))}
              onKeyDown={(event) => event.key === 'Enter' && (event.preventDefault(), setOpen(false))}
            />{' '}
            <span className="fa-unit">lb</span>
          </span>
          <input
            type="range"
            className={css.range}
            min={0}
            max={MAX_LOAD_LB}
            step={500}
            value={valid ? Math.min(pounds, MAX_LOAD_LB) : 0}
            onChange={(event) => onChange(event.target.value)}
            aria-label="Load weight in pounds"
            aria-valuetext={`${valid ? pounds.toLocaleString('en-US') : 0} lb`}
          />
          <div className={css.scale} aria-hidden>
            {RULE_MARKS.map((mark) => (
              <span key={mark} className={css.mark} style={{ left: `${(mark / MAX_LOAD_LB) * 100}%` }}>
                {mark / 1000}k
              </span>
            ))}
          </div>
          <p className={css.hint}>
            Over 30,000 lb, wind of 45 mph is No Travel. Over 40,000 lb, wind of 35 mph is Severe.
          </p>
        </div>
      </Popover>
      <FieldError id={`${id}-error`} message={error} />
    </span>
  )
}
