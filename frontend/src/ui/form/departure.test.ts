import { describe, expect, it } from 'vitest'
import { departureDays, formatDeparture, withDate, withTime } from './departure'

describe('departureDays', () => {
  it('offers today onwards and disables days that start more than 48 hours away', () => {
    const days = departureDays(new Date(2026, 11, 18, 10, 0))
    expect(days.map((d) => d.label)).toEqual(['Fri 18', 'Sat 19', 'Sun 20', 'Mon 21', 'Tue 22'])
    expect(days.map((d) => d.disabled)).toEqual([false, false, false, true, true])
    expect(days[1].date).toBe('2026-12-19')
  })
})

describe('formatDeparture', () => {
  it('reads the typed local time', () => {
    expect(formatDeparture('2026-12-19T06:00')).toBe('Sat 6:00 AM')
    expect(formatDeparture('2026-12-19T18:45')).toBe('Sat 6:45 PM')
  })

  it('asks for a time when there is none', () => {
    expect(formatDeparture('')).toBe('Choose a time')
  })
})

describe('withDate and withTime', () => {
  it('change one half and keep the other', () => {
    expect(withDate('2026-12-19T06:00', '2026-12-20')).toBe('2026-12-20T06:00')
    expect(withTime('2026-12-19T06:00', '14:30')).toBe('2026-12-19T14:30')
  })
})
