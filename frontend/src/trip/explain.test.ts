import { describe, expect, it } from 'vitest'
import { formatDuration } from './explain'

describe('formatDuration', () => {
  it.each([
    [45, '45 min'],
    [60, '1 h'],
    [505, '8 h 25 min'],
  ])('%i minutes is %s', (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text)
  })
})
