/**
 * The stones: one paved ribbon, swept along the path.
 *
 * Past the walking surface the cross-section slopes down below the ground, so
 * the seam with the meadow is buried and the path sits slightly proud of the
 * turf, as in the photo.
 */
import { useEffect, useMemo } from 'react'
import { createGridGeometry } from '@/utils/geometry'
import { trailStoneMaterial } from '@/game/systems/materials'
import { TRAIL, trailCenterX, trailNormal, trailSurfaceY } from './trailPath'

/** Spacing of cross-sections along the path. */
const STEP = 3
/** World size of one texture tile. */
const TILE = 5

/** Offset from the centreline and height above the surface, west to east. */
const PROFILE: ReadonlyArray<readonly [offset: number, lift: number]> = [
  [-TRAIL.halfWidth - 0.75, -0.45],
  [-TRAIL.halfWidth - 0.1, 0],
  [0, 0],
  [TRAIL.halfWidth + 0.1, 0],
  [TRAIL.halfWidth + 0.75, -0.45],
]

function buildRibbon() {
  const length = TRAIL.endZ - TRAIL.startZ
  const rows = Math.round(length / STEP)
  const positions: number[] = []
  const uvs: number[] = []

  let travelled = 0
  let lastX = trailCenterX(TRAIL.startZ)
  let lastZ: number = TRAIL.startZ

  for (let r = 0; r <= rows; r++) {
    const z = TRAIL.startZ + (length * r) / rows
    const x = trailCenterX(z)
    const [nx, nz] = trailNormal(z)
    const y = trailSurfaceY(z)

    // v follows distance walked rather than z, or the stones would stretch
    // through the bends.
    travelled += Math.hypot(x - lastX, z - lastZ)
    lastX = x
    lastZ = z

    for (const [offset, lift] of PROFILE) {
      positions.push(x + nx * offset, y + lift, z + nz * offset)
      uvs.push(offset / TILE, travelled / TILE)
    }
  }

  return createGridGeometry(positions, uvs, rows, PROFILE.length - 1)
}

export function TrailSurface() {
  const geometry = useMemo(() => buildRibbon(), [])
  useEffect(() => () => geometry.dispose(), [geometry])

  return <mesh name="trail-surface" geometry={geometry} material={trailStoneMaterial()} receiveShadow />
}
