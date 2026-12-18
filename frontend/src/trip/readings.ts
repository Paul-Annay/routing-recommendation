import { RISK_LABEL } from './explain'
import type { Checkpoint, Hazard } from './types'

/** "Wind 18 mph, gusts 27" plus any rain or snow, as the forecast gave it. */
export function readingLine(checkpoint: Checkpoint): string {
  const parts = [`Wind ${mph(checkpoint.wind_mph)}, gusts ${Math.round(checkpoint.gust_mph)}`]
  if (checkpoint.rain_in_per_hr > 0) parts.push(`rain ${rate(checkpoint.rain_in_per_hr)}`)
  if (checkpoint.snow_in_per_hr > 0) parts.push(`snow ${rate(checkpoint.snow_in_per_hr)}`)
  return parts.join(' · ')
}

/**
 * What set the checkpoint's level, e.g. "Wind 48 mph with 42,000 lb → No Travel · raised by load".
 * The load only ever raises wind, so it is named only on the wind reading.
 */
export function causeLine(checkpoint: Checkpoint, loadLb: number): string {
  const { level, causes, raised_by_load } = checkpoint.risk
  if (level === 'low' || causes.length === 0) return 'Below every threshold.'
  const readings = causes.map((cause) => reading(checkpoint, cause, raised_by_load ? loadLb : null))
  const line = `${readings.join(' and ')} → ${RISK_LABEL[level]}`
  return raised_by_load ? `${line} · raised by load` : line
}

function reading(checkpoint: Checkpoint, hazard: Hazard, loadLb: number | null): string {
  switch (hazard) {
    case 'wind':
      return `Wind ${mph(checkpoint.wind_mph)}${loadLb === null ? '' : ` with ${loadLb.toLocaleString('en-US')} lb`}`
    case 'rain':
      return `Rain ${rate(checkpoint.rain_in_per_hr)}`
    case 'snow':
      return `Snow ${rate(checkpoint.snow_in_per_hr)}`
  }
}

const mph = (value: number) => `${Math.round(value)} mph`
const rate = (value: number) => `${value.toFixed(2)} in/hr`
