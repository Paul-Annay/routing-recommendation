import { useEffect, type RefObject } from 'react'
import { motion, prefersReducedMotion } from '../../../design/tokens/tokens'
import { useAtlas } from '../../state/atlas'
import { SLIDER_HOURS } from '../../trip/time'

/** Plays the forecast at 500 ms an hour at 1×; with reduced motion it steps a whole hour at a time. */
export function usePlayback(): void {
  const playing = useAtlas((state) => state.playing)
  useEffect(() => {
    if (!playing) return
    const stepWholeHours = prefersReducedMotion()
    let last = performance.now()
    let waited = 0
    let frame = requestAnimationFrame(function step(now) {
      const elapsed = now - last
      last = now
      const { hour, speed, setHour, setPlaying } = useAtlas.getState()
      const msPerHour = motion.playbackMsPerHour / speed
      let next = hour + elapsed / msPerHour
      if (stepWholeHours) {
        waited += elapsed
        if (waited < msPerHour) {
          frame = requestAnimationFrame(step)
          return
        }
        waited = 0
        next = Math.floor(hour) + 1
      }
      setHour(next)
      if (next >= SLIDER_HOURS) setPlaying(false)
      else frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [playing])
}

export function togglePlaying(): void {
  const { playing, hour, setHour, setPlaying } = useAtlas.getState()
  if (!playing && hour >= SLIDER_HOURS) setHour(0)
  setPlaying(!playing)
}

/** Space plays and pauses; ← and → step one whole hour. Typing in a field is left alone. */
export function useTimelineKeys(): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (target.closest('input, textarea, select, [role="dialog"], [role="listbox"]')) return
      const { hour, setHour, setPlaying, replayArrival } = useAtlas.getState()
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === ' ' && !target.closest('button')) {
        event.preventDefault()
        togglePlaying()
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault()
        setPlaying(false)
        setHour(event.key === 'ArrowRight' ? Math.floor(hour) + 1 : Math.ceil(hour) - 1)
      } else if (event.key === 'r' || event.key === 'R') {
        replayArrival()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

/**
 * Drag on `ref` to move the playhead, with pointer capture so the drag keeps going outside it.
 * A press jumps there over 200 ms; dragging then follows the pointer every frame. The hour is read
 * across the first element marked `data-scrub-track` inside it, or across the element itself.
 */
export function useScrub(ref: RefObject<HTMLElement | null>, toHour: (fraction: number) => number): void {
  useEffect(() => {
    const element = ref.current
    if (!element) return
    let dragging = false
    let tween = 0
    const hourAt = (event: PointerEvent) => {
      const track = element.querySelector('[data-scrub-track]') ?? element
      const box = track.getBoundingClientRect()
      return toHour(Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1))
    }
    const down = (event: PointerEvent) => {
      if (event.button !== 0) return
      dragging = true
      element.setPointerCapture(event.pointerId)
      const { hour: from, setHour, setPlaying } = useAtlas.getState()
      setPlaying(false)
      const to = hourAt(event)
      if (prefersReducedMotion()) return setHour(to)
      const start = performance.now()
      tween = requestAnimationFrame(function step(now) {
        const t = Math.min((now - start) / motion.base, 1)
        setHour(from + (to - from) * (1 - (1 - t) ** 3))
        if (t < 1) tween = requestAnimationFrame(step)
      })
    }
    const move = (event: PointerEvent) => {
      if (!dragging) return
      cancelAnimationFrame(tween)
      useAtlas.getState().setHour(hourAt(event))
    }
    const up = () => (dragging = false)
    element.addEventListener('pointerdown', down)
    element.addEventListener('pointermove', move)
    element.addEventListener('pointerup', up)
    element.addEventListener('pointercancel', up)
    return () => {
      cancelAnimationFrame(tween)
      element.removeEventListener('pointerdown', down)
      element.removeEventListener('pointermove', move)
      element.removeEventListener('pointerup', up)
      element.removeEventListener('pointercancel', up)
    }
  }, [ref, toHour])
}
