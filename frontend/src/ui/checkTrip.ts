import type { Place } from '../api/client'

export const MAX_LOAD_LB = 48_000

/** Quick checks before asking the server. The server checks everything again. */
export function checkTrip(
  origin: Place | null,
  destination: Place | null,
  departure: string,
  load: string,
): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!origin) errors.origin = 'Choose a starting place from the list.'
  if (!destination) errors.destination = 'Choose a destination from the list.'
  if (origin && destination && origin.label === destination.label) {
    errors.destination = 'Choose a destination different from the start.'
  }
  if (!departure) errors.departure = 'Choose a departure date and time.'
  const pounds = Number(load)
  if (load.trim() === '' || !Number.isInteger(pounds)) {
    errors.load_lb = 'Enter the load as a whole number of pounds.'
  } else if (pounds < 0 || pounds > MAX_LOAD_LB) {
    errors.load_lb = `Load must be 0 to ${MAX_LOAD_LB.toLocaleString('en-US')} lb.`
  }
  return errors
}
