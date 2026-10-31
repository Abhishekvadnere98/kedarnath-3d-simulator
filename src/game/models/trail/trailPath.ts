/**
 * The pilgrim path's line and its height.
 *
 * One source of truth, sampled by the terrain, the stone ribbon, the collision
 * and the scatter, the same way `riverPath` is for the river. Like the river,
 * the line is a function of z: cheap to sample, nothing to maintain.
 *
 * The path enters through the gap in the front balustrade and runs south,
 * falling as it goes, so the player climbs **up** to the temple. It stays east
 * of x = -7 because the river's hollow reaches x = -27 at its closest.
 */
import { smoothstep } from '@/utils/math'

export const TRAIL = {
  /** Courtyard end, just inside the front kerb. */
  startZ: 47,
  /** Low end of the walkable path. */
  endZ: 650,
  /** Half-width of the stone surface. */
  halfWidth: 2,
  /** The player may wander this far either side of the centreline. */
  corridorHalf: 24,
  /** Height of the first stones: clear of the paving at y = 0.05. */
  startY: 0.07,
  /** Stay level to here, so the path is above the flat shelf until it ends. */
  levelUntilZ: 72,
  /** Fall per metre. Matches the valley floor, so the river stays below it. */
  fall: 0.042,
} as const

export function trailCenterX(z: number): number {
  const t = Math.max(0, z - TRAIL.startZ)
  const leaveAxis = smoothstep(10, 110, t)
  const swing = Math.sin(t * 0.02 - 1.2) * 12 + Math.sin(t * 0.0073) * 7 + Math.sin(t * 0.055) * 2.5
  return leaveAxis * (15 + swing)
}

/** Sideways drift of the centreline per metre of z. */
export function trailCenterSlope(z: number): number {
  return trailCenterX(z + 0.5) - trailCenterX(z - 0.5)
}

/**
 * Height of the stone surface. Level across the path, so it depends on z only.
 *
 * Falls steadily with a slow swell on top, small enough that it never turns
 * back uphill on the way down.
 */
export function trailSurfaceY(z: number): number {
  const d = Math.max(0, z - TRAIL.levelUntilZ)
  const softStart = d - 30 * (1 - Math.exp(-d / 30))
  const swell = smoothstep(0, 120, d) * 0.8 * Math.sin(d * 0.012)
  return TRAIL.startY - TRAIL.fall * softStart + swell
}

/** Distance from the centreline, measured square to the path. */
export function trailOffset(x: number, z: number): number {
  const slope = trailCenterSlope(z)
  return Math.abs(x - trailCenterX(z)) / Math.sqrt(1 + slope * slope)
}

/** As `trailOffset`, but infinite beyond the ends: for keeping scatter off the stones. */
export function trailClearance(x: number, z: number): number {
  if (z < TRAIL.startZ - 6 || z > TRAIL.endZ + 6) return Infinity
  return trailOffset(x, z)
}

/** Metres past the edge of the walkable corridor, 0 when inside it. */
export function trailCorridorExcess(x: number, z: number): number {
  return Math.max(0, trailOffset(x, z) - TRAIL.corridorHalf)
}

/** Unit vector square to the path at z, pointing east. */
export function trailNormal(z: number): [number, number] {
  const slope = trailCenterSlope(z)
  const length = Math.sqrt(1 + slope * slope)
  return [1 / length, -slope / length]
}
