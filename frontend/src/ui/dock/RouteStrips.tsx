import { useCallback, useRef, useState } from 'react'
import { useAtlas } from '../../state/atlas'
import { RISK_COLOR } from '../../trip/explain'
import { causeLine, readingLine } from '../../trip/readings'
import type { Timeline } from '../../trip/timeline'
import type { TripPlan } from '../../trip/types'
import { hoursAndMinutes, roadCodes, routeLabels } from '../../trip/verdict'
import { cx } from '../cx'
import { RiskChip } from '../primitives/RiskChip'
import { Shields } from '../primitives/Shield'
import { useScrub } from './useTimelineControls'
import css from './Dock.module.css'

interface RouteStripsProps {
  plan: TripPlan
  timeline: Timeline
  headRef: React.RefObject<HTMLDivElement | null>
  tagRef: React.RefObject<HTMLSpanElement | null>
}

interface Readout {
  strip: number
  checkpoint: number
  left: number
  top: number
}

/** One strip per route over the trip's hours: its risk as the truck drives, and its checkpoints. */
export function RouteStrips({ plan, timeline, headRef, tagRef }: RouteStripsProps) {
  const rowsRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const [readout, setReadout] = useState<Readout | null>(null)
  const hoveredRouteId = useAtlas((state) => state.hoveredRouteId)
  const setHoveredRoute = useAtlas((state) => state.setHoveredRoute)
  const setHoveredCheckpoint = useAtlas((state) => state.setHoveredCheckpoint)
  const hoveredCheckpoint = useAtlas((state) => state.hoveredCheckpoint)
  const { tripHours, strips } = timeline
  const pct = (hour: number) => `${(hour / tripHours) * 100}%`
  const labels = routeLabels(plan)
  const bestId = plan.recommendation.route_id

  const toHour = useCallback((fraction: number) => fraction * tripHours, [tripHours])
  useScrub(rowsRef, toHour)

  /** The checkpoint nearest the pointer, shown in a card above the strip. */
  const read = (event: React.MouseEvent<HTMLDivElement>, stripIndex: number) => {
    if (event.buttons) return clearReadout()
    const strip = event.currentTarget.getBoundingClientRect()
    const box = boxRef.current!.getBoundingClientRect()
    const hour = ((event.clientX - strip.left) / strip.width) * tripHours
    const { hours } = strips[stripIndex]
    if (hours.length === 0 || hour > hours[hours.length - 1] + 0.25) return clearReadout()
    const nearest = hours.reduce((best, h, i) => (Math.abs(h - hour) < Math.abs(hours[best] - hour) ? i : best), 0)
    if (readout?.strip === stripIndex && readout.checkpoint === nearest) return
    setHoveredCheckpoint({ routeId: strips[stripIndex].route.id, index: nearest })
    const x = strip.left - box.left + (hours[nearest] / tripHours) * strip.width
    setReadout({
      strip: stripIndex,
      checkpoint: nearest,
      left: Math.min(Math.max(x - 130, 0), box.width - 260),
      top: strip.top - box.top - 98,
    })
  }

  const clearReadout = () => {
    setReadout(null)
    setHoveredCheckpoint(null)
  }

  const shown = readout && strips[readout.strip]
  const shownCheckpoint = readout && shown ? shown.route.checkpoints[readout.checkpoint] : undefined

  return (
    <div ref={boxRef} className={css.strips}>
      <div className={css.row} style={{ marginBottom: 4 }}>
        <span className="fa-label">This trip · hours</span>
        <div className={css.axis} aria-hidden>
          {Array.from({ length: tripHours + 1 }, (_, hour) => (
            <span key={hour} style={{ left: pct(hour) }}>
              {hour === 0 ? '0 h' : `+${hour} h`}
            </span>
          ))}
        </div>
      </div>
      <div ref={rowsRef}>
        {strips.map(({ route, segments, hours }, index) => {
          const best = route.id === bestId
          return (
            <div
              key={route.id}
              className={cx(
                css.stripRow,
                best && css.best,
                hoveredRouteId === route.id && css.highlighted,
                hoveredRouteId !== null && hoveredRouteId !== route.id && css.dimmed,
              )}
              onMouseEnter={() => setHoveredRoute(route.id)}
              onMouseLeave={() => {
                setHoveredRoute(null)
                clearReadout()
              }}
            >
              <div className={css.who}>
                <Shields roads={roadCodes(route.name)} size={20} />
                <span aria-label={`Drive time ${hoursAndMinutes(route.drive_minutes)}`}>
                  {hoursAndMinutes(route.drive_minutes)}
                  {best && ' · BEST'}
                </span>
              </div>
              <div
                className={css.strip}
                data-scrub-track
                onMouseMove={(event) => read(event, index)}
                role="img"
                aria-label={`${route.name}: ${segments.map((s) => `${RISK_LEVEL_TEXT[s.level]} from ${s.from.toFixed(1)} h`).join(', ')}`}
              >
                {timeline.nights
                  .filter((night) => night.from < tripHours)
                  .map((night) => (
                    <span
                      key={night.from}
                      className={css.night}
                      style={{ left: pct(night.from), width: pct(Math.min(night.to, tripHours) - night.from), opacity: 0.14, zIndex: 1 }}
                    />
                  ))}
                {segments.map((segment) => (
                  <span
                    key={segment.from}
                    className={css.segment}
                    style={{ left: pct(segment.from), width: pct(segment.to - segment.from), background: RISK_COLOR[segment.level] }}
                  />
                ))}
                {hours.map((hour, i) => (
                  <span
                    key={hour}
                    className={cx(css.tick, hoveredCheckpoint?.routeId === route.id && hoveredCheckpoint.index === i && css.tickOn)}
                    style={{ left: pct(hour) }}
                  />
                ))}
              </div>
            </div>
          )
        })}
      </div>
      <div className={css.stripHeadLayer} aria-hidden>
        <div />
        <div style={{ position: 'relative' }}>
          <div ref={headRef} className={css.stripHead}>
            <span ref={tagRef} className={css.tag} />
          </div>
        </div>
      </div>
      {readout && shown && shownCheckpoint && (
        <div key={`${readout.strip}:${readout.checkpoint}`} className={css.readout} style={{ left: readout.left, top: readout.top }} role="status">
          <span className="fa-label">
            {labels[shown.route.id]} · mi {Math.round(shownCheckpoint.mile)} · +{shown.hours[readout.checkpoint].toFixed(1)} h
          </span>
          <span className={css.readoutLine}>
            <RiskChip level={shownCheckpoint.risk.level} />
            {readingLine(shownCheckpoint)}
          </span>
          <span className={css.readoutWhy}>{causeLine(shownCheckpoint, plan.load_lb)}</span>
        </div>
      )}
    </div>
  )
}

const RISK_LEVEL_TEXT = { low: 'Low', moderate: 'Moderate', high: 'High', severe: 'Severe', no_travel: 'No Travel' } as const
