/**
 * The Mandakini's centreline.
 *
 * One source of truth, sampled by the terrain carve, the water ribbon and the
 * boulder scatter. If any of those computed the path for itself they would
 * drift apart the moment one was edited, and the water would end up beside
 * its channel rather than in it.
 *
 * The path is a function of z rather than a spline: cheaper to sample, no
 * control points to maintain, and it can be differentiated analytically for
 * the ribbon's tangent.
 *
 * World convention (see CLAUDE.md): the temple is at the origin facing +Z
 * (south), the massif is at -Z (north). The real river runs north to south
 * down the west side of the shrine, so flow here is -Z toward +Z at negative
 * x.
 */
import { WORLD } from '@/game/config'

const [, , COURTYARD_Z] = WORLD.courtyard.center

export const RIVER = {
  /** Mean distance west of the temple axis. */
  centerX: -105,
  /** Extent of the meander either side of that. */
  meander: 25,
  /** Visible stretch, north to south. */
  startZ: -420,
  endZ: 620,

  /** Half-width of the water surface, varying along the course. */
  halfWidthMin: 4.5,
  halfWidthMax: 8,
  /** Shingle bank either side of the water. */
  bankWidth: 16,

  /**
   * How far the water sits below the valley baseline at its own position.
   *
   * The temple stands on a terrace above the river, so the water has to be
   * below courtyard level. Without this the baseline - which climbs with
   * lateral distance from the valley axis - put the river *higher* than the
   * paving, and it would have appeared to run uphill from the shrine.
   */
  /**
   * Depth of the broad hollow cut into the terrain.
   *
   * Shallow and wide on purpose. The terrain mesh samples every 27-57 m
   * where the river runs, so anything narrower than this comes out as a
   * handful of huge angular facets rather than a channel. The actual
   * channel is a separate mesh laid inside this hollow.
   */
  broadDepth: 5,
  /** The hollow extends this many bank-widths out, to stay coarse-friendly. */
  broadWidthFactor: 3,
  /**
   * How far the terrain is cut *below* the channel mesh at the centreline.
   *
   * The channel surface is convex, so a coarse terrain triangle spanning it
   * interpolates above the true curve and pokes through the mesh laid on
   * top. Dropping the terrain clear underneath, tapering to nothing at the
   * rim, keeps the mesh the only thing visible.
   */
  channelClearance: 1.8,
  /** Water surface below the hollow floor. */
  waterBelowFloor: 0.8,
  /** Depth of water: how far the bed sits below the surface. */
  depthMin: 2.2,
  depthMax: 3.2,

  /**
   * The carve fades out inside this radius of the courtyard centre.
   *
   * The playable radius is 52 m and the courtyard's west kerb is at x = -31.
   * Without this guard the channel term would reach the paving and cut a
   * trench through it - the single highest-consequence risk in this feature.
   */
  courtyardGuard: 50,

  /** Water surface height below the channel lip, so the bed is never exposed. */
  surfaceInset: 1.5,

  /**
   * Length of the fade in and out at each end of the course.
   *
   * Short on purpose. The fade scales the carve as well as everything else,
   * so a long one leaves most of the river in a half-cut channel with the
   * water surface buried below ground - which is what a 220 m fade did.
   */
  fadeLength: 110,
  /** The water ribbon stops this far inside each end, where the fade is done. */
  ribbonInset: 150,
} as const

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

/**
 * Centre of the river at a given z.
 *
 * Two sines at incommensurate wavelengths, so the meander never repeats
 * visibly over the stretch the player can see.
 */
export function riverCenterX(z: number): number {
  const a = Math.sin(z * 0.0042) * 0.62
  const b = Math.sin(z * 0.0115 + 1.7) * 0.38
  return RIVER.centerX + (a + b) * RIVER.meander
}

/** Rate of change of the centreline, for the ribbon's tangent. */
export function riverCenterSlope(z: number): number {
  const a = Math.cos(z * 0.0042) * 0.0042 * 0.62
  const b = Math.cos(z * 0.0115 + 1.7) * 0.0115 * 0.38
  return (a + b) * RIVER.meander
}

/** Half-width of the water at a given z: narrow where steep, wide where flat. */
export function riverHalfWidth(z: number): number {
  const t = (Math.sin(z * 0.0068 + 0.9) + 1) * 0.5
  return RIVER.halfWidthMin + (RIVER.halfWidthMax - RIVER.halfWidthMin) * t
}

/** Depth of the water at a given z: bed below surface. */
export function riverDepth(z: number): number {
  const t = (Math.sin(z * 0.0051 + 2.3) + 1) * 0.5
  return RIVER.depthMin + (RIVER.depthMax - RIVER.depthMin) * t
}

/**
 * How strongly the river exists at a point, 0-1.
 *
 * Zero near the courtyard and beyond the ends of the visible stretch, so the
 * carve can be multiplied by this and is guaranteed to leave the playable
 * area alone.
 */
export function riverStrength(x: number, z: number): number {
  // Fade in and out along the course.
  const fadeIn = clamp01((z - RIVER.startZ) / RIVER.fadeLength)
  const fadeOut = clamp01((RIVER.endZ - z) / RIVER.fadeLength)

  // Keep well clear of the courtyard.
  const dx = x - WORLD.courtyard.center[0]
  const dz = z - COURTYARD_Z
  const guard = clamp01((Math.hypot(dx, dz) - RIVER.courtyardGuard) / 25)

  const t = fadeIn * fadeOut * guard
  return t * t * (3 - 2 * t)
}
