import type { ExpressionSpecification } from 'maplibre-gl'
import { clampHour, SLIDER_HOURS } from './time'
import type { PlaceForecast } from './types'

export type HeatmapLayer = 'risk' | 'wind' | 'rain' | 'snow'

/**
 * How strong each place looks, from 0 to 1. Overall risk uses the API's levels, so the risk rules
 * live only in the backend. The single-reading layers are scaled so their No Travel limit is full
 * strength: this is only a display scale, not a rule.
 */
const STRENGTH: Record<HeatmapLayer, (place: PlaceForecast, hour: number) => number> = {
  risk: (place, hour) => place.risk[hour] / 4,
  wind: (place, hour) => place.wind_mph[hour] / 55,
  rain: (place, hour) => place.rain_in_per_hr[hour] / 1,
  snow: (place, hour) => place.snow_in_per_hr[hour] / 3,
}

export interface HeatPoint {
  type: 'Feature'
  geometry: { type: 'Point'; coordinates: [number, number] }
  /** "h0" to "h48": strength at each slider hour. */
  properties: Record<string, number>
}

export interface HeatPoints {
  type: 'FeatureCollection'
  features: HeatPoint[]
}

/** Built once per trip and layer. The map then only changes which hour it reads. */
export function heatPoints(forecast: PlaceForecast[], layer: HeatmapLayer): HeatPoints {
  return {
    type: 'FeatureCollection',
    features: forecast.map((place) => {
      const properties: Record<string, number> = {}
      for (let hour = 0; hour <= SLIDER_HOURS; hour++) {
        const strength = STRENGTH[layer](place, hour)
        properties[`h${hour}`] = Math.round(Math.min(Math.max(strength, 0), 1) * 1000) / 1000
      }
      return { type: 'Feature', geometry: { type: 'Point', coordinates: place.position }, properties }
    }),
  }
}

/**
 * A `heatmap-weight` that blends the two whole hours around `hour`. Setting it with
 * setPaintProperty moves the weather smoothly without sending the points to the map again.
 */
export function heatmapWeight(hour: number): ExpressionSpecification {
  const clamped = clampHour(hour)
  const before = Math.floor(clamped)
  const after = Math.min(before + 1, SLIDER_HOURS)
  const fraction = clamped - before
  if (fraction === 0) return ['get', `h${before}`]
  return [
    '+',
    ['*', 1 - fraction, ['get', `h${before}`]],
    ['*', fraction, ['get', `h${after}`]],
  ]
}
