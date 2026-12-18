/** The JSON from GET /api/trip-plan. Times are ISO strings with the local UTC offset. */

export type RiskLevelName = 'low' | 'moderate' | 'high' | 'severe' | 'no_travel'
/** 0 = Low ... 4 = No Travel, the same order as RiskLevelName. */
export type RiskLevel = 0 | 1 | 2 | 3 | 4
export type Hazard = 'wind' | 'rain' | 'snow'
export type Criterion =
  | 'no_travel_miles'
  | 'severe_miles'
  | 'high_miles'
  | 'average_risk'
  | 'drive_minutes'
/** GeoJSON order: longitude first. */
export type LonLat = [number, number]

export interface CheckpointRisk {
  level: RiskLevelName
  causes: Hazard[]
  raised_by_load: boolean
}

export interface Checkpoint {
  mile: number
  position: LonLat
  /** Local time at the checkpoint. */
  arrival: string
  wind_mph: number
  gust_mph: number
  rain_in_per_hr: number
  snow_in_per_hr: number
  risk: CheckpointRisk
}

export interface PlannedRoute {
  id: string
  name: string
  /** Local time at the destination. */
  arrival: string
  distance_miles: number
  drive_minutes: number
  average_risk: number
  miles_by_level: Record<RiskLevelName, number>
  path: LonLat[]
  checkpoints: Checkpoint[]
}

/** One place's weather for every slider hour, index 0 = departure. */
export interface PlaceForecast {
  position: LonLat
  wind_mph: number[]
  rain_in_per_hr: number[]
  snow_in_per_hr: number[]
  risk: RiskLevel[]
}

export interface TripPlan {
  /** Local time at the origin. */
  departure: string
  load_lb: number
  interval_miles: 10 | 25 | 50
  recommendation: {
    /** null when every route has No Travel miles: don't depart. */
    route_id: string | null
    ranking: string[]
    /** For each other route, the first rule where the top route beats it. null is an exact tie. */
    lost_on: Record<string, Criterion | null>
  }
  routes: PlannedRoute[]
  forecast: PlaceForecast[]
  notices: string[]
}

export interface TripError {
  error: { code: string; message: string; fields: Record<string, string> }
}
