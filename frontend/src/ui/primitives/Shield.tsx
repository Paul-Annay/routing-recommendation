import { color } from '../../../design/tokens/tokens'
import type { RoadCode } from '../../trip/verdict'
import css from './Data.module.css'

const LABEL = { interstate: 'Interstate', us: 'US Route', state: 'State Route' } as const

/** Interstate, US and state route markers, drawn in ink only. Roads without a number show as text. */
export function Shield({ road, size = 24 }: { road: RoadCode; size?: number }) {
  if (!road.kind) return <span className={css.road}>{road.code}</span>
  const fontSize = road.number.length <= 2 ? 11 : 9
  const text = (y: number) => (
    <text x="17" y={y} textAnchor="middle" fontFamily="Overpass, sans-serif" fontSize={fontSize} fontWeight={800} fill={color.ink}>
      {road.number}
    </text>
  )
  return (
    <svg className={css.shield} width={size} height={size} viewBox="0 0 34 34" role="img" aria-label={`${LABEL[road.kind]} ${road.number}`}>
      {road.kind === 'interstate' && (
        <>
          <path
            d="M2 5 Q2 2 5 2 H29 Q32 2 32 5 V13 C32 23 24 29 17 32 C10 29 2 23 2 13 Z"
            fill={color.panel}
            stroke={color.ink}
            strokeWidth={1.6}
          />
          <path d="M2.5 9 H31.5" stroke={color.ink} strokeWidth={1.2} />
          {text(23)}
        </>
      )}
      {road.kind === 'us' && (
        <>
          <path
            d="M4 3 H30 C29 6 30 9 32 11 C32 24 22 29 17 32 C12 29 2 24 2 11 C4 9 5 6 4 3 Z"
            fill={color.panel}
            stroke={color.ink}
            strokeWidth={1.6}
          />
          {text(21)}
        </>
      )}
      {road.kind === 'state' && (
        <>
          <ellipse cx="17" cy="17" rx="15" ry="13" fill={color.panel} stroke={color.ink} strokeWidth={1.6} />
          {text(21)}
        </>
      )}
    </svg>
  )
}

export function Shields({ roads, size }: { roads: RoadCode[]; size?: number }) {
  return (
    <span className={css.shields}>
      {roads.map((road) => (
        <Shield key={road.code} road={road} size={size} />
      ))}
    </span>
  )
}
