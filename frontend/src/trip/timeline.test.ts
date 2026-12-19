import { describe, expect, it } from 'vitest'
import { checkpoint, DEPARTURE, EAST_ROUTE } from './fixtures'
import {
  corridorRisk,
  inNoTravel,
  isNight,
  levelAt,
  nightBands,
  rulerTicks,
  stripSegments,
  tripHours,
} from './timeline'
import type { PlaceForecast, PlannedRoute, TripPlan } from './types'

const place = (risk: Record<number, number>): PlaceForecast => ({
  position: [0, 0],
  wind_mph: [],
  rain_in_per_hr: [],
  snow_in_per_hr: [],
  risk: Array.from({ length: 49 }, (_, hour) => (risk[hour] ?? 0) as PlaceForecast['risk'][number]),
})

describe('corridorRisk', () => {
  it('takes the worst level anywhere in the corridor for each of the 49 hours', () => {
    const risk = corridorRisk([place({ 2: 1, 5: 4 }), place({ 2: 3 })])
    expect(risk).toHaveLength(49)
    expect([risk[0], risk[2], risk[5]]).toEqual([0, 3, 4])
  })
})

describe('tripHours', () => {
  it('rounds the longest route up to a whole hour', () => {
    const plan = { departure: DEPARTURE, routes: [EAST_ROUTE] } as TripPlan
    expect(tripHours(plan)).toBe(3)
  })
})

const STORMY: PlannedRoute = {
  ...EAST_ROUTE,
  checkpoints: [
    checkpoint(0, '2026-12-19T06:00:00-07:00'),
    checkpoint(50, '2026-12-19T07:00:00-07:00', 'no_travel'),
    checkpoint(100, '2026-12-19T10:00:00-06:00'),
  ],
}

describe('stripSegments', () => {
  it('splits halfway between checkpoint arrivals and ends at arrival', () => {
    expect(stripSegments(STORMY, DEPARTURE)).toEqual([
      { from: 0, to: 0.5, level: 'low' },
      { from: 0.5, to: 2, level: 'no_travel' },
      { from: 2, to: 3, level: 'low' },
    ])
  })

  it('merges neighbours at the same level', () => {
    expect(stripSegments(EAST_ROUTE, DEPARTURE)).toEqual([{ from: 0, to: 3, level: 'low' }])
  })

  it('reads the level at an hour, and nothing after arrival', () => {
    const segments = stripSegments(STORMY, DEPARTURE)
    expect(levelAt(segments, 1)).toBe('no_travel')
    expect(levelAt(segments, 3.5)).toBeNull()
    expect(inNoTravel([segments], 1)).toBe(true)
    expect(inNoTravel([segments], 2.5)).toBe(false)
  })
})

describe('nightBands', () => {
  // Denver in December: sunrise about 7:15 AM, sunset about 4:40 PM, Mountain time.
  const bands = nightBands('2026-12-19T06:00:00-07:00', [-104.98, 39.74])

  it('starts in the dark before a 6 AM departure and finds each night after', () => {
    expect(bands[0].from).toBe(0)
    expect(bands[0].to).toBeGreaterThan(1)
    expect(bands[0].to).toBeLessThan(1.5)
    expect(bands[1].from).toBeGreaterThan(10.4)
    expect(bands[1].from).toBeLessThan(11)
    expect(bands[1].to - bands[1].from).toBeGreaterThan(14)
    expect(bands[bands.length - 1].to).toBe(48)
  })

  it('says whether an hour is at night', () => {
    expect(isNight(bands, 0.5)).toBe(true)
    expect(isNight(bands, 5)).toBe(false)
    expect(isNight(bands, 15)).toBe(true)
  })
})

describe('rulerTicks', () => {
  it('labels every 6 hours and names the day when it changes', () => {
    const ticks = rulerTicks('2026-12-19T06:00:00-07:00')
    expect(ticks.slice(0, 5).map((t) => t.label)).toEqual(['Sat 6 AM', '12 PM', '6 PM', 'Sun 12 AM', '6 AM'])
    expect(ticks[ticks.length - 1]).toEqual({ hour: 48, label: '6 AM', narrowLabel: 'Mon 6 AM' })
  })

  it('labels every 12 hours on a narrow ruler, naming each day once', () => {
    const ticks = rulerTicks('2026-12-19T06:00:00-07:00')
    expect(ticks.map((t) => t.narrowLabel)).toEqual([
      'Sat 6 AM', null, '6 PM', null, 'Sun 6 AM', null, '6 PM', null, 'Mon 6 AM',
    ])
  })
})
