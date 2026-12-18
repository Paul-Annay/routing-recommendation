import type { ExpressionSpecification } from 'maplibre-gl'
import { color } from '../../design/tokens/tokens'
import { RISK_COLOR } from '../trip/explain'
import { milesBetween } from '../trip/geometry'
import type { LonLat, PlannedRoute, RiskLevelName } from '../trip/types'

const CLEAR = 'rgba(0, 0, 0, 0)'

export interface RiskStop {
  /** Where this colour starts, as a share of the drawn line from 0 to 1. */
  start: number
  level: RiskLevelName
}

/**
 * The route's risk colours along its line. Each checkpoint colours the road halfway back to the
 * previous one and halfway on to the next, like the backend's miles covered. Positions are shares
 * of the line measured on the flat map, because that is what MapLibre's `line-progress` measures.
 */
export function riskStops(route: PlannedRoute): RiskStop[] {
  const toFlat = flatShareAtMile(route)
  const { checkpoints } = route
  const stops: RiskStop[] = []
  checkpoints.forEach((checkpoint, i) => {
    const start = i === 0 ? 0 : toFlat((checkpoints[i - 1].mile + checkpoint.mile) / 2)
    const previous = stops[stops.length - 1]
    if (previous?.level === checkpoint.risk.level) return
    if (previous && start <= previous.start) previous.level = checkpoint.risk.level
    else stops.push({ start, level: checkpoint.risk.level })
  })
  return stops
}

/** A `line-gradient` in risk colours. Past `reveal` (0 to 1) the line is not drawn yet. */
export function riskGradient(stops: RiskStop[], reveal = 1): ExpressionSpecification {
  const shown = stops.filter((stop) => stop.start < reveal)
  if (shown.length === 0) return clearGradient()
  const expression: unknown[] = ['step', ['line-progress'], RISK_COLOR[shown[0].level]]
  for (const stop of shown.slice(1)) expression.push(stop.start, RISK_COLOR[stop.level])
  // A step needs at least one stop to be valid.
  if (reveal >= 1 && shown.length === 1) expression.push(1, RISK_COLOR[shown[0].level])
  if (reveal < 1) expression.push(reveal, CLEAR)
  return expression as ExpressionSpecification
}

/** The ink casing under the chosen route, drawn up to `reveal`. */
export function casingGradient(reveal = 1): ExpressionSpecification {
  if (reveal <= 0) return clearGradient()
  if (reveal >= 1) return ['step', ['line-progress'], color.ink, 1, color.ink]
  return ['step', ['line-progress'], color.ink, reveal, CLEAR]
}

function clearGradient(): ExpressionSpecification {
  return ['step', ['line-progress'], CLEAR, 1, CLEAR]
}

/** Maps a route mile to its share of the line on a Web Mercator map. */
function flatShareAtMile(route: PlannedRoute): (mile: number) => number {
  const { path } = route
  const ground = [0]
  const flat = [0]
  for (let i = 1; i < path.length; i++) {
    ground.push(ground[i - 1] + milesBetween(path[i - 1], path[i]))
    flat.push(flat[i - 1] + flatDistance(path[i - 1], path[i]))
  }
  const groundTotal = ground[ground.length - 1]
  const flatTotal = flat[flat.length - 1]
  return (mile) => {
    if (groundTotal === 0 || flatTotal === 0) return 0
    // The drawn line is simplified, so scale route miles onto its own length first.
    const along = Math.min(Math.max(mile / route.distance_miles, 0), 1) * groundTotal
    let i = 1
    while (i < ground.length - 1 && ground[i] < along) i++
    const segment = ground[i] - ground[i - 1]
    const part = segment > 0 ? (along - ground[i - 1]) / segment : 0
    return (flat[i - 1] + part * (flat[i] - flat[i - 1])) / flatTotal
  }
}

function flatDistance([lon1, lat1]: LonLat, [lon2, lat2]: LonLat): number {
  const y = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))
  const dx = ((lon2 - lon1) * Math.PI) / 180
  return Math.hypot(dx, y(lat2) - y(lat1))
}
