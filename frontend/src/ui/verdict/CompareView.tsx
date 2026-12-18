import { topRoute } from '../../trip/explain'
import { useAtlas } from '../../state/atlas'
import type { TripPlan } from '../../trip/types'
import { driveDelta, headline, isCleared, rankedRoutes, reasonLine } from '../../trip/verdict'
import { RankingLadder } from './RankingLadder'
import { RouteRow } from './RouteRow'
import { NoticesBanner } from './StatusViews'
import css from './Verdict.module.css'

interface CompareViewProps {
  plan: TripPlan
  onOpenRoute: (routeId: string) => void
}

/** The verdict, the rules that decided it, and every route. */
export function CompareView({ plan, onOpenRoute }: CompareViewProps) {
  const best = topRoute(plan)
  const safe = plan.recommendation.route_id !== null
  // Replaying the arrival (R) remounts the stamp and rows so their entrance plays again.
  const arrival = useAtlas((state) => state.arrival)
  return (
    <>
      <NoticesBanner notices={plan.notices} />
      <div className={css.eyebrowRow}>
        <span className="fa-label">{safe ? 'Recommendation' : 'No safe route'}</span>
        {isCleared(plan) && (
          <span key={arrival} className={css.stamp}>
            Route cleared
          </span>
        )}
      </div>
      <h2 className={css.headline}>{headline(plan)}</h2>
      <p className={css.body}>{reasonLine(plan)}</p>
      {plan.routes.length > 1 && <RankingLadder plan={plan} />}
      <section key={arrival} className={css.rows} aria-label="Routes">
        <span className="fa-label">Routes · click for checkpoints</span>
        {rankedRoutes(plan).map((route, i) => (
          <RouteRow
            key={route.id}
            route={route}
            best={safe && route.id === best.id}
            delta={!safe && i === 0 ? 'LEAST EXPOSURE' : driveDelta(route, best)}
            order={i}
            onOpen={() => onOpenRoute(route.id)}
          />
        ))}
      </section>
    </>
  )
}
