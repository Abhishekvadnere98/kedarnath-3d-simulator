/**
 * Where the player may go, as soft limits on their velocity.
 *
 * The walkable world is a circle around the courtyard plus the trail corridor,
 * less the river. Everything that decides those shapes lives with its own
 * model; this file only turns them into a push, so the character controller
 * does not need to know what the world contains.
 */
import { WORLD } from '@/game/config'
import { riverCenterX, riverHalfWidth, riverStrength } from '@/game/models/river/riverPath'
import { TRAIL, trailCenterX, trailCorridorExcess } from '@/game/models/trail/trailPath'

/** Push back per metre past a land edge. */
const EDGE_PUSH = 6
/** Push away per metre inside the water's margin. */
const WATER_PUSH = 7
/** How far from the water's edge the player is kept. */
const BANK_MARGIN = 2.2
/** The river only stops the player where it is fully carved. */
const RIVER_MIN_STRENGTH = 0.15

interface Velocity {
  x: number
  z: number
}

/**
 * Keep to the circle or the corridor.
 *
 * Outside the circle, whichever edge the player is nearer to is the one that
 * pushes back, or the corridor wall would fling someone who had only just left
 * the circle across the valley.
 */
function limitToLand(x: number, z: number, velocity: Velocity) {
  const [cx, , cz] = WORLD.courtyard.center
  const dx = x - cx
  const dz = z - cz
  const distance = Math.hypot(dx, dz)
  const overRadius = distance - WORLD.playableRadius
  if (overRadius <= 0) return

  const overEnd = z - TRAIL.endZ
  if (overEnd > 0) {
    velocity.z -= overEnd * EDGE_PUSH
    return
  }

  const overSide = trailCorridorExcess(x, z)
  if (overSide <= 0) return

  if (overSide < overRadius) {
    velocity.x += Math.sign(trailCenterX(z) - x) * overSide * EDGE_PUSH
  } else {
    const push = overRadius * EDGE_PUSH
    velocity.x -= (dx / distance) * push
    velocity.z -= (dz / distance) * push
  }
}

/**
 * There is no swimming, so the river is a boundary like any other. Pushing on
 * the lateral offset from the centreline rather than on a fixed box means this
 * follows the meander for free.
 */
function keepOutOfRiver(x: number, z: number, velocity: Velocity) {
  if (riverStrength(x, z) <= RIVER_MIN_STRENGTH) return
  const bankOffset = riverHalfWidth(z) + BANK_MARGIN
  const fromCentre = x - riverCenterX(z)
  if (Math.abs(fromCentre) < bankOffset) {
    velocity.x += Math.sign(fromCentre || 1) * (bankOffset - Math.abs(fromCentre)) * WATER_PUSH
  }
}

/** Adjust `velocity` in place for a player at (x, z). */
export function limitToPlayArea(x: number, z: number, velocity: Velocity) {
  limitToLand(x, z, velocity)
  keepOutOfRiver(x, z, velocity)
}
