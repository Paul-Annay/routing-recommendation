import { describe, expect, it } from 'vitest'
import { checkpoint, DEPARTURE } from './fixtures'
import { causeLine, readingLine } from './readings'
import type { Checkpoint } from './types'

const at = (overrides: Partial<Checkpoint>): Checkpoint => ({ ...checkpoint(0, DEPARTURE), ...overrides })

describe('readingLine', () => {
  it('always gives wind and gusts, and rain or snow only when falling', () => {
    expect(readingLine(at({ wind_mph: 18.4, gust_mph: 27.2 }))).toBe('Wind 18 mph, gusts 27')
    expect(readingLine(at({ snow_in_per_hr: 0.6, rain_in_per_hr: 0.1 }))).toBe(
      'Wind 5 mph, gusts 9 · rain 0.10 in/hr · snow 0.60 in/hr',
    )
  })
})

describe('causeLine', () => {
  it('says a Low checkpoint is below every threshold', () => {
    expect(causeLine(at({}), 42_000)).toBe('Below every threshold.')
  })

  it('names the load when it raised the wind level', () => {
    const windy = at({ wind_mph: 48, risk: { level: 'no_travel', causes: ['wind'], raised_by_load: true } })
    expect(causeLine(windy, 42_000)).toBe('Wind 48 mph with 42,000 lb → No Travel · raised by load')
  })

  it('joins every hazard that set the level', () => {
    const storm = at({ rain_in_per_hr: 0.3, snow_in_per_hr: 1.2, risk: { level: 'high', causes: ['rain', 'snow'], raised_by_load: false } })
    expect(causeLine(storm, 42_000)).toBe('Rain 0.30 in/hr and Snow 1.20 in/hr → High')
  })
})
