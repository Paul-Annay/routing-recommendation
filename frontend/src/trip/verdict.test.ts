import { describe, expect, it } from 'vitest'
import { checkpoint, DEPARTURE, EAST_ROUTE } from './fixtures'
import type { Criterion, PlannedRoute, TripPlan } from './types'
import {
  driveDelta,
  headline,
  hoursAndMinutes,
  isCleared,
  ladderRows,
  reasonLine,
  roadCodes,
  routeLabels,
  shortName,
} from './verdict'

const NB = '\u2011'
const levels = (overrides: Partial<PlannedRoute['miles_by_level']>) => ({
  low: 0, moderate: 0, high: 0, severe: 0, no_travel: 0, ...overrides,
})

const windy = { ...checkpoint(100, DEPARTURE, 'no_travel'), risk: { level: 'no_travel' as const, causes: ['wind' as const], raised_by_load: true } }

const I70: PlannedRoute = { ...EAST_ROUTE, id: 'r3', name: 'I-70, CO-9, US-40', drive_minutes: 513, average_risk: 0, miles_by_level: levels({ low: 491 }) }
const US6: PlannedRoute = { ...EAST_ROUTE, id: 'r2', name: 'US-6, I-70, US-191', drive_minutes: 526, average_risk: 0.07, miles_by_level: levels({ low: 502, moderate: 25 }) }
const I25: PlannedRoute = {
  ...EAST_ROUTE,
  id: 'r1',
  name: 'I-25, I-80, US-89',
  drive_minutes: 509,
  average_risk: 0.56,
  miles_by_level: levels({ low: 386, moderate: 50, severe: 50, no_travel: 25 }),
  checkpoints: [checkpoint(0, DEPARTURE), windy],
}

function plan(routes: PlannedRoute[], lostOn: Record<string, Criterion | null>, recommended: string | null = routes[0].id): TripPlan {
  return {
    departure: DEPARTURE,
    load_lb: 42_000,
    interval_miles: 25,
    recommendation: { route_id: recommended, ranking: routes.map((r) => r.id), lost_on: lostOn },
    routes: [...routes].reverse(),
    forecast: [],
    notices: [],
  }
}

const STORM = plan([I70, US6, I25], { r2: 'average_risk', r1: 'no_travel_miles' })

describe('roadCodes', () => {
  it('reads Interstate, US and state numbers, and keeps other names as text', () => {
    expect(roadCodes('I-70, US-40, CO-9, Main Street').map((r) => [r.kind, r.number])).toEqual([
      ['interstate', '70'],
      ['us', '40'],
      ['state', '9'],
      [null, ''],
    ])
  })
})

describe('routeLabels', () => {
  it('uses each route’s first road', () => {
    expect(routeLabels(STORM)).toEqual({ r1: 'I-25', r2: 'US-6', r3: 'I-70' })
  })

  it('picks a road no other route uses when two start on the same one', () => {
    const twin = { ...US6, id: 'r9', name: 'I-70, US-6' }
    const labels = routeLabels(plan([I70, twin], { r9: 'drive_minutes' }))
    expect(new Set(Object.values(labels)).size).toBe(2)
    expect(labels.r3).toBe('CO-9')
  })
})

describe('headline', () => {
  it('names the winner’s roads with hyphens that never break', () => {
    expect(headline(STORM)).toBe(`Take I${NB}70, CO${NB}9 and US${NB}40`)
  })

  it('warns when every route crosses No Travel weather', () => {
    expect(headline(plan([I25], {}, null))).toBe('Every route crosses No Travel weather')
  })
})

describe('reasonLine', () => {
  it('explains a No Travel loss with the time it would have saved and its cause', () => {
    const storm = plan([I70, I25], { r1: 'no_travel_miles' })
    expect(reasonLine(storm)).toBe(`Clear all the way. I${NB}25 / I${NB}80 is 4 min faster but crosses 25 mi of No Travel wind.`)
  })

  it('compares average risk when the miles tie', () => {
    expect(reasonLine(STORM)).toBe('Clear all the way. Same Severe and High miles; lower average risk (0.00 vs 0.07).')
  })

  it('credits drive time when the weather is equal', () => {
    const slower = { ...I70, id: 'r2', name: 'US-6', drive_minutes: 526 }
    expect(reasonLine(plan([I70, slower], { r2: 'drive_minutes' }))).toBe(
      'Clear all the way. Weather is equal on both. This one is 13 min faster.',
    )
  })

  it('names the least exposed route when none is safe', () => {
    expect(reasonLine(plan([I25], {}, null))).toMatch(/^Least exposure: I‑25 \/ I‑80, 25 mi No Travel\./)
  })
})

describe('ladderRows', () => {
  const rows = ladderRows(STORM)

  it('lists the rules in ranking order with each route’s value, best first', () => {
    expect(rows.map((r) => r.label)).toEqual(['No Travel mi', 'Severe mi', 'High mi', 'Average risk', 'Drive time'])
    expect(rows[0].values).toEqual(['0', '0', '25'])
    expect(rows[3].values).toEqual(['0.00', '0.07', '0.56'])
    expect(rows[4].values).toEqual(['8:33', '8:46', '8:29'])
  })

  it('marks the rule that decided each losing route', () => {
    expect(rows[0].decided).toEqual([{ routeId: 'r1', note: `Decided I${NB}25 (25 mi No Travel)` }])
    expect(rows[3].decided).toEqual([{ routeId: 'r2', note: `Decided US${NB}6 (0.07 vs 0.00)` }])
    expect(rows[1].decided).toEqual([])
  })
})

describe('small formats', () => {
  it('shows drive time differences against the best route', () => {
    expect(driveDelta(US6, I70)).toBe('+13 min')
    expect(driveDelta(I25, I70)).toBe('\u22124 min')
    expect(driveDelta(I70, I70)).toBe('')
  })

  it('writes durations as hours:minutes and short names as two roads', () => {
    expect(hoursAndMinutes(513)).toBe('8:33')
    expect(shortName(I25)).toBe(`I${NB}25 / I${NB}80`)
  })

  it('only clears a winner with no Severe or No Travel miles', () => {
    expect(isCleared(STORM)).toBe(true)
    expect(isCleared(plan([I25], {}, null))).toBe(false)
  })
})
