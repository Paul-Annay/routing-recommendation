import { describe, expect, it } from 'vitest'
import { shortPlace } from './places'

describe('shortPlace', () => {
  it('keeps the first part and abbreviates the state', () => {
    expect(shortPlace('Denver, Colorado')).toBe('Denver, CO')
    expect(shortPlace('1600 Pennsylvania Avenue, Washington, District of Columbia')).toBe('1600 Pennsylvania Avenue, DC')
  })

  it('leaves labels without a known state alone', () => {
    expect(shortPlace('Denver')).toBe('Denver')
    expect(shortPlace('Toronto, Ontario')).toBe('Toronto, Ontario')
  })
})
