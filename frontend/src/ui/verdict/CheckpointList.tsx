import { useAtlas } from '../../state/atlas'
import type { PlannedRoute } from '../../trip/types'
import { causeLine, readingLine } from '../../trip/readings'
import { localClock } from '../../trip/zones'
import { cx } from '../cx'
import { RiskChip } from '../primitives/RiskChip'
import css from './Verdict.module.css'

interface CheckpointListProps {
  route: PlannedRoute
  loadLb: number
  riskyOnly: boolean
}

/** Every checkpoint on one route: mile, local arrival, the forecast there, and what set its level. */
export function CheckpointList({ route, loadLb, riskyOnly }: CheckpointListProps) {
  const hovered = useAtlas((state) => (state.hoveredCheckpoint?.routeId === route.id ? state.hoveredCheckpoint.index : null))
  const setHoveredCheckpoint = useAtlas((state) => state.setHoveredCheckpoint)
  const shown = route.checkpoints
    .map((checkpoint, index) => ({ checkpoint, index }))
    .filter(({ checkpoint }) => !riskyOnly || checkpoint.risk.level !== 'low')
  if (shown.length === 0) return <p className={css.body}>No risky checkpoints on this route.</p>
  return (
    <ol className={css.checkpoints} aria-label="Checkpoints">
      {shown.map(({ checkpoint, index }) => (
        <li
          key={index}
          className={cx(css.checkpoint, hovered === index && css.highlighted)}
          onMouseEnter={() => setHoveredCheckpoint({ routeId: route.id, index })}
          onMouseLeave={() => setHoveredCheckpoint(null)}
        >
          <span className={css.mile} aria-label={`Mile ${Math.round(checkpoint.mile)}`}>
            {Math.round(checkpoint.mile)}
          </span>
          <span className={css.when}>
            <span>{localClock(checkpoint.arrival, checkpoint.position)}</span>
            <span>{readingLine(checkpoint)}</span>
          </span>
          <RiskChip level={checkpoint.risk.level} />
          {checkpoint.risk.level !== 'low' && <span className={css.why}>{causeLine(checkpoint, loadLb)}</span>}
        </li>
      ))}
    </ol>
  )
}
