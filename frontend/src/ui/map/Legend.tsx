import { RISK_COLOR, RISK_LABEL, RISK_LEVELS } from '../../trip/explain'
import type { HeatmapLayer } from '../../trip/heatmap'
import type { RiskLevelName } from '../../trip/types'
import { cx } from '../cx'
import css from './MapOverlays.module.css'

/** Where each reading turns Moderate, High, Severe and No Travel. Display only: the backend decides. */
const THRESHOLDS: Record<Exclude<HeatmapLayer, 'risk'>, { title: string; unit: string; from: [string, string, string, string]; note: string }> = {
  wind: { title: 'Wind', unit: 'mph', from: ['25', '35', '45', '55'], note: 'Loads over 40,000 lb raise wind from 35 mph; over 30,000 lb, from 45.' },
  rain: { title: 'Rain', unit: 'in/hr', from: ['0.10', '0.25', '0.50', '>1.00'], note: 'Heat shows rain at the playhead hour.' },
  snow: { title: 'Snow', unit: 'in/hr', from: ['0.5', '1.0', '2.0', '>3.0'], note: 'Heat shows snow at the playhead hour.' },
}

const RISKY: RiskLevelName[] = ['moderate', 'high', 'severe', 'no_travel']

/** What the colours on the map mean for the layer shown. */
export function Legend({ layer }: { layer: HeatmapLayer }) {
  if (layer === 'risk') {
    return (
      <section className={cx(css.float, css.legend)} aria-label="Legend">
        <span className="fa-label">Weather risk</span>
        <span className={css.items}>
          {RISK_LEVELS.map((level) => (
            <span key={level}>
              <span className={css.swatch} style={{ background: RISK_COLOR[level] }} />
              {RISK_LABEL[level]}
            </span>
          ))}
        </span>
        <span className={css.note}>Heat shows the worst level at the playhead hour.</span>
      </section>
    )
  }
  const scale = THRESHOLDS[layer]
  return (
    <section className={cx(css.float, css.legend)} aria-label="Legend">
      <span className="fa-label">
        {scale.title} · {scale.unit}
      </span>
      <span className={css.items}>
        {RISKY.map((level, i) => (
          <span key={level}>
            <span className={css.swatch} style={{ background: RISK_COLOR[level] }} />
            <span className="fa-mono">{scale.from[i]}</span> {RISK_LABEL[level]}
          </span>
        ))}
      </span>
      <span className={css.note}>{scale.note}</span>
    </section>
  )
}
