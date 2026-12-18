import { formatDuration, RISK_LABEL, routeById, topRoute } from './explain'
import type { Criterion, Hazard, PlannedRoute, RiskLevelName, TripPlan } from './types'

/** U+2011: a hyphen that never breaks a line, so "I‑70" stays whole in headlines. */
const NB_HYPHEN = '\u2011'
/** U+2212, so negative deltas line up with positive ones. */
const MINUS = '\u2212'

export type ShieldKind = 'interstate' | 'us' | 'state'

export interface RoadCode {
  /** As the API names it: "I-70", "US-40", "CO-9", or a plain road name. */
  code: string
  /** null for roads without a number, which show as text. */
  kind: ShieldKind | null
  number: string
}

/** The roads in a route's name, in driving order. */
export function roadCodes(name: string): RoadCode[] {
  return name.split(', ').map((code) => {
    const interstate = /^I-(\w+)$/.exec(code)
    if (interstate) return { code, kind: 'interstate', number: interstate[1] }
    const us = /^US-(\w+)$/.exec(code)
    if (us) return { code, kind: 'us', number: us[1] }
    const state = /^[A-Z]{2}-(\w+)$/.exec(code)
    if (state) return { code, kind: 'state', number: state[1] }
    return { code, kind: null, number: '' }
  })
}

/**
 * A short, unique name per route for table headers: its first road, or if two routes start on the
 * same road, its first road no other route uses.
 */
export function routeLabels(plan: TripPlan): Record<string, string> {
  const roads = Object.fromEntries(plan.routes.map((r) => [r.id, roadCodes(r.name).map((road) => road.code)]))
  const firsts = plan.routes.map((r) => roads[r.id][0])
  return Object.fromEntries(
    plan.routes.map((route, i) => {
      const first = firsts[i]
      if (firsts.filter((f) => f === first).length === 1) return [route.id, first]
      const others = plan.routes.filter((r) => r.id !== route.id).flatMap((r) => roads[r.id])
      return [route.id, roads[route.id].find((road) => !others.includes(road)) ?? `Route ${i + 1}`]
    }),
  )
}

/** "I‑25 / I‑80": a route's first two roads, for sentences. */
export function shortName(route: PlannedRoute): string {
  return nonBreaking(
    roadCodes(route.name)
      .slice(0, 2)
      .map((road) => road.code)
      .join(' / '),
  )
}

/** The routes from best to worst. */
export function rankedRoutes(plan: TripPlan): PlannedRoute[] {
  return plan.recommendation.ranking.map((id) => routeById(plan, id))
}

export function isBlocked(route: PlannedRoute): boolean {
  return route.miles_by_level.no_travel > 0
}

/** The stamp only lands when the winner meets no Severe or No Travel weather. */
export function isCleared(plan: TripPlan): boolean {
  const best = topRoute(plan)
  return plan.recommendation.route_id !== null && best.miles_by_level.severe === 0 && best.miles_by_level.no_travel === 0
}

/** "Take I‑70, CO‑9 and US‑40", or the warning when no route is safe. */
export function headline(plan: TripPlan): string {
  if (plan.recommendation.route_id === null) return 'Every route crosses No Travel weather'
  const roads = roadCodes(topRoute(plan).name).map((road) => road.code)
  const list = roads.length > 1 ? `${roads.slice(0, -1).join(', ')} and ${roads[roads.length - 1]}` : roads[0]
  return nonBreaking(`Take ${list}`)
}

/** The line under the headline, from the first rule that separated the routes. */
export function reasonLine(plan: TripPlan): string {
  const best = topRoute(plan)
  if (plan.recommendation.route_id === null) {
    return `Least exposure: ${shortName(best)}, ${miles(best.miles_by_level.no_travel)} No Travel. Wait for the weather to pass or try a later departure.`
  }
  const ranked = rankedRoutes(plan)
  if (ranked.length === 1) return 'The only truck route found.'
  const runnerUp = ranked[1]
  const criterion = plan.recommendation.lost_on[runnerUp.id]
  const clear = (['high', 'severe', 'no_travel'] as const).every((level) => best.miles_by_level[level] === 0)
  const prefix = clear ? 'Clear all the way. ' : ''
  return prefix + reasonFor(criterion, best, runnerUp, ranked)
}

function reasonFor(criterion: Criterion | null, best: PlannedRoute, other: PlannedRoute, ranked: PlannedRoute[]): string {
  const otherName = shortName(other)
  switch (criterion) {
    case null:
      return `Ties with ${otherName} on every rule.`
    case 'no_travel_miles': {
      const crosses = `crosses ${miles(other.miles_by_level.no_travel)} of No Travel ${hazardsAt(other, 'no_travel')}`
      const saved = best.drive_minutes - other.drive_minutes
      return saved > 0
        ? `${otherName} is ${formatDuration(saved)} faster but ${crosses}.`
        : `${otherName} ${crosses}.`
    }
    case 'severe_miles':
      return `Same No Travel miles, but ${difference(other, best, 'severe')} fewer Severe miles.`
    case 'high_miles':
      return `Same No Travel and Severe miles, but ${difference(other, best, 'high')} fewer High miles.`
    case 'average_risk':
      return `Same Severe and High miles; lower average risk (${best.average_risk.toFixed(2)} vs ${other.average_risk.toFixed(2)}).`
    case 'drive_minutes': {
      const others = ranked.length === 2 ? 'both' : `all ${ranked.length}`
      return `Weather is equal on ${others}. This one is ${formatDuration(other.drive_minutes - best.drive_minutes)} faster.`
    }
  }
}

export interface LadderRow {
  criterion: Criterion
  label: string
  /** One value per route, best route first. */
  values: string[]
  /** The routes this rule ranked below the best, with why. */
  decided: { routeId: string; note: string }[]
}

const RULES: { criterion: Criterion; label: string }[] = [
  { criterion: 'no_travel_miles', label: 'No Travel mi' },
  { criterion: 'severe_miles', label: 'Severe mi' },
  { criterion: 'high_miles', label: 'High mi' },
  { criterion: 'average_risk', label: 'Average risk' },
  { criterion: 'drive_minutes', label: 'Drive time' },
]

const LEVEL_OF: Partial<Record<Criterion, RiskLevelName>> = {
  no_travel_miles: 'no_travel',
  severe_miles: 'severe',
  high_miles: 'high',
}

/** The ranking rules in order, with every route's value and the rule that decided each loser. */
export function ladderRows(plan: TripPlan): LadderRow[] {
  const ranked = rankedRoutes(plan)
  const best = ranked[0]
  const labels = routeLabels(plan)
  return RULES.map(({ criterion, label }) => ({
    criterion,
    label,
    values: ranked.map((route) => ruleValue(route, criterion)),
    decided: ranked
      .slice(1)
      .filter((route) => plan.recommendation.lost_on[route.id] === criterion)
      .map((route) => ({ routeId: route.id, note: `Decided ${nonBreaking(labels[route.id])} (${decidedBy(criterion, route, best)})` })),
  }))
}

function ruleValue(route: PlannedRoute, criterion: Criterion): string {
  const level = LEVEL_OF[criterion]
  if (level) return String(Math.round(route.miles_by_level[level]))
  if (criterion === 'average_risk') return route.average_risk.toFixed(2)
  return hoursAndMinutes(route.drive_minutes)
}

function decidedBy(criterion: Criterion, route: PlannedRoute, best: PlannedRoute): string {
  const level = LEVEL_OF[criterion]
  if (level) return `${miles(route.miles_by_level[level])} ${RISK_LABEL[level]}`
  if (criterion === 'average_risk') return `${route.average_risk.toFixed(2)} vs ${best.average_risk.toFixed(2)}`
  return `${driveDelta(route, best)} slower`.replace(/^\+/, '')
}

/** "+13 min" or "−4 min" against the best route. Empty for the best route itself. */
export function driveDelta(route: PlannedRoute, best: PlannedRoute): string {
  const minutes = Math.round(route.drive_minutes - best.drive_minutes)
  if (route.id === best.id) return ''
  if (minutes === 0) return 'same time'
  return `${minutes > 0 ? '+' : MINUS}${formatDuration(Math.abs(minutes))}`
}

/** "8:33" for 513 minutes. */
export function hoursAndMinutes(minutes: number): string {
  const rounded = Math.round(minutes)
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`
}

function difference(other: PlannedRoute, best: PlannedRoute, level: RiskLevelName): string {
  return String(Math.round(other.miles_by_level[level] - best.miles_by_level[level]))
}

/** "wind", "wind and snow": what caused the route's checkpoints at a level. */
function hazardsAt(route: PlannedRoute, level: RiskLevelName): string {
  const found = new Set<Hazard>()
  for (const checkpoint of route.checkpoints) {
    if (checkpoint.risk.level === level) checkpoint.risk.causes.forEach((cause) => found.add(cause))
  }
  const list = (['wind', 'rain', 'snow'] as const).filter((hazard) => found.has(hazard))
  if (list.length === 0) return 'weather'
  return list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`
}

function miles(value: number): string {
  return `${Math.round(value).toLocaleString('en-US')} mi`
}

function nonBreaking(text: string): string {
  return text.replace(/-/g, NB_HYPHEN)
}
