import { describe, expect, it } from 'vitest'
import { checkTrip } from './checkTrip'

const DENVER = { label: 'Denver, Colorado', lat: 39.7, lon: -105 }
const SLC = { label: 'Salt Lake City, Utah', lat: 40.8, lon: -111.9 }

describe('checkTrip', () => {
  it('accepts a complete trip', () => {
    expect(checkTrip(DENVER, SLC, '2026-12-19T06:00', '42000')).toEqual({})
  })

  it.each(['0', '48000'])('accepts the load limit %s', (load) => {
    expect(checkTrip(DENVER, SLC, '2026-12-19T06:00', load)).toEqual({})
  })

  it.each([
    ['48001', 'Load must be 0 to 48,000 lb.'],
    ['-1', 'Load must be 0 to 48,000 lb.'],
    ['4.5', 'Enter the load as a whole number of pounds.'],
    ['', 'Enter the load as a whole number of pounds.'],
  ])('rejects the load %s', (load, message) => {
    expect(checkTrip(DENVER, SLC, '2026-12-19T06:00', load).load_lb).toBe(message)
  })

  it('needs two different places and a time', () => {
    expect(Object.keys(checkTrip(null, null, '', '1000'))).toEqual(['origin', 'destination', 'departure'])
    expect(checkTrip(DENVER, DENVER, '2026-12-19T06:00', '1').destination).toMatch(/different/)
  })
})
