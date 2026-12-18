import { describe, expect, it } from 'vitest'
import { DEPARTURE, EAST_ROUTE, checkpoint } from '../trip/fixtures'
import { buildTrack } from '../trip/track'
import type { TripPlan } from '../trip/types'
import { checkpointPoints, endPoints, planBounds, routeLines, truckPoints } from './features'

const NORTH = {
  ...EAST_ROUTE,
  id: 'route-2',
  path: [
    [0, 0],
    [0, 2],
  ] as [number, number][],
  checkpoints: [checkpoint(0, DEPARTURE), checkpoint(100, '2026-12-19T08:00:00-07:00', 'severe')],
}
const plan = { departure: DEPARTURE, routes: [EAST_ROUTE, NORTH] } as TripPlan

describe('map features', () => {
  it('numbers routes in the order the API sent them', () => {
    expect(routeLines(plan).features.map((f) => f.properties)).toEqual([
      { routeId: 'route-1', number: 1 },
      { routeId: 'route-2', number: 2 },
    ])
  })

  it('gives each checkpoint a numeric level to sort by and a risk name to colour by', () => {
    const properties = checkpointPoints(plan).features.map((f) => f.properties)
    expect(properties.map((p) => p.level)).toEqual([0, 0, 0, 0, 3])
    expect(properties[4].risk).toBe('severe')
  })

  it('gives every checkpoint its own feature id', () => {
    const ids = checkpointPoints(plan).features.map((f) => f.properties.fid)
    expect(ids).toEqual([10_000, 10_001, 10_002, 20_000, 20_001])
  })

  it('marks where the trip starts and ends', () => {
    expect(endPoints(plan).features.map((f) => [f.properties.end, f.geometry.coordinates])).toEqual([
      ['origin', [0, 0]],
      ['destination', [1.5, 0]],
    ])
  })

  it('moves the trucks with the slider and marks arrivals', () => {
    const tracks = plan.routes.map((route) => buildTrack(route, DEPARTURE))
    const [east, north] = truckPoints(tracks, 2).features
    expect(east.properties).toMatchObject({ number: 1, arrived: false })
    expect(north.properties).toMatchObject({ number: 2, arrived: true })
    expect(north.geometry.coordinates).toEqual([0, 2])
  })

  it('frames every route', () => {
    expect(planBounds(plan)).toEqual([
      [0, 0],
      [1.5, 2],
    ])
  })
})
