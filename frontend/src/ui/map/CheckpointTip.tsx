import type { CheckpointHover } from '../../map/controller'
import { RISK_COLOR, routeById } from '../../trip/explain'
import { causeLine, readingLine } from '../../trip/readings'
import type { TripPlan } from '../../trip/types'
import { routeLabels } from '../../trip/verdict'
import { localClock } from '../../trip/zones'
import { cx } from '../cx'
import { RiskChip } from '../primitives/RiskChip'
import css from './MapOverlays.module.css'

const WIDTH = 280
const GAP = 14

interface CheckpointTipProps {
  plan: TripPlan
  hover: CheckpointHover
}

/** One ring growing out of a hovered checkpoint's marker, in its risk colour. */
export function CheckpointPulse({ plan, at }: { plan: TripPlan; at: CheckpointHover }) {
  const checkpoint = routeById(plan, at.routeId).checkpoints[at.index]
  if (!checkpoint) return null
  return (
    <span
      key={`${at.routeId}:${at.index}`}
      className={css.pulse}
      style={{ left: at.x, top: at.y, borderColor: RISK_COLOR[checkpoint.risk.level] }}
      aria-hidden
    />
  )
}

/** The forecast at a checkpoint hovered on the map, in a card beside it. */
export function CheckpointTip({ plan, hover }: CheckpointTipProps) {
  const route = routeById(plan, hover.routeId)
  const checkpoint = route.checkpoints[hover.index]
  if (!checkpoint) return null
  const left = Math.min(Math.max(hover.x - WIDTH / 2, 8), hover.width - WIDTH - 8)
  const above = hover.y > 170
  const key = `${hover.routeId}:${hover.index}`
  return (
    <>
      <div
        key={key}
        role="tooltip"
        className={cx(css.float, css.tip)}
        style={above ? { left, bottom: hover.height - hover.y + GAP } : { left, top: hover.y + GAP }}
      >
        <span className={css.tipHead}>
          <span className="fa-label">
            {routeLabels(plan)[route.id]} · mi {Math.round(checkpoint.mile)}
          </span>
          <span className={css.tipClock}>{localClock(checkpoint.arrival, checkpoint.position)}</span>
        </span>
        <span className={css.tipReading}>
          <RiskChip level={checkpoint.risk.level} />
          {readingLine(checkpoint)}
        </span>
        <span className={css.tipWhy}>{causeLine(checkpoint, plan.load_lb)}</span>
      </div>
    </>
  )
}
