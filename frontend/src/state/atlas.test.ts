import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAtlas } from './atlas'

afterEach(() => {
  vi.useRealTimers()
  useAtlas.getState().reset()
})

describe('useAtlas', () => {
  it('moves the hour at once but the readout at most every 100 ms, ending on the last hour', () => {
    vi.useFakeTimers()
    const { setHour } = useAtlas.getState()
    vi.advanceTimersByTime(200)
    setHour(1)
    setHour(2)
    setHour(3)
    expect(useAtlas.getState().hour).toBe(3)
    expect(useAtlas.getState().shownHour).toBe(1)
    vi.advanceTimersByTime(100)
    expect(useAtlas.getState().shownHour).toBe(3)
  })

  it('keeps the hour within the forecast', () => {
    useAtlas.getState().setHour(60)
    expect(useAtlas.getState().hour).toBe(48)
  })
})
