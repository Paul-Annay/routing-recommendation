import type { TripPlan } from '../../trip/types'
import { cx } from '../cx'
import { CompareView } from './CompareView'
import css from './Verdict.module.css'

interface VerdictColumnProps {
  plan: TripPlan | undefined
  loading: boolean
  error: Error | null
  onOpenRoute: (routeId: string) => void
}

/** The column beside the map: plan a trip, compare its routes, or read one route's checkpoints. */
export function VerdictColumn({ plan, loading, error, onOpenRoute }: VerdictColumnProps) {
  return (
    <div className={cx(css.view, css.forward)} style={{ opacity: loading && plan ? 0.5 : 1 }}>
      {loading && !plan && <p className={css.body}>Finding truck routes and checking the weather…</p>}
      {error && !loading && <p className={css.body}>{error.message}</p>}
      {plan && <CompareView plan={plan} onOpenRoute={onOpenRoute} />}
    </div>
  )
}
