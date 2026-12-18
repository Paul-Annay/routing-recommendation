import type { LonLat } from './types'

const EARTH_RADIUS_MILES = 3958.8
const toRadians = (degrees: number) => (degrees * Math.PI) / 180

/** Great-circle distance in miles. */
export function milesBetween([lon1, lat1]: LonLat, [lon2, lat2]: LonLat): number {
  const dLat = toRadians(lat2 - lat1)
  const dLon = toRadians(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.sqrt(a))
}

/** Compass heading from a to b: 0 is north, 90 is east. */
export function bearing([lon1, lat1]: LonLat, [lon2, lat2]: LonLat): number {
  const dLon = toRadians(lon2 - lon1)
  const y = Math.sin(dLon) * Math.cos(toRadians(lat2))
  const x =
    Math.cos(toRadians(lat1)) * Math.sin(toRadians(lat2)) -
    Math.sin(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.cos(dLon)
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}

/** The last index whose value is at most `target`, or 0 if none is. `sorted` must rise. */
export function lastIndexAtMost(sorted: number[], target: number): number {
  let low = 0
  let high = sorted.length - 1
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (sorted[middle] <= target) low = middle
    else high = middle - 1
  }
  return low
}

export function lerp(a: number, b: number, fraction: number): number {
  return a + (b - a) * fraction
}
