import type { Checkpoint, PlannedRoute, RiskLevelName } from './types'

export const DEPARTURE = '2026-12-19T06:00:00-07:00'

export function checkpoint(mile: number, arrival: string, level: RiskLevelName = 'low'): Checkpoint {
  return {
    mile,
    position: [0, 0],
    arrival,
    wind_mph: 5,
    gust_mph: 9,
    rain_in_per_hr: 0,
    snow_in_per_hr: 0,
    risk: { level, causes: [], raised_by_load: false },
  }
}

/**
 * Due east along the equator, where a degree of longitude is about 69 miles. It is 100 route
 * miles: 50 in the first hour on the highway, then 50 in the next two hours on slower roads,
 * crossing into Central time on the way.
 */
export const EAST_ROUTE: PlannedRoute = {
  id: 'route-1',
  name: 'East',
  arrival: '2026-12-19T10:00:00-06:00',
  distance_miles: 100,
  drive_minutes: 180,
  average_risk: 0,
  miles_by_level: { low: 100, moderate: 0, high: 0, severe: 0, no_travel: 0 },
  path: [
    [0, 0],
    [0.5, 0],
    [1.5, 0],
  ],
  checkpoints: [
    checkpoint(0, '2026-12-19T06:00:00-07:00'),
    checkpoint(50, '2026-12-19T07:00:00-07:00'),
    checkpoint(100, '2026-12-19T10:00:00-06:00'),
  ],
}
