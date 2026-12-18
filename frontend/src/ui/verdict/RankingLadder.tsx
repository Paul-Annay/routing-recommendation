import type { CSSProperties } from 'react'
import type { TripPlan } from '../../trip/types'
import { ladderRows, rankedRoutes, routeLabels } from '../../trip/verdict'
import { cx } from '../cx'
import css from './Verdict.module.css'

/** The ranking rules top to bottom, one column per route. Rows that decided a loser are marked. */
export function RankingLadder({ plan }: { plan: TripPlan }) {
  const ranked = rankedRoutes(plan)
  const labels = routeLabels(plan)
  return (
    <div className={css.ladder} role="table" aria-label="How the routes rank" style={{ '--routes': ranked.length } as CSSProperties}>
      <div role="row" className={cx(css.ladderHead, 'fa-label')}>
        <span role="columnheader">Ranking</span>
        {ranked.map((route) => (
          <span role="columnheader" key={route.id}>
            {labels[route.id]}
          </span>
        ))}
      </div>
      {ladderRows(plan).map((row) => (
        <div role="row" key={row.criterion} className={cx(css.ladderRow, row.decided.length > 0 && css.decides)}>
          <span role="rowheader">{row.label}</span>
          {row.values.map((value, i) => (
            <span role="cell" key={ranked[i].id} className={cx(css.number, i === 0 && css.winner)}>
              {value}
            </span>
          ))}
          {row.decided.map((decided) => (
            <span key={decided.routeId} className={css.why}>
              {decided.note}
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}
