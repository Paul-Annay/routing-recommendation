import { RISK_LABEL } from '../trip/explain'
import { clockAt } from '../trip/time'
import type { Checkpoint } from '../trip/types'

/** Checkpoint details, built with text nodes so no API text is ever read as HTML. */
export function checkpointDetails(checkpoint: Checkpoint, routeNumber: number): HTMLElement {
  const box = document.createElement('div')
  const line = (text: string, bold = false) => {
    const element = document.createElement(bold ? 'strong' : 'div')
    element.textContent = text
    box.append(element)
  }
  const { risk } = checkpoint
  line(`${RISK_LABEL[risk.level]} risk`, true)
  line(`Route ${routeNumber}, mile ${Math.round(checkpoint.mile)}`)
  line(`Truck arrives ${clockAt(checkpoint.arrival, 0)} local time`)
  line(`Wind ${Math.round(checkpoint.wind_mph)} mph, gusts ${Math.round(checkpoint.gust_mph)} mph`)
  line(`Rain ${checkpoint.rain_in_per_hr.toFixed(2)} in/hr, snow ${checkpoint.snow_in_per_hr.toFixed(1)} in/hr`)
  if (risk.causes.length > 0) line(`Caused by ${risk.causes.join(' and ')}`)
  if (risk.raised_by_load) line('Raised one level by the load weight')
  return box
}
