import { routeById } from '../../trip/explain'
import type { TripPlan } from '../../trip/types'
import { cx } from '../cx'
import { CompareView } from './CompareView'
import { DetailView } from './DetailView'
import { PlanView } from './PlanView'
import { ErrorView, LoadingView } from './StatusViews'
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
  onRetry: () => void
}

/** The column beside the map: plan a trip, compare its routes, or read one route's checkpoints. */
export function VerdictColumn({ plan, loading, error, openRouteId, wentBack, onOpenRoute, onBack, onRetry }: VerdictColumnProps) {
  const openRoute = plan && openRouteId && plan.routes.some((r) => r.id === openRouteId) ? routeById(plan, openRouteId) : null
  const view = error && !loading ? 'error' : !plan ? (loading ? 'loading' : 'plan') : openRoute ? `detail-${openRoute.id}` : 'compare'
  return (
    <div
      key={view}
      className={cx(css.view, wentBack ? css.enterBack : css.enterForward)}
      style={{ opacity: loading && plan ? 0.5 : 1 }}
      aria-busy={loading}
    >
      {view === 'plan' && <PlanView />}
      {view === 'loading' && <LoadingView />}
      {view === 'error' && error && <ErrorView error={error} onRetry={onRetry} />}
      {view === 'compare' && plan && <CompareView plan={plan} onOpenRoute={onOpenRoute} />}
      {openRoute && plan && view !== 'error' && <DetailView route={openRoute} loadLb={plan.load_lb} onBack={onBack} />}
    </div>
  )
}
