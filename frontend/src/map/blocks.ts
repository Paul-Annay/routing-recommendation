import type { ExpressionSpecification, FilterSpecification } from 'maplibre-gl'
import { riskColorExpression } from '../../design/tokens/tokens'
import { clampHour, SLIDER_HOURS } from '../trip/time'
import type { PlaceForecast } from '../trip/types'
import type { FeatureCollection, Polygon } from 'geojson'

const KM_PER_MILE = 1.609
const KM_PER_DEGREE_LAT = 111.32
/** Share of the gap between forecast places a block covers, so neighbours read as a row with gaps. */
const BLOCK_SHARE = 0.7
/** Height per risk level, and the extra height any risky block starts with, in metres. */
const METRES_PER_LEVEL = 6000
const BASE_METRES = 2000

const COLOR_BY_LEVEL = ['low', 'moderate', 'high', 'severe', 'no_travel'] as const

/**
 * One square block per forecast place. Places sit one checkpoint interval apart along the routes, so a
 * block is sized to that gap: at trip zoom a few-kilometre cell would be a pixel or two wide.
 * `h0`…`h48` hold its risk level (0 Low to 4 No Travel) at each hour, so moving through time only
 * changes which property the paint expressions read.
 */
export function blockCells(forecast: PlaceForecast[], intervalMiles: number): FeatureCollection<Polygon> {
  const halfKm = (intervalMiles * KM_PER_MILE * BLOCK_SHARE) / 2
  return {
    type: 'FeatureCollection',
    features: forecast.map(({ position: [lon, lat], risk }, i) => {
      const dLat = halfKm / KM_PER_DEGREE_LAT
      const dLon = dLat / Math.cos((lat * Math.PI) / 180)
      const properties: Record<string, number> = {}
      for (let hour = 0; hour <= SLIDER_HOURS; hour++) properties[`h${hour}`] = risk[hour] ?? 0
      // Its place in the corridor, 0 to 1, so blocks can rise one after another.
      properties.order = forecast.length > 1 ? i / (forecast.length - 1) : 0
      return {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [lon - dLon, lat - dLat],
              [lon + dLon, lat - dLat],
              [lon + dLon, lat + dLat],
              [lon - dLon, lat + dLat],
              [lon - dLon, lat - dLat],
            ],
          ],
        },
        properties,
      }
    }),
  }
}

/** The level blended between the two whole hours around `hour`, so blocks grow and shrink smoothly. */
function levelAt(hour: number): ExpressionSpecification {
  const clamped = clampHour(hour)
  const before = Math.floor(clamped)
  const after = Math.min(before + 1, SLIDER_HOURS)
  const fraction = clamped - before
  if (fraction === 0) return ['get', `h${before}`]
  return ['+', ['*', 1 - fraction, ['get', `h${before}`]], ['*', fraction, ['get', `h${after}`]]]
}

/**
 * `level × 6000 + 2000` metres; a block fading out to Low sinks to the ground. `wave` (0 to 1) raises
 * the blocks in corridor order: each one grows over the second half of its share of the wave.
 */
export function blockHeight(hour: number, wave = 1): ExpressionSpecification {
  const level = levelAt(hour)
  const height: ExpressionSpecification = ['+', ['*', level, METRES_PER_LEVEL], ['*', BASE_METRES, ['min', level, 1]]]
  if (wave >= 1) return height
  return ['*', ['max', 0, ['min', 1, ['-', 2 * wave, ['get', 'order']]]], height]
}

/** The risk colour of the level nearest the playhead. */
export function blockColor(hour: number): ExpressionSpecification {
  const level = ['at', ['get', `h${Math.round(clampHour(hour))}`], ['literal', COLOR_BY_LEVEL]]
  const [, , ...arms] = riskColorExpression
  return ['match', level, ...arms] as unknown as ExpressionSpecification
}

/** Low blocks are not drawn. Only changes when the playhead crosses a whole hour. */
export function blockFilter(hour: number): FilterSpecification {
  const before = Math.floor(clampHour(hour))
  const after = Math.min(before + 1, SLIDER_HOURS)
  return ['any', ['>', ['get', `h${before}`], 0], ['>', ['get', `h${after}`], 0]]
}
