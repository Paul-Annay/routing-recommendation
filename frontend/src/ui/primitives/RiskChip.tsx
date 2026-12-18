import { ON_RISK_COLOR, RISK_COLOR, RISK_LABEL } from '../../trip/explain'
import type { RiskLevelName } from '../../trip/types'
import css from './Data.module.css'

/** A risk level as a coloured label. The text says the level, so colour is never the only signal. */
export function RiskChip({ level }: { level: RiskLevelName }) {
  return (
    <span className={css.chip} style={{ background: RISK_COLOR[level], color: ON_RISK_COLOR[level] }}>
      {RISK_LABEL[level]}
    </span>
  )
}
