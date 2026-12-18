import { describe, expect, it } from 'vitest'
import { heatmapWeight, heatPoints } from './heatmap'
import type { PlaceForecast, RiskLevel } from './types'

const HOURS = 49
const place: PlaceForecast = {
  position: [-105, 41],
  wind_mph: Array.from({ length: HOURS }, (_, hour) => (hour === 1 ? 66 : 11)),
  rain_in_per_hr: Array(HOURS).fill(0.25),
  snow_in_per_hr: Array(HOURS).fill(0),
  risk: Array.from({ length: HOURS }, (_, hour): RiskLevel => (hour === 1 ? 4 : 1)),
}

describe('heatPoints', () => {
  it('has a strength for every slider hour', () => {
    const [point] = heatPoints([place], 'risk').features
    expect(Object.keys(point.properties)).toHaveLength(HOURS)
    expect(point.geometry.coordinates).toEqual([-105, 41])
  })

  it('uses the API’s risk level for overall risk', () => {
    const { h0, h1 } = heatPoints([place], 'risk').features[0].properties
    expect([h0, h1]).toEqual([0.25, 1])
  })

  it('scales single readings to their No Travel limit and caps them at full strength', () => {
    expect(heatPoints([place], 'wind').features[0].properties).toMatchObject({ h0: 0.2, h1: 1 })
    expect(heatPoints([place], 'rain').features[0].properties.h0).toBe(0.25)
    expect(heatPoints([place], 'snow').features[0].properties.h0).toBe(0)
  })
})

describe('heatmapWeight', () => {
  it('reads one hour directly on whole hours', () => {
    expect(heatmapWeight(5)).toEqual(['get', 'h5'])
  })

  it('blends the hours on either side in between', () => {
    expect(heatmapWeight(5.25)).toEqual([
      '+',
      ['*', 0.75, ['get', 'h5']],
      ['*', 0.25, ['get', 'h6']],
    ])
  })

  it('stays inside the forecast at both ends', () => {
    expect(heatmapWeight(-3)).toEqual(['get', 'h0'])
    expect(heatmapWeight(99)).toEqual(['get', 'h48'])
  })
})
