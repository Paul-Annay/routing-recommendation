import { useCallback, useEffect, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Slider from '@mui/material/Slider'
import Typography from '@mui/material/Typography'
import { advanceHour, clampHour, clockAt, SLIDER_HOURS } from '../trip/time'

const REDUCED_MOTION_STEP_MS = 500

interface TimeSliderProps {
  departure: string
  /** Called on every move, up to once a frame. Must not re-render React. */
  onHour: (hour: number) => void
}

/** Owns the slider hour, so dragging and playback re-render only this component. */
export function TimeSlider({ departure, onHour }: TimeSliderProps) {
  const [hour, setHour] = useState(0)
  const [playing, setPlaying] = useState(false)
  const hourRef = useRef(0)

  const moveTo = useCallback(
    (next: number) => {
      hourRef.current = next
      setHour(next)
      onHour(next)
    },
    [onHour],
  )

  useEffect(() => {
    if (!playing) return
    // With reduced motion, jump an hour at a time instead of gliding.
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let last = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const elapsed = now - last
      if (reduceMotion && elapsed < REDUCED_MOTION_STEP_MS) {
        frame = requestAnimationFrame(step)
        return
      }
      last = now
      const next = reduceMotion
        ? { hour: clampHour(Math.floor(hourRef.current) + 1), ended: hourRef.current + 1 >= SLIDER_HOURS }
        : advanceHour(hourRef.current, elapsed)
      moveTo(next.hour)
      if (next.ended) setPlaying(false)
      else frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [playing, moveTo])

  const togglePlay = () => {
    if (!playing && hourRef.current >= SLIDER_HOURS) moveTo(0)
    setPlaying(!playing)
  }

  const wholeHours = Math.floor(hour)
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
      <IconButton
        onClick={togglePlay}
        aria-label={playing ? 'Pause' : 'Play the next 48 hours'}
        sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', '&:hover': { bgcolor: 'primary.dark' } }}
      >
        <Box component="span" aria-hidden sx={{ fontSize: 16, lineHeight: 1, width: 18 }}>
          {playing ? '❚❚' : '▶'}
        </Box>
      </IconButton>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {clockAt(departure, hour)}
          <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>
            {' '}· {wholeHours === 0 ? 'departure' : `${wholeHours} h after departure`} · origin time
          </Box>
        </Typography>
        <Slider
          value={hour}
          min={0}
          max={SLIDER_HOURS}
          step={0.25}
          marks={[0, 12, 24, 36, 48].map((value) => ({ value, label: `${value} h` }))}
          onChange={(_, value) => {
            setPlaying(false)
            moveTo(value as number)
          }}
          getAriaValueText={(value) => clockAt(departure, value)}
          aria-label="Hours after departure"
          size="small"
          // MUI eases the knob over 150 ms. Playback moves it every frame, so the easing would lag.
          sx={{ '& .MuiSlider-thumb, & .MuiSlider-track': { transition: 'none' } }}
        />
      </Box>
    </Box>
  )
}
