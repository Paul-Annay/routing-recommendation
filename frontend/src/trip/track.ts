import { bearing, lastIndexAtMost, lerp, milesBetween } from './geometry'
import { hoursBetween } from './time'
import type { LonLat, PlannedRoute } from './types'

/**
 * A route made ready for the slider. Built once per trip, so each frame only
 * needs two binary searches.
 */
export interface Track {
  routeId: string
  /** Hours after departure that the truck reaches each checkpoint. */
  checkpointHours: number[]
  checkpointMiles: number[]
  path: LonLat[]
  /** Distance along the drawn line to each of its points. */
  pathMiles: number[]
  /** The drawn line is simplified, so it is slightly shorter than the route. */
  routeMiles: number
}

export interface TruckState {
  position: LonLat
  /** Compass heading, for turning the truck icon. */
  heading: number
  mile: number
  arrived: boolean
  /** The checkpoint whose stretch of road the truck is on. Its forecast is what the truck meets. */
  checkpointIndex: number
}

export function buildTrack(route: PlannedRoute, departure: string): Track {
  const pathMiles = [0]
  for (let i = 1; i < route.path.length; i++) {
    pathMiles.push(pathMiles[i - 1] + milesBetween(route.path[i - 1], route.path[i]))
  }
  return {
    routeId: route.id,
    checkpointHours: route.checkpoints.map((c) => hoursBetween(departure, c.arrival)),
    checkpointMiles: route.checkpoints.map((c) => c.mile),
    path: route.path,
    pathMiles,
    routeMiles: route.distance_miles,
  }
}

export function truckAt(track: Track, hour: number): TruckState {
  const mile = mileAt(track, hour)
  const { position, heading } = pointAtMile(track, mile)
  const last = track.checkpointHours.length - 1
  return {
    position,
    heading,
    mile,
    arrived: hour >= track.checkpointHours[last],
    checkpointIndex: nearestCheckpoint(track.checkpointMiles, mile),
  }
}

/** Speed between checkpoints comes from the route's own drive times, so slow roads look slow. */
function mileAt(track: Track, hour: number): number {
  const hours = track.checkpointHours
  const miles = track.checkpointMiles
  if (hour <= hours[0]) return miles[0]
  const i = lastIndexAtMost(hours, hour)
  if (i === hours.length - 1) return miles[i]
  return lerp(miles[i], miles[i + 1], (hour - hours[i]) / (hours[i + 1] - hours[i]))
}

function pointAtMile(track: Track, mile: number): { position: LonLat; heading: number } {
  const { path, pathMiles } = track
  const along = (mile / track.routeMiles) * pathMiles[pathMiles.length - 1]
  const i = Math.min(lastIndexAtMost(pathMiles, along), path.length - 2)
  const [start, end] = [path[i], path[i + 1]]
  const segment = pathMiles[i + 1] - pathMiles[i]
  const fraction = segment > 0 ? Math.min((along - pathMiles[i]) / segment, 1) : 0
  return {
    position: [lerp(start[0], end[0], fraction), lerp(start[1], end[1], fraction)],
    heading: bearing(start, end),
  }
}

function nearestCheckpoint(miles: number[], mile: number): number {
  const i = lastIndexAtMost(miles, mile)
  const next = Math.min(i + 1, miles.length - 1)
  return mile - miles[i] <= miles[next] - mile ? i : next
}
