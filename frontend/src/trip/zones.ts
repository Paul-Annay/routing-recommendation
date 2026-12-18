import { clockAt, utcOffsetMinutes } from './time'
import type { LonLat } from './types'

/** US standard offsets in minutes, and the letter their abbreviation starts with. */
const US_ZONES: Record<number, string> = { [-300]: 'E', [-360]: 'C', [-420]: 'M', [-480]: 'P', [-540]: 'AK' }

/** Arizona keeps Mountain Standard Time all year. */
const ARIZONA = { west: -114.82, east: -109.04, south: 31.33, north: 37.0 }

/**
 * The zone's short name, such as "MST" or "CDT", for a local time the API sent. The API gives only
 * the UTC offset, so the name comes from the offset and whether US daylight saving time is on that
 * date. The position separates Arizona (MST all year) from Pacific daylight time. Offsets that are
 * not a mainland US zone come back as "UTC−7".
 */
export function zoneName(isoTime: string, position?: LonLat): string {
  const offset = utcOffsetMinutes(isoTime)
  const daylight = isUsDaylightTime(isoTime.slice(0, 10))
  if (daylight && offset === -420 && position && inArizona(position)) return 'MST'
  const letter = US_ZONES[daylight ? offset - 60 : offset]
  if (letter) return `${letter}${daylight ? 'DT' : 'ST'}`
  return utcLabel(offset)
}

/** "Sat 2:32 PM MST": the local clock where that time happens, with its zone. */
export function localClock(isoTime: string, position?: LonLat): string {
  return `${clockAt(isoTime, 0)} ${zoneName(isoTime, position)}`
}

/** From the second Sunday in March to the first Sunday in November. `date` is "YYYY-MM-DD". */
export function isUsDaylightTime(date: string): boolean {
  const [year, month, day] = date.split('-').map(Number)
  const start = nthSunday(year, 3, 2)
  const end = nthSunday(year, 11, 1)
  const today = Date.UTC(year, month - 1, day)
  return today >= start && today < end
}

function nthSunday(year: number, month: number, n: number): number {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  const firstSunday = 1 + ((7 - first) % 7)
  return Date.UTC(year, month - 1, firstSunday + 7 * (n - 1))
}

function inArizona([lon, lat]: LonLat): boolean {
  return lon >= ARIZONA.west && lon <= ARIZONA.east && lat >= ARIZONA.south && lat <= ARIZONA.north
}

function utcLabel(offset: number): string {
  const sign = offset < 0 ? '−' : '+'
  const hours = Math.floor(Math.abs(offset) / 60)
  const minutes = Math.abs(offset) % 60
  return `UTC${sign}${hours}${minutes ? `:${String(minutes).padStart(2, '0')}` : ''}`
}
