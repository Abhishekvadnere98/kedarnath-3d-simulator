/**
 * The valley's smooth baseline: the shape of the floor with all the noise and
 * all the ridges taken off.
 *
 * Shared by the height field (which builds on it) and the river (which cuts
 * down to it), so the two cannot disagree about where the valley floor is.
 * Without a shared baseline the river would need its own copy of this
 * formula, and the first edit to either would put the water beside its
 * channel instead of in it.
 *
 * ## Why a valley and not a bowl
 *
 * The first version raised the ground with plain radial distance from the
 * courtyard, which makes a bowl - the land climbs in *every* direction. A
 * river cannot run through a bowl: it would have to flow uphill to leave.
 * The first river probe showed exactly that, the bed going 47 m, 8 m, 14 m,
 * 58 m, 66 m from north to south.
 *
 * So the floor now rises mainly with **lateral** distance from the valley
 * axis, and falls steadily toward the **south**, which is both what makes
 * the water flow and what the real valley does on its way down to Gaurikund.
 */
import { WORLD } from '@/game/config'

const [CX, , CZ] = WORLD.courtyard.center

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

export const PROFILE = {
  /** Flat out to here; matches VALLEY.flatRadius. */
  flatRadius: 54,
  /** Distance over which the flanks climb to their full height. */
  flankRun: 430,
  /** How high the flanks climb over that run. */
  flankRise: 55,
  /**
   * Northward distance counts this much toward the climb. Below 1 because
   * the valley continues north toward the massif rather than walling off
   * immediately.
   */
  northWeight: 0.85,
  /** Gradient of the valley floor, falling toward +Z. */
  southFall: 0.04,
} as const

/**
 * Distance that drives the flank climb.
 *
 * Lateral distance always counts; distance *south* does not count at all,
 * which is what leaves the valley open downstream.
 */
export function flankDistance(x: number, z: number): number {
  const dx = x - CX
  const dz = z - CZ
  const northward = Math.min(0, dz) * PROFILE.northWeight
  return Math.hypot(dx, northward)
}

/** Height of the valley flanks at a point, before any noise or ridges. */
export function flankRiseAt(x: number, z: number): number {
  const d = flankDistance(x, z)
  return Math.pow(clamp01((d - PROFILE.flatRadius) / PROFILE.flankRun), 1.6) * PROFILE.flankRise
}

/**
 * The floor's own gradient: higher to the north, lower to the south.
 *
 * This is what gives the river somewhere to flow. Roughly 4%, so the floor
 * drops about 35 m over the stretch of valley the player can see.
 */
export function valleyFallAt(z: number): number {
  return -(z - CZ) * PROFILE.southFall
}

/**
 * The smooth valley floor: flanks plus gradient, no noise, no ridges.
 *
 * Monotonic along the valley axis, which is the property the river depends
 * on. Anything that needs to know "how high is the floor here, ignoring the
 * bumps" should use this.
 */
export function valleyBaselineAt(x: number, z: number): number {
  return flankRiseAt(x, z) + valleyFallAt(z)
}
