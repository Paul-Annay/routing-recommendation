import { useState } from 'react'
import { formatDuration } from '../../trip/explain'
import type { PlannedRoute } from '../../trip/types'
import { roadCodes } from '../../trip/verdict'
import { localClock } from '../../trip/zones'
import { MilesByLevelBar } from '../primitives/MilesByLevelBar'
import { Shields } from '../primitives/Shield'
import { Toggle } from '../primitives/Toggle'
import { CheckpointList } from './CheckpointList'
import css from './Verdict.module.css'

interface DetailViewProps {
  route: PlannedRoute
  loadLb: number
  onBack: () => void
}

/** One route's checkpoints, with a filter for the risky ones. */
export function DetailView({ route, loadLb, onBack }: DetailViewProps) {
  const [riskyOnly, setRiskyOnly] = useState(false)
  const end = route.checkpoints[route.checkpoints.length - 1]
  return (
    <>
      <button type="button" className={css.back} onClick={onBack}>
        ‹ All routes
      </button>
      <div className={css.routeHead}>
        <Shields roads={roadCodes(route.name)} size={28} />
        <h2 className={css.routeName}>{route.name}</h2>
        <span className={css.facts}>
          <span>
            {Math.round(route.distance_miles)}
            <span className="fa-unit"> mi</span>
          </span>
          <span>{formatDuration(route.drive_minutes)}</span>
          <span className={css.arrival}>→ {localClock(route.arrival, end?.position)}</span>
        </span>
        <MilesByLevelBar miles={route.miles_by_level} />
      </div>
      <div className={css.listHead}>
        <span>{route.checkpoints.length} checkpoints</span>
        <Toggle label="Risky only" checked={riskyOnly} onChange={setRiskyOnly} />
      </div>
      <CheckpointList route={route} loadLb={loadLb} riskyOnly={riskyOnly} />
    </>
  )
}
