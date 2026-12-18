import { describe, expect, it } from 'vitest'
import { isUsDaylightTime, localClock, zoneName } from './zones'

const PHOENIX: [number, number] = [-112.07, 33.45]
const LOS_ANGELES: [number, number] = [-118.24, 34.05]

describe('zoneName', () => {
  it.each([
    ['2026-12-19T06:00:00-05:00', 'EST'],
    ['2026-12-19T06:00:00-06:00', 'CST'],
    ['2026-12-19T06:00:00-07:00', 'MST'],
    ['2026-12-19T06:00:00-08:00', 'PST'],
    ['2026-07-04T06:00:00-04:00', 'EDT'],
    ['2026-07-04T06:00:00-05:00', 'CDT'],
    ['2026-07-04T06:00:00-06:00', 'MDT'],
  ])('names %s as %s', (time, name) => {
    expect(zoneName(time)).toBe(name)
  })

  it('tells Arizona in summer apart from Pacific daylight time', () => {
    expect(zoneName('2026-07-04T06:00:00-07:00', PHOENIX)).toBe('MST')
    expect(zoneName('2026-07-04T06:00:00-07:00', LOS_ANGELES)).toBe('PDT')
  })

  it('falls back to the UTC offset outside the mainland zones', () => {
    expect(zoneName('2026-12-19T06:00:00-10:00')).toBe('UTC−10')
    expect(zoneName('2026-12-19T06:00:00+05:30')).toBe('UTC+5:30')
  })
})

describe('isUsDaylightTime', () => {
  it('starts on the second Sunday in March and ends on the first Sunday in November', () => {
    expect(isUsDaylightTime('2026-03-07')).toBe(false)
    expect(isUsDaylightTime('2026-03-08')).toBe(true)
    expect(isUsDaylightTime('2026-10-31')).toBe(true)
    expect(isUsDaylightTime('2026-11-01')).toBe(false)
  })
})

describe('localClock', () => {
  it('reads the clock where the time happens, with its zone', () => {
    expect(localClock('2026-12-19T14:32:00-07:00')).toBe('Sat 2:32 PM MST')
  })
})
