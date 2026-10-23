/** Shared vocabulary for the simulator. Kept free of React and three imports. */

/**
 * Top-level screen state.
 *
 * `darshan` is a distinct phase rather than a flag because it suspends player
 * input and hands the camera to a scripted rig; treating it as a phase keeps
 * that transfer explicit.
 */
export type GamePhase = 'menu' | 'loading' | 'playing' | 'paused' | 'darshan'

export type QualityLevel = 'low' | 'medium' | 'high'

/** A world position expressed as a plain tuple, for config and props. */
export type Vec3 = [number, number, number]

/** Something the player can walk up to and press E on. */
export interface InteractionTarget {
  id: string
  /** Short line shown in the contextual prompt, e.g. "Enter the temple". */
  label: string
  /** Where the prompt becomes active. */
  position: Vec3
  /** Activation radius in metres. */
  radius: number
}

/** Per-quality render settings resolved once and read by the scene. */
export interface QualitySettings {
  /** Device-pixel-ratio ceiling. */
  maxDpr: number
  shadowMapSize: number
  /** Whether rocks, flags and scatter props cast shadows. */
  detailShadows: boolean
  /** Scatter density multiplier for rocks and ground debris. */
  scatterDensity: number
  /** Terrain heightfield resolution multiplier. */
  terrainDetail: number
  antialias: boolean
}

export const QUALITY_PRESETS: Record<QualityLevel, QualitySettings> = {
  low: {
    maxDpr: 1,
    shadowMapSize: 1024,
    detailShadows: false,
    scatterDensity: 0.45,
    terrainDetail: 0.6,
    antialias: false,
  },
  medium: {
    maxDpr: 1.5,
    shadowMapSize: 2048,
    detailShadows: false,
    scatterDensity: 0.8,
    terrainDetail: 0.85,
    antialias: true,
  },
  high: {
    maxDpr: 2,
    shadowMapSize: 4096,
    detailShadows: true,
    scatterDensity: 1,
    terrainDetail: 1,
    antialias: true,
  },
}
