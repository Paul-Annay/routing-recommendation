import { describe, expect, it } from 'vitest'
import { clampHour, clockAt, hoursBetween, utcOffsetMinutes } from './time'

const DENVER_6AM = '2026-12-19T06:00:00-07:00'

describe('hoursBetween', () => {
  it('ignores which time zone each moment is written in', () => {
    // 9 AM Central is 8 AM Mountain: two hours after departure.
    expect(hoursBetween(DENVER_6AM, '2026-12-19T09:00:00-06:00')).toBe(2)
  })

  it('counts minutes as fractions of an hour', () => {
    expect(hoursBetween(DENVER_6AM, '2026-12-19T06:45:00-07:00')).toBe(0.75)
  })
})

describe('clockAt', () => {
  it('shows origin time at departure', () => {
    expect(clockAt(DENVER_6AM, 0)).toBe('Sat 6:00 AM')
  })

  it('rolls over midnight into the next day', () => {
    expect(clockAt(DENVER_6AM, 19.5)).toBe('Sun 1:30 AM')
  })

  it('reads a UTC departure as UTC', () => {
    expect(clockAt('2026-12-19T06:00:00Z', 1)).toBe('Sat 7:00 AM')
  })
})

describe('utcOffsetMinutes', () => {
  it.each([
    ['2026-12-19T06:00:00-07:00', -420],
    ['2026-12-19T06:00:00+05:30', 330],
    ['2026-12-19T06:00:00Z', 0],
  ])('%s is %i minutes', (time, minutes) => {
    expect(utcOffsetMinutes(time)).toBe(minutes)
  })
})

describe('slider limits', () => {
  it('keeps hours between departure and the last forecast hour', () => {
    expect([clampHour(-1), clampHour(12.5), clampHour(60)]).toEqual([0, 12.5, 48])
  })
})
