import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, fetchTripPlan, tripPlanUrl, type TripRequest } from './client'

const TRIP: TripRequest = {
  origin: { label: 'Denver, Colorado', lat: 39.7392, lon: -104.9903 },
  destination: { label: 'Salt Lake City, Utah', lat: 40.7608, lon: -111.891 },
  departure: '2026-12-19T06:00',
  loadLb: 42000,
  intervalMiles: 25,
}

afterEach(() => vi.unstubAllGlobals())

describe('tripPlanUrl', () => {
  it('sends the query the API expects', () => {
    const params = new URL(tripPlanUrl(TRIP), 'http://x').searchParams
    expect(Object.fromEntries(params)).toEqual({
      origin: '39.7392,-104.9903',
      destination: '40.7608,-111.891',
      departure: '2026-12-19T06:00',
      load_lb: '42000',
      interval_miles: '25',
    })
  })
})

describe('fetchTripPlan errors', () => {
  const answer = (status: number, body: unknown) =>
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))

  it('keeps the API’s code, message and fields', async () => {
    answer(400, { error: { code: 'invalid_input', message: 'Check.', fields: { load_lb: 'Too heavy.' } } })
    await expect(fetchTripPlan(TRIP)).rejects.toMatchObject({
      code: 'invalid_input',
      message: 'Check.',
      fields: { load_lb: 'Too heavy.' },
    })
  })

  it('explains a failure that isn’t the API’s own JSON', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>Bad gateway</html>', { status: 502 })))
    await expect(fetchTripPlan(TRIP)).rejects.toMatchObject({ code: 'server_error' })
  })

  it('says when the server can’t be reached', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
    const error = await fetchTripPlan(TRIP).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ code: 'offline' })
  })
})
