import { describe, expect, it } from 'vitest'
import { expression } from '@maplibre/maplibre-gl-style-spec'
import { risk } from '../../design/tokens/tokens'
import type { PlaceForecast } from '../trip/types'
import { blockCells, blockColor, blockFilter, blockHeight } from './blocks'

const levels = Array.from({ length: 49 }, (_, hour) => (hour === 3 ? 4 : hour === 2 ? 2 : 0))
const place: PlaceForecast = {
  position: [-105, 40],
  wind_mph: [],
  rain_in_per_hr: [],
  snow_in_per_hr: [],
  risk: levels as PlaceForecast['risk'],
}
const [cell] = blockCells([place], 10).features

function evaluate(spec: unknown) {
  const parsed = expression.createExpression(spec, 'layers[0].paint.fill-extrusion-height')
  if (parsed.result !== 'success') throw new Error(JSON.stringify(parsed.value))
  return parsed.value.evaluate({ zoom: 6 }, { type: 'Polygon', properties: cell.properties } as never)
}

describe('blockCells', () => {
  it('draws a closed square around the place, 70% of the checkpoint interval wide', () => {
    const ring = cell.geometry.coordinates[0]
    expect(ring).toHaveLength(5)
    expect(ring[0]).toEqual(ring[4])
    expect((ring[2][1] - ring[0][1]) * 111.32).toBeCloseTo(10 * 1.609 * 0.7)
    expect(cell.properties).toMatchObject({ h0: 0, h2: 2, h3: 4 })
  })
})

describe('block expressions', () => {
  it('raises 6000 m per level on a 2000 m base, blending between hours', () => {
    expect(evaluate(blockHeight(3))).toBe(26_000)
    expect(evaluate(blockHeight(2.5))).toBe(20_000)
    expect(evaluate(blockHeight(0))).toBe(0)
    // Halfway through the wave the first block is fully up.
    expect(evaluate(blockHeight(3, 0.5))).toBe(26_000)
    expect(evaluate(blockHeight(3, 0))).toBe(0)
  })

  it('colours by the nearest hour’s level', () => {
    expect(evaluate(blockColor(2.6))).toBe(risk.no_travel.fill)
    expect(evaluate(blockColor(2.4))).toBe(risk.high.fill)
  })

  it('hides blocks that are Low on both sides of the playhead', () => {
    expect(evaluate(blockFilter(1.5))).toBe(true)
    expect(evaluate(blockFilter(4.2))).toBe(false)
  })
})
