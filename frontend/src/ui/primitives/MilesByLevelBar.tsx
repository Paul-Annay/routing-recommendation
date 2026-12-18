import { RISK_COLOR, RISK_LABEL, RISK_LEVELS } from '../../trip/explain'
import type { RiskLevelName } from '../../trip/types'
import css from './Data.module.css'

/** A route's miles at each level, as true-to-scale widths. */
export function MilesByLevelBar({ miles }: { miles: Record<RiskLevelName, number> }) {
  const present = RISK_LEVELS.filter((level) => miles[level] > 0)
  const summary = present.map((level) => `${Math.round(miles[level])} mi ${RISK_LABEL[level]}`).join(', ')
  return (
    <span className={css.bar} role="img" aria-label={summary}>
      {present.map((level) => (
        <span key={level} style={{ flexGrow: miles[level], background: RISK_COLOR[level] }} />
      ))}
    </span>
  )
}
