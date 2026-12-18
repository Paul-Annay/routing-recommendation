import { describe, expect, it } from 'vitest'
import { color } from '../../design/tokens/tokens'
import { RISK_COLOR } from '../trip/explain'
import { checkpoint, DEPARTURE, EAST_ROUTE } from '../trip/fixtures'
import type { PlannedRoute } from '../trip/types'
import { casingGradient, riskGradient, riskStops } from './routeStyle'

/** 100 miles due east along the equator, where flat-map and ground distance agree. */
const route = (levels: Parameters<typeof checkpoint>[2][]): PlannedRoute => ({
  ...EAST_ROUTE,
  checkpoints: levels.map((level, i) => checkpoint(i * 25, DEPARTURE, level)),
})

describe('riskStops', () => {
  it('starts each checkpoint halfway back to the previous one', () => {
    const stops = riskStops(route(['low', 'low', 'severe', 'low', 'low']))
    expect(stops.map((s) => s.level)).toEqual(['low', 'severe', 'low'])
    expect(stops[1].start).toBeCloseTo(0.375, 2)
    expect(stops[2].start).toBeCloseTo(0.625, 2)
  })

  it('is one stop when the whole route is one level', () => {
    expect(riskStops(route(['low', 'low', 'low']))).toEqual([{ start: 0, level: 'low' }])
  })
})

describe('riskGradient', () => {
  const stops = riskStops(route(['low', 'low', 'severe', 'low', 'low']))

  it('steps through the risk colours along the line', () => {
    const gradient = riskGradient(stops) as unknown[]
    expect(gradient.slice(0, 3)).toEqual(['step', ['line-progress'], RISK_COLOR.low])
    expect(gradient.filter((part) => typeof part === 'string').slice(1)).toEqual([RISK_COLOR.low, RISK_COLOR.severe, RISK_COLOR.low])
  })

  it('stays a valid step when the whole route is one colour', () => {
    expect(riskGradient([{ start: 0, level: 'low' }])).toEqual(['step', ['line-progress'], RISK_COLOR.low, 1, RISK_COLOR.low])
  })

  it('hides the line past the reveal point while it draws in', () => {
    const gradient = riskGradient(stops, 0.5) as unknown[]
    expect(gradient).toContain(RISK_COLOR.severe)
    expect(gradient.slice(-2)).toEqual([0.5, 'rgba(0, 0, 0, 0)'])
    expect(riskGradient(stops, 0.2)).not.toContain(RISK_COLOR.severe)
  })
})

describe('casingGradient', () => {
  it('is ink when drawn and clear ahead of the reveal point', () => {
    expect(casingGradient()).toEqual(['step', ['line-progress'], color.ink, 1, color.ink])
    expect(casingGradient(0.3)).toEqual(['step', ['line-progress'], color.ink, 0.3, 'rgba(0, 0, 0, 0)'])
  })
})
