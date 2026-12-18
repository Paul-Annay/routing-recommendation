import { routeById } from '../../trip/explain'
import type { TripPlan } from '../../trip/types'
import { cx } from '../cx'
import { CompareView } from './CompareView'
import { DetailView } from './DetailView'
import { PlanView } from './PlanView'
import css from './Verdict.module.css'

interface VerdictColumnProps {
  plan: TripPlan | undefined
  loading: boolean
  error: Error | null
  /** The route whose checkpoints are open, or null to compare every route. */
  openRouteId: string | null
  /** True when the last move went back a state, so the view slides in from the left. */
  wentBack: boolean
  onOpenRoute: (routeId: string) => void
  onBack: () => void
}

/** The column beside the map: plan a trip, compare its routes, or read one route's checkpoints. */
export function VerdictColumn({ plan, loading, error, openRouteId, wentBack, onOpenRoute, onBack }: VerdictColumnProps) {
  const view = !plan && !loading && !error ? 'plan' : 'other'
  const openRoute = plan && openRouteId && plan.routes.some((r) => r.id === openRouteId) ? routeById(plan, openRouteId) : null
  return (
    <div
      key={openRoute ? `detail-${openRoute.id}` : view === 'plan' ? 'plan' : 'compare'}
      className={cx(css.view, wentBack ? css.enterBack : css.enterForward)}
      style={{ opacity: loading && plan ? 0.5 : 1 }}
    >
      {view === 'plan' && <PlanView />}
      {loading && !plan && <p className={css.body}>Finding truck routes and checking the weather…</p>}
      {error && !loading && <p className={css.body}>{error.message}</p>}
      {plan && openRoute && <DetailView route={openRoute} loadLb={plan.load_lb} onBack={onBack} />}
      {plan && !openRoute && <CompareView plan={plan} onOpenRoute={onOpenRoute} />}
    </div>
  )
}
