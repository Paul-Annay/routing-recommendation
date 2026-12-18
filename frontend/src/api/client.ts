import type { TripError, TripPlan } from '../trip/types'

export interface Place {
  label: string
  lat: number
  lon: number
}

export interface TripRequest {
  origin: Place
  destination: Place
  /** Local time at the origin, as a datetime-local input gives it: "2026-12-19T06:00". */
  departure: string
  loadLb: number
  intervalMiles: 10 | 25 | 50
}

/** An error the API explained. `fields` names the inputs to fix. */
export class ApiError extends Error {
  readonly code: string
  readonly fields: Record<string, string>

  constructor(code: string, message: string, fields: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.fields = fields
  }
}

export function tripPlanUrl(trip: TripRequest): string {
  const params = new URLSearchParams({
    origin: `${trip.origin.lat},${trip.origin.lon}`,
    destination: `${trip.destination.lat},${trip.destination.lon}`,
    departure: trip.departure,
    load_lb: String(trip.loadLb),
    interval_miles: String(trip.intervalMiles),
  })
  return `/api/trip-plan?${params}`
}

export function fetchTripPlan(trip: TripRequest, signal?: AbortSignal): Promise<TripPlan> {
  return getJson<TripPlan>(tripPlanUrl(trip), signal)
}

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const body = await getJson<{ places: Place[] }>(
    `/api/places?${new URLSearchParams({ q: query })}`,
    signal,
  )
  return body.places
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, { signal })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError('offline', 'Can’t reach the server. Check your connection and try again.')
  }
  const body: unknown = await response.json().catch(() => null)
  if (response.ok) return body as T
  if (isTripError(body)) {
    const { code, message, fields } = body.error
    throw new ApiError(code, message, fields)
  }
  throw new ApiError('server_error', 'Something went wrong on our side. Try again.')
}

function isTripError(body: unknown): body is TripError {
  return typeof body === 'object' && body !== null && 'error' in body
}
