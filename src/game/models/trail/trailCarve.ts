/**
 * The valley floor the path climbs.
 *
 * The land south of the temple actually **rose**: 3 m at z = 100, 32 m at
 * z = 650, because the shoulder ridge sits across the valley there. That left
 * the temple in a hollow, and a path laid on it would have walked downhill to
 * the shrine. So the ground around the path is pulled down to the path's own
 * grade, which turns the south side into a valley that falls away from the
 * temple, as the real one does.
 *
 * Three zones, from the centreline outward:
 *
 *   - **bench**: just under the stones. The mesh here is 16-34 m coarse, so
 *     any bump in it would poke through a 4 m ribbon. The bumps fade back in
 *     only once they are far enough out for a triangle not to reach the path.
 *   - **floor**: fully at the grade, with the meadow's bumps restored.
 *   - **flank**: blending back to the land as it was.
 *
 * Applied before the river, so the river still cuts into the result.
 */
import { smoothstep } from '@/utils/math'
import { trailCenterX, trailSurfaceY } from './trailPath'

const TROUGH = {
  /** Ground under the stones sits this far below them. */
  clearance: 0.3,
  /** Bumps fade in across this band of distance from the centreline. */
  benchInner: 10,
  benchOuter: 45,
  /** Fully at the grade inside this, untouched outside `flankOuter`. */
  flankInner: 30,
  flankOuter: 150,
  /** Blends in over the north, out of the way of the courtyard and west gate. */
  startFrom: 0,
  startTo: 50,
  /** Blends away past the end of the path, so the valley runs on to the south. */
  endFrom: 720,
  endTo: 1300,
} as const

/**
 * Terrain height at a point once the trough is applied.
 *
 * `bumps` is the meadow's small-scale noise, passed in rather than recomputed
 * because this runs once per terrain vertex.
 */
export function trailTroughAt(x: number, z: number, height: number, bumps: number): number {
  if (z <= TROUGH.startFrom || z >= TROUGH.endTo) return height

  const distance = Math.abs(x - trailCenterX(z))
  if (distance >= TROUGH.flankOuter) return height

  const along = smoothstep(TROUGH.startFrom, TROUGH.startTo, z) * (1 - smoothstep(TROUGH.endFrom, TROUGH.endTo, z))
  const across = 1 - smoothstep(TROUGH.flankInner, TROUGH.flankOuter, distance)
  const target =
    trailSurfaceY(z) - TROUGH.clearance + smoothstep(TROUGH.benchInner, TROUGH.benchOuter, distance) * bumps

  return height + (target - height) * along * across
}
