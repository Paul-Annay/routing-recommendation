import { useCallback } from 'react'
import { RISK_COLOR, RISK_LEVELS } from '../../trip/explain'
import { SLIDER_HOURS } from '../../trip/time'
import type { Timeline } from '../../trip/timeline'
import { useScrub } from './useTimelineControls'
import css from './Dock.module.css'

const pct = (hour: number) => `${(hour / SLIDER_HOURS) * 100}%`

interface ForecastRulerProps {
  timeline: Timeline
  /** Filled with the playhead line, which the dock moves every frame. */
  headRef: React.RefObject<HTMLDivElement | null>
  sliderRef: React.RefObject<HTMLDivElement | null>
}

/** All 48 forecast hours: the worst corridor risk each hour, night, and the trip's window. */
export function ForecastRuler({ timeline, headRef, sliderRef }: ForecastRulerProps) {
  const toHour = useCallback((fraction: number) => fraction * SLIDER_HOURS, [])
  useScrub(sliderRef, toHour)
  const barWidth = 100 / SLIDER_HOURS
  return (
    <div className={css.row}>
      <div>
        <div className="fa-label">Forecast · 0–48 h</div>
        <div className={css.caption}>Worst risk in the corridor, by hour</div>
      </div>
      <div
        ref={sliderRef}
        className={css.ruler}
        role="slider"
        tabIndex={0}
        aria-label="Forecast hour"
        aria-valuemin={0}
        aria-valuemax={SLIDER_HOURS}
        aria-valuenow={0}
      >
        <div className={css.ticks} aria-hidden>
          {timeline.ticks.map((tick) => (
            <span key={tick.hour} className={tick.narrowLabel ? undefined : css.minorTick} style={{ left: pct(tick.hour) }}>
              <span className={css.wideLabel}>{tick.label}</span>
              {tick.narrowLabel && <span className={css.narrowLabel}>{tick.narrowLabel}</span>}
            </span>
          ))}
        </div>
        <div className={css.bars} aria-hidden>
          {timeline.nights.map((night) => (
            <span key={night.from} className={css.night} style={{ left: pct(night.from), width: pct(night.to - night.from), opacity: 0.08 }} />
          ))}
          {timeline.corridor.slice(0, SLIDER_HOURS).map((level, hour) => (
            <i
              key={hour}
              className={css.bar}
              style={{
                left: `${hour * barWidth}%`,
                width: `${barWidth}%`,
                height: 6 + level * 7,
                background: level > 0 ? RISK_COLOR[RISK_LEVELS[level]] : 'var(--fa-rule)',
              }}
            />
          ))}
        </div>
        <div className={css.bracket} style={{ width: pct(timeline.tripHours) }} aria-hidden>
          <b>THIS TRIP</b>
        </div>
        <div ref={headRef} className={css.rulerHead} aria-hidden />
      </div>
    </div>
  )
}
