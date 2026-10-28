/**
 * The channel the river runs in.
 *
 * A term the valley height field subtracts, kept in its own file so
 * `valleyHeight.ts` does not grow a second concern. Everything about where
 * the channel is comes from `riverPath.ts`; how deep the floor is comes from
 * the shared `valleyProfile`.
 *
 * ## Cut down to the floor, not down by a fixed amount
 *
 * The obvious implementation - subtract a fixed depth from whatever the
 * terrain happens to be - produces a channel that faithfully follows every
 * bump and ridge the land already had, so the water runs uphill wherever the
 * ground does. The first probe of exactly that showed the bed at 47 m, 8 m,
 * 14 m, 58 m and 66 m going downstream.
 *
 * Instead the carve removes whatever stands **above** a target bed, where the
 * bed is the smooth valley baseline minus the channel depth. The baseline is
 * monotonic down the valley, so the bed is too, so the water flows. Where a
 * ridge crosses the course the carve simply cuts deeper, which is what a
 * river actually does to a ridge.
 *
 * Profile across the channel, from the centre outward:
 *
 *     |<-- water -->|<------ shingle bank ------>|  meadow
 *          bed            rising to meadow          unchanged
 */
import { valleyBaselineAt } from '@/game/models/terrain/valleyProfile'
import { RIVER, riverCenterX, riverDepth, riverHalfWidth, riverStrength } from './riverPath'

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

/**
 * How much of the channel exists at a given distance from the centreline:
 * 1 across the bed, falling to 0 at the outer edge of the bank.
 *
 * Smoothstepped rather than a V or a box - a V bottoms out in a single
 * vertex and reads as a crease at this mesh resolution, and a box leaves
 * vertical walls that the terrain's analytic normals turn into black bands.
 */
function channelProfile(distance: number, halfWidth: number): number {
  // Flat-topped across the full width of the channel mesh, then falling
  // away. The flat top matters: it means the terrain under the channel
  // is at exactly the hollow floor, so the mesh laid on it cannot
  // intersect a sloping surface.
  const inner = halfWidth + RIVER.bankWidth
  const outer = halfWidth + RIVER.bankWidth * RIVER.broadWidthFactor
  return 1 - smoothstep(inner, outer, distance)
}

/**
 * Height of the bed at a point on the centreline.
 *
 * Exported because the water ribbon needs it, and because deriving the water
 * surface from anything else is how a ribbon ends up floating above its
 * channel.
 */
/** Floor of the broad hollow: what the terrain is carved down to. */
export function riverHollowY(z: number): number {
  return valleyBaselineAt(riverCenterX(z), z) - RIVER.broadDepth
}

/**
 * Height of the channel surface at a point, matching the channel mesh.
 *
 * One definition shared by the mesh that draws the channel and the scatter
 * that puts stones on it, so the stones cannot hover or sink.
 */
export function channelSurfaceY(x: number, z: number): number {
  const outer = riverHalfWidth(z) + RIVER.bankWidth
  const t = Math.min(1, Math.abs(x - riverCenterX(z)) / outer)
  const bed = riverBedY(z)
  return bed + (riverHollowY(z) - bed) * Math.pow(t, 1.7)
}

/** Bed of the channel itself, below the water. */
export function riverBedY(z: number): number {
  return riverSurfaceY(z) - riverDepth(z)
}

/** Height of the water surface at a point on the centreline. */
/** Height of the water surface at a point on the centreline. */
export function riverSurfaceY(z: number): number {
  return riverHollowY(z) - RIVER.waterBelowFloor
}

/**
 * Depth to subtract from the terrain at a point. Always >= 0.
 *
 * `height` is the terrain as it stands before the river is applied. Returns 0
 * almost everywhere, so the early exits matter: this runs once per terrain
 * vertex, tens of thousands of times, on top of an already expensive height
 * field.
 */
export function riverCarveAt(x: number, z: number, height: number): number {
  if (z < RIVER.startZ - 60 || z > RIVER.endZ + 60) return 0

  const centre = riverCenterX(z)
  const distance = Math.abs(x - centre)
  const half = riverHalfWidth(z)
  if (distance > half + RIVER.bankWidth * RIVER.broadWidthFactor) return 0

  const strength = riverStrength(x, z)
  if (strength <= 0.001) return 0

  const profile = channelProfile(distance, half)
  if (profile <= 0.001) return 0

  // Only ever cut down. Where the ground is already below the bed, leave it:
  // that is a pool, not a problem.
  // Inside the channel, cut to the channel surface (and a little below it,
  // so coarse terrain cannot poke through the finer channel mesh). Outside,
  // cut only to the hollow floor.
  const channelOuter = half + RIVER.bankWidth
  const target =
    distance <= channelOuter
      ? channelSurfaceY(x, z) - RIVER.channelClearance * (1 - distance / channelOuter)
      : riverHollowY(z)

  const excess = height - target
  if (excess <= 0) return 0

  return excess * profile * strength
}
