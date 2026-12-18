import { RISK_LEVELS } from '../trip/explain'
import { truckAt, type Track } from '../trip/track'
import type { LonLat, TripPlan } from '../trip/types'

type Properties = Record<string, string | number | boolean>

interface Feature<G> {
  type: 'Feature'
  geometry: G
  properties: Properties
}

export interface FeatureCollection<G> {
  type: 'FeatureCollection'
  features: Feature<G>[]
}

type Line = { type: 'LineString'; coordinates: LonLat[] }
type Point = { type: 'Point'; coordinates: LonLat }

const collection = <G>(features: Feature<G>[]): FeatureCollection<G> => ({
  type: 'FeatureCollection',
  features,
})

export function routeLines(plan: TripPlan): FeatureCollection<Line> {
  return collection(
    plan.routes.map((route, i) => ({
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: route.path },
      properties: { routeId: route.id, number: i + 1 },
    })),
  )
}

/** Each checkpoint's feature id, so the map can mark one as hovered. */
export const checkpointId = (routeNumber: number, index: number) => routeNumber * 10_000 + index

/**
 * `level` is 0 (Low) to 4 (No Travel), so the map can sort by it; `risk` is the level's name, which
 * the token colour expressions read.
 */
export function checkpointPoints(plan: TripPlan): FeatureCollection<Point> {
  return collection(
    plan.routes.flatMap((route, routeIndex) =>
      route.checkpoints.map((checkpoint, index) => ({
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: checkpoint.position },
        properties: {
          fid: checkpointId(routeIndex + 1, index),
          routeId: route.id,
          index,
          level: RISK_LEVELS.indexOf(checkpoint.risk.level),
          risk: checkpoint.risk.level,
        },
      })),
    ),
  )
}

/** The trip's start and end, where every route begins and finishes. */
export function endPoints(plan: TripPlan): FeatureCollection<Point> {
  const path = plan.routes[0]?.path ?? []
  if (path.length === 0) return collection([])
  return collection([
    { type: 'Feature', geometry: { type: 'Point', coordinates: path[0] }, properties: { end: 'origin' } },
    { type: 'Feature', geometry: { type: 'Point', coordinates: path[path.length - 1] }, properties: { end: 'destination' } },
  ])
}

export function truckPoints(tracks: Track[], hour: number): FeatureCollection<Point> {
  return collection(
    tracks.map((track, i) => {
      const truck = truckAt(track, hour)
      return {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: truck.position },
        properties: { routeId: track.routeId, number: i + 1, arrived: truck.arrived, heading: truck.heading },
      }
    }),
  )
}

/** [[west, south], [east, north]] around every route. */
export function planBounds(plan: TripPlan): [LonLat, LonLat] {
  const points = plan.routes.flatMap((route) => route.path)
  const lons = points.map((p) => p[0])
  const lats = points.map((p) => p[1])
  return [
    [Math.min(...lons), Math.min(...lats)],
    [Math.max(...lons), Math.max(...lats)],
  ]
}
