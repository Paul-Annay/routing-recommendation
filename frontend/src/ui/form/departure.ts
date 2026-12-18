/** Departures are typed as origin local time: "2026-12-19T06:00". */

const DAY_MS = 86_400_000
/** The design only offers days that start within the 48-hour forecast. */
const BOOKABLE_HOURS = 48

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' })
const clock = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })

export interface DepartureDay {
  date: string
  label: string
  disabled: boolean
}

/** Today and the next few days. Days that start more than 48 hours from now are disabled. */
export function departureDays(now: Date, count = 5): DepartureDay[] {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  // The browser's clock as if it were UTC, so day starts compare with plain arithmetic.
  const nowAsUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes())
  return Array.from({ length: count }, (_, i) => {
    const start = today + i * DAY_MS
    const day = new Date(start)
    return {
      date: day.toISOString().slice(0, 10),
      label: `${weekday.format(day)} ${day.getUTCDate()}`,
      disabled: start - nowAsUtc > BOOKABLE_HOURS * 3_600_000,
    }
  })
}

/** "2026-12-19T06:00" → "Sat 6:00 AM". */
export function formatDeparture(departure: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(departure)) return 'Choose a time'
  const moment = Date.parse(`${departure}:00Z`)
  return `${weekday.format(moment)} ${clock.format(moment)}`.replace(/\s/g, ' ')
}

export function withDate(departure: string, date: string): string {
  return `${date}T${departure.slice(11, 16) || '06:00'}`
}

export function withTime(departure: string, time: string): string {
  return `${departure.slice(0, 10)}T${time}`
}
