import { ApiError } from '../../api/client'
import { Button } from '../primitives/Button'
import css from './Verdict.module.css'

/** While the trip is planned: what is happening, and the shape of the results to come. */
export function LoadingView() {
  return (
    <>
      <span className="fa-label">Planning</span>
      <h2 className={css.headline}>Checking the weather along each route…</h2>
      <p className={css.body}>
        Finding up to three truck routes, then the forecast at every checkpoint for the hour the truck gets there. Long
        trips take up to 10 seconds.
      </p>
      <div className={css.rows} aria-hidden>
        {[0, 1, 2].map((i) => (
          <span key={i} className={css.skeleton} style={{ animationDelay: `${i * 180}ms` }}>
            <span className={css.skeletonShields}>
              <i />
              <i />
              <i />
            </span>
            <span className={css.skeletonLine} />
            <span className={css.skeletonBar} />
          </span>
        ))}
      </div>
    </>
  )
}

const TITLES: Record<string, string> = {
  no_route: 'No truck route between these places',
  too_many_checkpoints: 'Too many checkpoints for one plan',
  service_unavailable: 'Couldn’t reach the routing or weather service',
  service_busy: 'The routing or weather service is busy',
  offline: 'Lost the connection',
  invalid_input: 'Check the trip details',
}

/** Errors that a second try can fix. The others need a change to the trip. */
const RETRYABLE = new Set(['service_unavailable', 'service_busy', 'offline', 'server_error'])

/** Why the trip couldn't be planned, and a retry when trying again might work. */
export function ErrorView({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const code = error instanceof ApiError ? error.code : 'server_error'
  return (
    <div role="alert" className={css.errorBox}>
      <span className="fa-label">Couldn’t plan this trip</span>
      <h2 className={css.headline}>{TITLES[code] ?? 'Something went wrong'}</h2>
      <p className={css.body}>{error.message}</p>
      {RETRYABLE.has(code) && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

/** Anything the API wants the driver to know about this plan. */
export function NoticesBanner({ notices }: { notices: string[] }) {
  if (notices.length === 0) return null
  return (
    <section className={css.notices} aria-label="Notices">
      {notices.map((notice) => (
        <p key={notice}>{notice}</p>
      ))}
    </section>
  )
}
