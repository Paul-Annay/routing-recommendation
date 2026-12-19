import { useAtlas } from '../../state/atlas'
import { formatDuration } from '../../trip/explain'
import type { PlannedRoute } from '../../trip/types'
import { roadCodes } from '../../trip/verdict'
import { localClock } from '../../trip/zones'
import { cx } from '../cx'
import { MilesByLevelBar } from '../primitives/MilesByLevelBar'
import { Shields } from '../primitives/Shield'
import css from './Verdict.module.css'

interface RouteRowProps {
  route: PlannedRoute
  best: boolean
  /** "+13 min" against the best route. */
  delta: string
  order: number
  onOpen: () => void
}

/** One route: its roads, distance, time and arrival, and its miles at each risk level. */
export function RouteRow({ route, best, delta, order, onOpen }: RouteRowProps) {
  const end = route.checkpoints[route.checkpoints.length - 1]
  const hovered = useAtlas((state) => state.hoveredRouteId)
  const setHoveredRoute = useAtlas((state) => state.setHoveredRoute)
  return (
    <button
      type="button"
      className={cx(
        css.row,
        best && css.best,
        hovered === route.id && css.highlighted,
        hovered !== null && hovered !== route.id && css.dimmed,
      )}
      onMouseEnter={() => setHoveredRoute(route.id)}
      onMouseLeave={() => setHoveredRoute(null)}
      onFocus={() => setHoveredRoute(route.id)}
      onBlur={() => setHoveredRoute(null)}
      style={{ animationDelay: `calc(${order} * var(--fa-stagger))` }}
      onClick={() => {
        // The row unmounts as the detail view opens, so no mouseleave will clear the hover.
        setHoveredRoute(null)
        onOpen()
      }}
      aria-label={`${route.name}${best ? ', best route' : ''}. Show checkpoints`}
    >
      <span className={css.rowTop}>
        <Shields roads={roadCodes(route.name)} size={24} />
        <span className={cx(css.rowTag, best && css.bestTag)}>{best ? 'BEST' : delta}</span>
      </span>
      <span className={css.facts}>
        <span>
          {Math.round(route.distance_miles)}
          <span className="fa-unit"> mi</span>
        </span>
        <span>{formatDuration(route.drive_minutes)}</span>
        <span className={css.arrival}>→ {localClock(route.arrival, end?.position)}</span>
      </span>
      <MilesByLevelBar miles={route.miles_by_level} />
    </button>
  )
}
