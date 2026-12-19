import { getPosition, getTimes } from 'suncalc'
import { clockAt, hoursBetween, SLIDER_HOURS } from './time'
import type { LonLat, PlaceForecast, PlannedRoute, RiskLevelName, TripPlan } from './types'

const MS_PER_HOUR = 3_600_000
/** The sun's centre this far below the horizon counts as set, as in suncalc's sunset. */
const SUNSET_ALTITUDE = (-0.833 * Math.PI) / 180

/** The worst forecast level anywhere in the corridor, for each hour from 0 to 48 (0 Low to 4 No Travel). */
export function corridorRisk(forecast: PlaceForecast[]): number[] {
  return Array.from({ length: SLIDER_HOURS + 1 }, (_, hour) =>
    forecast.reduce((worst, place) => Math.max(worst, place.risk[hour] ?? 0), 0),
  )
}

/** Hours the longest route takes, rounded up: the width of the strips. */
export function tripHours(plan: TripPlan): number {
  const longest = Math.max(0, ...plan.routes.map((route) => hoursBetween(plan.departure, route.arrival)))
  return Math.min(SLIDER_HOURS, Math.max(1, Math.ceil(longest)))
}

export interface StripSegment {
  from: number
  to: number
  level: RiskLevelName
}

/**
 * A route's risk over time: each checkpoint covers from halfway after the one before it to halfway
 * before the next, like the miles the backend counts. Neighbours at the same level merge.
 */
export function stripSegments(route: PlannedRoute, departure: string): StripSegment[] {
  const hours = checkpointHours(route, departure)
  const end = hoursBetween(departure, route.arrival)
  const segments: StripSegment[] = []
  route.checkpoints.forEach((checkpoint, i) => {
    const from = i === 0 ? 0 : (hours[i - 1] + hours[i]) / 2
    const to = i === hours.length - 1 ? end : (hours[i] + hours[i + 1]) / 2
    const previous = segments[segments.length - 1]
    if (previous?.level === checkpoint.risk.level) previous.to = to
    else segments.push({ from, to, level: checkpoint.risk.level })
  })
  return segments
}

/** Hours after departure at which the truck reaches each checkpoint. */
export function checkpointHours(route: PlannedRoute, departure: string): number[] {
  return route.checkpoints.map((checkpoint) => hoursBetween(departure, checkpoint.arrival))
}

/** The level the route's truck is in at `hour`, or null once it has arrived. */
export function levelAt(segments: StripSegment[], hour: number): RiskLevelName | null {
  return segments.find((segment) => hour >= segment.from && hour < segment.to)?.level ?? null
}

/** True while any route's truck is in No Travel weather. */
export function inNoTravel(strips: StripSegment[][], hour: number): boolean {
  return strips.some((segments) => levelAt(segments, hour) === 'no_travel')
}

export interface NightBand {
  from: number
  to: number
}

/** When the sun is down at `position`, in hours after departure, clipped to 0 to `hours`. */
export function nightBands(departure: string, [lon, lat]: LonLat, hours = SLIDER_HOURS): NightBand[] {
  const start = Date.parse(departure)
  const events: { at: number; sets: boolean }[] = []
  for (let day = -1; day <= Math.ceil(hours / 24) + 1; day++) {
    const times = getTimes(new Date(start + day * 24 * MS_PER_HOUR), lat, lon)
    if (times.sunset) events.push({ at: (times.sunset.getTime() - start) / MS_PER_HOUR, sets: true })
    if (times.sunrise) events.push({ at: (times.sunrise.getTime() - start) / MS_PER_HOUR, sets: false })
  }
  events.sort((a, b) => a.at - b.at)

  const bands: NightBand[] = []
  let nightFrom: number | null = getPosition(new Date(start), lat, lon).altitude < SUNSET_ALTITUDE ? 0 : null
  for (const event of events) {
    if (event.at <= 0 || event.at >= hours) continue
    if (event.sets && nightFrom === null) nightFrom = event.at
    else if (!event.sets && nightFrom !== null) {
      bands.push({ from: nightFrom, to: event.at })
      nightFrom = null
    }
  }
  if (nightFrom !== null) bands.push({ from: nightFrom, to: hours })
  return bands
}

export function isNight(bands: NightBand[], hour: number): boolean {
  return bands.some((band) => hour >= band.from && hour < band.to)
}

/** Ruler labels every 6 hours: the weekday on the first label of each day, as in "Sat 6 AM", "12 PM". */
export function rulerTicks(departure: string): RulerTick[] {
  let lastDay = ''
  let lastNarrowDay = ''
  return Array.from({ length: SLIDER_HOURS / 6 + 1 }, (_, i) => {
    const hour = i * 6
    const [day, time, half] = clockAt(departure, hour).split(' ')
    const short = `${time.replace(':00', '')} ${half}`
    const label = day === lastDay ? short : `${day} ${short}`
    lastDay = day
    if (i % 2 === 1) return { hour, label, narrowLabel: null }
    const narrowLabel = day === lastNarrowDay ? short : `${day} ${short}`
    lastNarrowDay = day
    return { hour, label, narrowLabel }
  })
}

/**
 * A ruler tick every 6 hours. On a narrow ruler only every 12th hour is labelled, with
 * `narrowLabel` naming the day the first time it appears among those.
 */
export interface RulerTick {
  hour: number
  label: string
  narrowLabel: string | null
}


export interface RouteStrip {
  route: PlannedRoute
  segments: StripSegment[]
  /** Hours after departure of each checkpoint, for ticks and hover. */
  hours: number[]
}

/** Everything the dock draws for one trip, worked out once per plan. Strips are best first. */
export interface Timeline {
  departure: string
  corridor: number[]
  tripHours: number
  nights: NightBand[]
  ticks: RulerTick[]
  strips: RouteStrip[]
}

export function buildTimeline(plan: TripPlan, ranked: PlannedRoute[]): Timeline {
  const origin = plan.routes[0]?.path[0] ?? [0, 0]
  return {
    departure: plan.departure,
    corridor: corridorRisk(plan.forecast),
    tripHours: tripHours(plan),
    nights: nightBands(plan.departure, origin),
    ticks: rulerTicks(plan.departure),
    strips: ranked.map((route) => ({
      route,
      segments: stripSegments(route, plan.departure),
      hours: checkpointHours(route, plan.departure),
    })),
  }
}
