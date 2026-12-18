import { describe, expect, it } from 'vitest'
import { DEPARTURE, EAST_ROUTE } from './fixtures'
import { bearing, lastIndexAtMost, milesBetween } from './geometry'
import { buildTrack, truckAt } from './track'

const track = buildTrack(EAST_ROUTE, DEPARTURE)

describe('truckAt', () => {
  it('starts at the origin', () => {
    expect(truckAt(track, 0)).toMatchObject({ position: [0, 0], mile: 0, arrived: false })
  })

  it('moves at each stretch’s own speed', () => {
    expect(truckAt(track, 0.5).mile).toBe(25) // 50 mph on the highway
    expect(truckAt(track, 2).mile).toBe(75) // 25 mph on the slow roads
  })

  it('places the truck along the drawn line in proportion to its route mile', () => {
    const [lon, lat] = truckAt(track, 1).position // mile 50 of 100: halfway along the line
    expect(lon).toBeCloseTo(0.75, 6)
    expect(lat).toBe(0)
  })

  it('reads arrival times written in another time zone', () => {
    // 10 AM Central is 9 AM Mountain, three hours after departure.
    expect(track.checkpointHours).toEqual([0, 1, 3])
  })

  it('waits at the destination once it arrives', () => {
    expect(truckAt(track, 3)).toMatchObject({ mile: 100, arrived: true })
    expect(truckAt(track, 48)).toMatchObject({ position: [1.5, 0], mile: 100, arrived: true })
  })

  it('points east while driving east', () => {
    expect(truckAt(track, 1.5).heading).toBeCloseTo(90, 6)
  })

  it('names the checkpoint whose stretch the truck is on', () => {
    expect([0.4, 0.6, 1.9, 2.1].map((hour) => truckAt(track, hour).checkpointIndex)).toEqual([
      0, 1, 1, 2,
    ])
  })
})

describe('geometry', () => {
  it('measures a degree of longitude at the equator as about 69 miles', () => {
    expect(milesBetween([0, 0], [1, 0])).toBeCloseTo(69.09, 1)
  })

  it('gives compass headings', () => {
    expect(bearing([0, 0], [0, 1])).toBeCloseTo(0, 6)
    expect(bearing([0, 0], [-1, 0])).toBeCloseTo(270, 6)
  })

  it('finds the last value at or below a target', () => {
    const values = [0, 1, 3, 3, 7]
    expect([-1, 0, 2, 3, 6, 9].map((t) => lastIndexAtMost(values, t))).toEqual([0, 0, 1, 3, 3, 4])
  })
})
