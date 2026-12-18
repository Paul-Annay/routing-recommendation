import { useEffect, useMemo, useRef } from 'react'
import { useAtlas } from '../../state/atlas'
import { clockAt, SLIDER_HOURS } from '../../trip/time'
import { buildTimeline, inNoTravel, type Timeline } from '../../trip/timeline'
import type { TripPlan } from '../../trip/types'
import { rankedRoutes } from '../../trip/verdict'
import { zoneName } from '../../trip/zones'
import { ForecastRuler } from './ForecastRuler'
import { RouteStrips } from './RouteStrips'
import { Transport } from './Transport'
import { usePlayback, useTimelineKeys } from './useTimelineControls'
import css from './Dock.module.css'

/** Transport, the 48-hour forecast ruler and the trip's route strips, sharing one playhead. */
export function Dock({ plan }: { plan: TripPlan }) {
  const timeline = useMemo(() => buildTimeline(plan, rankedRoutes(plan)), [plan])
  const zone = zoneName(plan.departure, plan.routes[0]?.path[0])
  const sliderRef = useRef<HTMLDivElement>(null)
  const rulerHeadRef = useRef<HTMLDivElement>(null)
  const stripHeadRef = useRef<HTMLDivElement>(null)
  const tagRef = useRef<HTMLSpanElement>(null)

  usePlayback()
  useTimelineKeys()

  // The playhead moves every frame without React: it reads the hour straight from the store.
  useEffect(() => {
    const paint = playheadPainter(timeline, zone, {
      slider: sliderRef.current!,
      rulerHead: rulerHeadRef.current!,
      stripHead: stripHeadRef.current!,
      tag: tagRef.current!,
    })
    paint(useAtlas.getState().hour)
    return useAtlas.subscribe((state, previous) => {
      if (state.hour !== previous.hour) paint(state.hour)
    })
  }, [timeline, zone])

  return (
    <div className={css.dock}>
      <Transport departure={plan.departure} zone={zone} />
      <ForecastRuler timeline={timeline} headRef={rulerHeadRef} sliderRef={sliderRef} />
      <RouteStrips plan={plan} timeline={timeline} headRef={stripHeadRef} tagRef={tagRef} />
    </div>
  )
}

interface PlayheadElements {
  slider: HTMLElement
  rulerHead: HTMLElement
  stripHead: HTMLElement
  tag: HTMLElement
}

function playheadPainter(timeline: Timeline, zone: string, el: PlayheadElements) {
  const strips = timeline.strips.map((strip) => strip.segments)
  let wasAlert = false
  return (hour: number) => {
    const clock = clockAt(timeline.departure, hour)
    el.rulerHead.style.left = `${(hour / SLIDER_HOURS) * 100}%`
    el.slider.setAttribute('aria-valuenow', hour.toFixed(1))
    el.slider.setAttribute('aria-valuetext', `${clock} ${zone}`)

    const share = hour / timeline.tripHours
    el.stripHead.style.display = share <= 1 ? '' : 'none'
    el.stripHead.style.left = `${share * 100}%`
    // Keep the tag inside the strips near either end.
    el.tag.style.setProperty('--tag-shift', share < 0.08 ? '-8px' : share > 0.92 ? 'calc(-100% + 8px)' : '-50%')

    const alert = inNoTravel(strips, hour)
    el.stripHead.classList.toggle(css.alert, alert)
    el.tag.textContent = alert ? 'No travel ahead' : `${clock} · +${hour.toFixed(Number.isInteger(hour) ? 0 : 1)} h`
    if (alert && !wasAlert) {
      el.tag.classList.remove(css.shake)
      void el.tag.offsetWidth
      el.tag.classList.add(css.shake)
    }
    wasAlert = alert
  }
}
