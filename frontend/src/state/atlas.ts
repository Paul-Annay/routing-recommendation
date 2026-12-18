import { create } from 'zustand'
import { clampHour } from '../trip/time'

/** Text readouts follow the playhead at most this often; the map and playhead follow every frame. */
const READOUT_MS = 100

export type Speed = 0.5 | 1 | 2

export interface CheckpointRef {
  routeId: string
  index: number
}

export const sameCheckpoint = (a: CheckpointRef | null, b: CheckpointRef | null) =>
  a === b || (a !== null && b !== null && a.routeId === b.routeId && a.index === b.index)

interface AtlasState {
  /** Hours after departure, updated every frame while scrubbing or playing. Read it imperatively. */
  hour: number
  /** `hour` at most 10 times a second, for React text. */
  shownHour: number
  playing: boolean
  speed: Speed
  /** The route under the pointer anywhere: map line, strip or row. */
  hoveredRouteId: string | null
  /** The checkpoint under the pointer on the map, in the list or on a strip. */
  hoveredCheckpoint: CheckpointRef | null
  /** Counts replays of the results arriving (the R key), so the map and column can play it again. */
  arrival: number
  setHour: (hour: number) => void
  setPlaying: (playing: boolean) => void
  setSpeed: (speed: Speed) => void
  setHoveredRoute: (routeId: string | null) => void
  setHoveredCheckpoint: (checkpoint: CheckpointRef | null) => void
  replayArrival: () => void
  /** Back to departure, stopped, for a new trip. */
  reset: () => void
}

let lastReadout = 0
let trailing: ReturnType<typeof setTimeout> | undefined

/** Shared timeline and hover state, so the map, column and dock stay in step without prop chains. */
export const useAtlas = create<AtlasState>()((set, get) => ({
  hour: 0,
  shownHour: 0,
  playing: false,
  speed: 1,
  hoveredRouteId: null,
  hoveredCheckpoint: null,
  arrival: 0,
  setHour: (next) => {
    const hour = clampHour(next)
    set({ hour })
    clearTimeout(trailing)
    const since = performance.now() - lastReadout
    if (since >= READOUT_MS) {
      lastReadout = performance.now()
      set({ shownHour: hour })
    } else {
      trailing = setTimeout(() => {
        lastReadout = performance.now()
        set({ shownHour: get().hour })
      }, READOUT_MS - since)
    }
  },
  setPlaying: (playing) => set({ playing }),
  setSpeed: (speed) => set({ speed }),
  setHoveredRoute: (hoveredRouteId) => {
    if (get().hoveredRouteId !== hoveredRouteId) set({ hoveredRouteId })
  },
  replayArrival: () => set({ arrival: get().arrival + 1 }),
  setHoveredCheckpoint: (hoveredCheckpoint) => {
    if (!sameCheckpoint(get().hoveredCheckpoint, hoveredCheckpoint)) set({ hoveredCheckpoint })
  },
  reset: () => {
    clearTimeout(trailing)
    set({ hour: 0, shownHour: 0, playing: false, hoveredRouteId: null, hoveredCheckpoint: null })
  },
}))
