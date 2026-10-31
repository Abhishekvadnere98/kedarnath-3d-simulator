/**
 * Where things stand along the path.
 *
 * Plain data with no React and no physics: `TrailScenery` draws these and
 * `TrailCollision` solidifies them, so the two cannot disagree.
 */
import * as THREE from 'three'
import { createRng, range } from '@/utils/random'
import { valleyHeightAt } from '@/game/models/terrain/valleyHeight'
import type { RockPlacement } from '@/game/models/stone/InstancedRocks'
import { TRAIL, trailCenterX, trailNormal } from './trailPath'

/** Rock geometries the scatter chooses between. */
export const BOULDER_VARIANTS = 3
/** Boulders wider than this get a collider. Smaller ones are not worth one. */
const SOLID_BOULDER_SIZE = 1.1

/** A point beside the path, `offset` metres east of the centreline at `z`. */
function besidePath(z: number, offset: number): [x: number, z: number] {
  const [nx, nz] = trailNormal(z)
  return [trailCenterX(z) + nx * offset, z + nz * offset]
}

export function trailBoulders(density: number): RockPlacement[] {
  const rng = createRng(6101)
  const out: RockPlacement[] = []
  const count = Math.round(90 * density)

  for (let i = 0; i < count; i++) {
    const along = range(rng, TRAIL.startZ + 30, TRAIL.endZ - 4)
    const side = rng() > 0.5 ? 1 : -1
    const [x, z] = besidePath(along, side * range(rng, 4.2, 21))

    // Mostly knee to waist high, with the odd big one as in the photo.
    const size = rng() > 0.85 ? range(rng, 1.4, 2.3) : range(rng, 0.45, 1.2)
    out.push({
      position: new THREE.Vector3(x, valleyHeightAt(x, z) - size * 0.28, z),
      scale: new THREE.Vector3(size * range(rng, 1, 1.5), size * range(rng, 0.7, 1), size),
      rotation: new THREE.Euler(range(rng, -0.2, 0.2), rng() * Math.PI * 2, range(rng, -0.2, 0.2)),
      variant: Math.floor(rng() * BOULDER_VARIANTS) % BOULDER_VARIANTS,
      shade: range(rng, 0.85, 1.2),
    })
  }

  return out
}

export function solidTrailBoulders(density: number): RockPlacement[] {
  return trailBoulders(density).filter((boulder) => boulder.scale.z > SOLID_BOULDER_SIZE)
}

/** Stands by the path, about halfway up. */
export function trailShelterPosition(): THREE.Vector3 {
  const [x, z] = besidePath(345, 6.5)
  return new THREE.Vector3(x, valleyHeightAt(x, z), z)
}
