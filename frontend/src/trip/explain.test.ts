import { describe, expect, it } from 'vitest'
import { EAST_ROUTE } from './fixtures'
import { formatDuration, whyChosen, whyNotChosen } from './explain'
import type { PlannedRoute, TripPlan } from './types'

const route = (id: string, changes: Partial<PlannedRoute> = {}): PlannedRoute => ({
  ...EAST_ROUTE,
  id,
  ...changes,
  miles_by_level: { ...EAST_ROUTE.miles_by_level, ...changes.miles_by_level },
})

function plan(lostOn: TripPlan['recommendation']['lost_on'], routes: PlannedRoute[]): TripPlan {
  return {
    departure: '2026-12-19T06:00:00-07:00',
    load_lb: 42000,
    interval_miles: 25,
    recommendation: { route_id: 'a', ranking: routes.map((r) => r.id), lost_on: lostOn },
    routes,
    forecast: [],
    notices: [],
  }
}

describe('whyNotChosen', () => {
  const best = route('a', { drive_minutes: 500, average_risk: 0.1 })

  it('compares the miles of the level that decided it', () => {
    const windy = route('b', { miles_by_level: { no_travel: 25, low: 75 } as never })
    expect(whyNotChosen(plan({ b: 'no_travel_miles' }, [best, windy]), windy)).toBe(
      '25 mi of No Travel weather, against 0 mi',
    )
  })

  it('gives the extra drive time', () => {
    const slow = route('b', { drive_minutes: 575 })
    expect(whyNotChosen(plan({ b: 'drive_minutes' }, [best, slow]), slow)).toBe('1 h 15 min slower')
  })

  it('compares average risk', () => {
    const rough = route('b', { average_risk: 0.456 })
    expect(whyNotChosen(plan({ b: 'average_risk' }, [best, rough]), rough)).toBe(
      'Rougher weather overall (risk 0.46 against 0.10)',
    )
  })

  it('admits a tie', () => {
    const twin = route('b')
    expect(whyNotChosen(plan({ b: null }, [best, twin]), twin)).toBe('Tied with the top route')
  })
})

describe('whyChosen', () => {
  it('says fastest when only drive time separated the routes', () => {
    expect(whyChosen(plan({ b: 'drive_minutes' }, [route('a'), route('b')]))).toBe(
      'Fastest, with low risk all the way.',
    )
  })

  it('says safest when weather decided it', () => {
    expect(whyChosen(plan({ b: 'severe_miles' }, [route('a'), route('b')]))).toBe(
      'Safest weather of the routes found.',
    )
  })

  it('handles a single route', () => {
    expect(whyChosen(plan({}, [route('a')]))).toBe('The only truck route found.')
  })
})

describe('formatDuration', () => {
  it.each([
    [45, '45 min'],
    [60, '1 h'],
    [505, '8 h 25 min'],
  ])('%i minutes is %s', (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text)
  })
})
