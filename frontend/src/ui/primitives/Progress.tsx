import css from './Progress.module.css'

/** A thin bar with a segment sliding across it, for work whose length isn't known. */
export function ProgressBar({ label }: { label: string }) {
  return (
    <div className={css.bar} role="progressbar" aria-label={label}>
      <span className={css.runner} />
    </div>
  )
}

/** A small turning ring, for a button or chip that is waiting. */
export function Spinner() {
  return <span className={css.spinner} aria-hidden />
}
