import { useAtlas, type Speed } from '../../state/atlas'
import { clockAt } from '../../trip/time'
import { Kbd } from '../primitives/Kbd'
import { Segmented } from '../primitives/Segmented'
import { togglePlaying } from './useTimelineControls'
import css from './Dock.module.css'

const SPEEDS = [
  { value: 0.5, label: '½×', ariaLabel: 'Half speed' },
  { value: 1, label: '1×', ariaLabel: 'Normal speed' },
  { value: 2, label: '2×', ariaLabel: 'Double speed' },
] satisfies { value: Speed; label: string; ariaLabel: string }[]

/** Play and pause, playback speed, and the playhead's clock at the origin. */
export function Transport({ departure, zone }: { departure: string; zone: string }) {
  const playing = useAtlas((state) => state.playing)
  const speed = useAtlas((state) => state.speed)
  const setSpeed = useAtlas((state) => state.setSpeed)
  const hour = useAtlas((state) => state.shownHour)
  return (
    <div className={css.transport}>
      <button type="button" className={css.play} aria-label={playing ? 'Pause' : 'Play the forecast'} onClick={togglePlaying}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d={playing ? 'M8 5h3v14H8zM13 5h3v14h-3z' : 'M7 5v14l12-7Z'} />
        </svg>
      </button>
      <Segmented label="Playback speed" mono options={SPEEDS} value={speed} onChange={setSpeed} />
      <span className={css.clock}>
        {clockAt(departure, hour)}{' '}
        <span className="fa-unit">
          {zone} · +{hour.toFixed(1)} h
        </span>
      </span>
      <span className={css.hints}>
        <Kbd>Space</Kbd> play <Kbd>← →</Kbd> ±1 h <Kbd>R</Kbd> replay
      </span>
    </div>
  )
}
