import { useEffect, useState } from 'react'
import { Spinner } from '../primitives/Progress'
import css from './MapOverlays.module.css'

/** Over the map while a trip is planned: what is happening and how long it has taken. */
export function MapStatus({ replanning }: { replanning: boolean }) {
  const seconds = useElapsedSeconds()
  return (
    <div className={css.status} role="status">
      <Spinner />
      <span>{replanning ? 'Re-planning the trip' : 'Finding routes and checking the weather'}</span>
      <span className={css.statusTime}>{seconds} s</span>
    </div>
  )
}

/** Whole seconds since the component mounted. */
function useElapsedSeconds(): number {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const start = performance.now()
    const timer = window.setInterval(() => setSeconds(Math.floor((performance.now() - start) / 1000)), 250)
    return () => window.clearInterval(timer)
  }, [])
  return seconds
}
