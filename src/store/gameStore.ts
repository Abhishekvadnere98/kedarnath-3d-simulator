/**
 * Global UI/session state.
 *
 * Deliberately small. Anything that changes every frame - player position,
 * camera angles, input axes - is held in refs inside the systems that own it,
 * never here, because a store write per frame would re-render the whole React
 * tree sixty times a second. The store only carries state that genuinely
 * crosses the 3D/DOM boundary.
 */
import { create } from 'zustand'
import type { GamePhase, InteractionTarget, QualityLevel, QualitySettings } from '@/types/game'
import { QUALITY_PRESETS } from '@/types/game'

/** Which body of text the information panel shows. */
export type InfoTopic = 'temple' | 'nandi'

interface GameStore {
  phase: GamePhase
  quality: QualityLevel
  settings: QualitySettings
  audioEnabled: boolean
  /** Progress of the procedural asset build, 0-1. */
  loadProgress: number
  /** Nearest interactable within range, or null. Written by the InteractionSystem. */
  nearTarget: InteractionTarget | null
  /** Whether an information panel is open. */
  infoOpen: boolean
  /** Which hotspot the open panel describes. */
  infoTopic: InfoTopic
  /** True while the pointer is locked to the canvas. */
  pointerLocked: boolean
  /** Set when WebGL is unavailable or the renderer fails to start. */
  fatalError: string | null

  enterGame: () => void
  setPhase: (phase: GamePhase) => void
  setLoadProgress: (value: number) => void
  setQuality: (quality: QualityLevel) => void
  toggleAudio: () => void
  setNearTarget: (target: InteractionTarget | null) => void
  setInfoOpen: (open: boolean) => void
  openInfo: (topic: InfoTopic) => void
  setPointerLocked: (locked: boolean) => void
  enterDarshan: () => void
  exitDarshan: () => void
  pause: () => void
  resume: () => void
  returnToMenu: () => void
  setFatalError: (message: string | null) => void
}

export const useGameStore = create<GameStore>((set, get) => ({
  phase: 'menu',
  quality: 'high',
  settings: QUALITY_PRESETS.high,
  audioEnabled: false,
  loadProgress: 0,
  nearTarget: null,
  infoOpen: false,
  infoTopic: 'temple',
  pointerLocked: false,
  fatalError: null,

  enterGame: () => set({ phase: 'loading', loadProgress: 0 }),
  setPhase: (phase) => set({ phase }),
  setLoadProgress: (value) => set({ loadProgress: Math.max(0, Math.min(1, value)) }),
  setQuality: (quality) => set({ quality, settings: QUALITY_PRESETS[quality] }),
  toggleAudio: () => set({ audioEnabled: !get().audioEnabled }),
  setNearTarget: (target) => {
    // Guard the write: the interaction system polls every frame and would
    // otherwise re-render the HUD continuously.
    if (get().nearTarget?.id === target?.id) return
    set({ nearTarget: target })
  },
  setInfoOpen: (open) => set({ infoOpen: open }),
  openInfo: (topic) => set({ infoOpen: true, infoTopic: topic }),
  setPointerLocked: (locked) => set({ pointerLocked: locked }),

  enterDarshan: () => set({ phase: 'darshan', infoOpen: false }),
  exitDarshan: () => set({ phase: 'playing' }),
  // Only free roam pauses. Esc during darshan returns to the courtyard
  // instead, so the scripted camera never has to resume from a paused state.
  pause: () => {
    if (get().phase === 'playing') set({ phase: 'paused' })
  },
  resume: () => {
    if (get().phase === 'paused') set({ phase: 'playing' })
  },
  returnToMenu: () => set({ phase: 'menu', infoOpen: false, nearTarget: null }),
  setFatalError: (message) => set({ fatalError: message }),
}))

/** Convenience selectors - stable references keep component subscriptions narrow. */
export const selectPhase = (s: GameStore) => s.phase
export const selectSettings = (s: GameStore) => s.settings
