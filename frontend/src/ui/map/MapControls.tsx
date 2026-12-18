import type { RefObject } from 'react'
import { useState } from 'react'
import type { TripMapController } from '../../map/controller'
import { cx } from '../cx'
import css from './MapOverlays.module.css'

const icon = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

/** Zoom, fit every route, and tilt for the 3D weather blocks. */
export function MapControls({ controllerRef }: { controllerRef: RefObject<TripMapController | null> }) {
  const [tilted, setTilted] = useState(false)
  return (
    <div className={cx(css.float, css.controls)} role="group" aria-label="Map view">
      <button type="button" aria-label="Zoom in" onClick={() => controllerRef.current?.zoomBy(1)}>
        <svg {...icon} aria-hidden>
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
      <button type="button" aria-label="Zoom out" onClick={() => controllerRef.current?.zoomBy(-1)}>
        <svg {...icon} aria-hidden>
          <path d="M5 12h14" />
        </svg>
      </button>
      <button type="button" aria-label="Fit all routes" onClick={() => controllerRef.current?.fit()}>
        <svg {...icon} aria-hidden>
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        </svg>
      </button>
      <button
        type="button"
        aria-label="Tilt the map"
        aria-pressed={tilted}
        onClick={() => {
          setTilted(!tilted)
          controllerRef.current?.setTilted(!tilted)
        }}
      >
        {tilted ? '2D' : '3D'}
      </button>
    </div>
  )
}
