/** Slider hours: 0 is departure, SLIDER_HOURS is the last forecast hour the API sends. */
export const SLIDER_HOURS = 48
const MS_PER_HOUR = 3_600_000

/** Hours from departure to a moment. Both carry their own UTC offset, so time zones cancel out. */
export function hoursBetween(departure: string, moment: string): number {
  return (Date.parse(moment) - Date.parse(departure)) / MS_PER_HOUR
}

export function clampHour(hour: number): number {
  return Math.min(Math.max(hour, 0), SLIDER_HOURS)
}

const clock = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'UTC',
})

/** The clock at the origin, `hours` after departure, such as "Sat 9:30 AM". */
export function clockAt(departure: string, hours: number): string {
  const moment = Date.parse(departure) + hours * MS_PER_HOUR
  // Shift by the origin's offset, then read the clock as if it were UTC.
  return clock.format(moment + utcOffsetMinutes(departure) * 60_000).replace(/\s/g, ' ')
}

/** "...-07:00" gives -420. "Z" gives 0. */
export function utcOffsetMinutes(isoTime: string): number {
  const match = /([+-])(\d{2}):(\d{2})$/.exec(isoTime)
  if (!match) return 0
  const minutes = Number(match[2]) * 60 + Number(match[3])
  return match[1] === '-' ? -minutes : minutes
}

/** Playback: 48 hours take 12 seconds. Returns the new hour and whether playback reached the end. */
export function advanceHour(
  hour: number,
  elapsedMs: number,
  hoursPerSecond = 4,
): { hour: number; ended: boolean } {
  const next = clampHour(hour + (elapsedMs / 1000) * hoursPerSecond)
  return { hour: next, ended: next >= SLIDER_HOURS }
}
