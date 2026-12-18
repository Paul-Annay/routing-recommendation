import css from './Data.module.css'

interface ToggleProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

/** A switch on a real checkbox, so it keeps keyboard and screen reader support. */
export function Toggle({ label, checked, onChange }: ToggleProps) {
  return (
    <label className={css.toggle}>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span className={css.track} aria-hidden />
      {label}
    </label>
  )
}
