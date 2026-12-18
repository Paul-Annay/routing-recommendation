import { risk } from '../../design/tokens/tokens'
import type { Criterion, PlannedRoute, RiskLevelName, TripPlan } from './types'

export const RISK_LEVELS: RiskLevelName[] = ['low', 'moderate', 'high', 'severe', 'no_travel']

export const RISK_LABEL: Record<RiskLevelName, string> = {
  low: 'Low',
  moderate: 'Moderate',
  high: 'High',
  severe: 'Severe',
  no_travel: 'No Travel',
}

/** Fill colours from the design tokens. Only weather data uses them. */
export const RISK_COLOR: Record<RiskLevelName, string> = {
  low: risk.low.fill,
  moderate: risk.moderate.fill,
  high: risk.high.fill,
  severe: risk.severe.fill,
  no_travel: risk.no_travel.fill,
}

/** Text colour on each fill: ink on the light ones, white on Severe and No Travel. */
export const ON_RISK_COLOR: Record<RiskLevelName, string> = {
  low: risk.low.on,
  moderate: risk.moderate.on,
  high: risk.high.on,
  severe: risk.severe.on,
  no_travel: risk.no_travel.on,
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = Math.round(minutes % 60)
  if (hours === 0) return `${rest} min`
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

export function formatMiles(miles: number): string {
  return `${Math.round(miles).toLocaleString('en-US')} mi`
}

/** Route 1, 2 or 3, in the order the API listed them. Trucks and cards share this number. */
export function routeNumber(plan: TripPlan, routeId: string): number {
  return plan.routes.findIndex((route) => route.id === routeId) + 1
}

export function routeById(plan: TripPlan, routeId: string): PlannedRoute {
  const route = plan.routes.find((r) => r.id === routeId)
  if (!route) throw new Error(`No route ${routeId}`)
  return route
}

/** The best route, even when it is not safe to take: every route is then blocked. */
export function topRoute(plan: TripPlan): PlannedRoute {
  return routeById(plan, plan.recommendation.ranking[0])
}

const LEVEL_FOR: Partial<Record<Criterion, RiskLevelName>> = {
  no_travel_miles: 'no_travel',
  severe_miles: 'severe',
  high_miles: 'high',
}

/** Why `route` ranks below the top route, in one short line. */
export function whyNotChosen(plan: TripPlan, route: PlannedRoute): string {
  const best = topRoute(plan)
  const criterion = plan.recommendation.lost_on[route.id]
  if (criterion === undefined) throw new Error(`${route.id} is the top route`)
  if (criterion === null) return 'Tied with the top route'
  const level = LEVEL_FOR[criterion]
  if (level) {
    const theirs = formatMiles(route.miles_by_level[level])
    const ours = formatMiles(best.miles_by_level[level])
    return `${theirs} of ${RISK_LABEL[level]} weather, against ${ours}`
  }
  if (criterion === 'average_risk') {
    return `Rougher weather overall (risk ${route.average_risk.toFixed(2)} against ${best.average_risk.toFixed(2)})`
  }
  return `${formatDuration(route.drive_minutes - best.drive_minutes)} slower`
}

/** Why the top route is best, for the recommendation banner. */
export function whyChosen(plan: TripPlan): string {
  const others = Object.values(plan.recommendation.lost_on)
  if (others.length === 0) return 'The only truck route found.'
  const best = topRoute(plan)
  const risky = RISK_LEVELS.slice(1).some((level) => best.miles_by_level[level] > 0)
  if (others.every((criterion) => criterion === 'drive_minutes')) {
    return risky ? 'Fastest, and no route has safer weather.' : 'Fastest, with low risk all the way.'
  }
  return 'Safest weather of the routes found.'
}
