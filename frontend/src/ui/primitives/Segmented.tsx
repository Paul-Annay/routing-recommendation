import { useLayoutEffect, useRef } from 'react'
import { cx } from '../cx'
import css from './Segmented.module.css'

export interface SegmentedOption<T> {
  value: T
  label: string
  /** Read by screen readers instead of the label, for short labels such as "½×". */
  ariaLabel?: string
  disabled?: boolean
}

interface SegmentedProps<T> {
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  label: string
  mono?: boolean
  className?: string
}

/** Pick one of a few options. A teal thumb slides under the chosen one. */
export function Segmented<T extends string | number>({ options, value, onChange, label, mono, className }: SegmentedProps<T>) {
  const groupRef = useRef<HTMLDivElement>(null)
  const thumbRef = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const group = groupRef.current!
    const place = () => {
      const chosen = group.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
      const thumb = thumbRef.current!
      thumb.style.width = `${chosen?.offsetWidth ?? 0}px`
      thumb.style.transform = `translateX(${chosen?.offsetLeft ?? 0}px)`
    }
    place()
    // Widths change once the web fonts load.
    const observer = new ResizeObserver(place)
    observer.observe(group)
    return () => observer.disconnect()
  }, [value])

  return (
    <div ref={groupRef} role="group" aria-label={label} className={cx(css.segmented, mono && css.mono, className)}>
      <span ref={thumbRef} className={css.thumb} aria-hidden />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={css.option}
          aria-pressed={option.value === value}
          aria-label={option.ariaLabel}
          disabled={option.disabled}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
