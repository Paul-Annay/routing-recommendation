import { risk } from '../../design/tokens/tokens'
import type { PlannedRoute, RiskLevelName, TripPlan } from './types'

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

export function routeById(plan: TripPlan, routeId: string): PlannedRoute {
  const route = plan.routes.find((r) => r.id === routeId)
  if (!route) throw new Error(`No route ${routeId}`)
  return route
}

/** The best route, even when it is not safe to take: every route is then blocked. */
export function topRoute(plan: TripPlan): PlannedRoute {
  return routeById(plan, plan.recommendation.ranking[0])
}

