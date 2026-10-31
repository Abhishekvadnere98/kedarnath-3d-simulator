/**
 * Walkable ground along the path.
 *
 * A thin trimesh that follows the corridor. Extending the square grid in
 * `TerrainCollision` down the whole valley would cost about 275,000 triangles
 * for ground nobody can reach; this costs a couple of thousand.
 *
 * Columns are placed at fixed offsets from the centreline, tight around the
 * path. The stones sit above the bench the terrain is cut to, and that step
 * is ramped rather than left square: a dynamic capsule cannot climb a 30 cm
 * ledge, so a player who stepped off the path could not have stepped back on.
 */
import { useEffect, useMemo } from 'react'
import { CuboidCollider, RigidBody, TrimeshCollider } from '@react-three/rapier'
import { gridIndices } from '@/utils/geometry'
import { SHELTER } from '@/game/models/props/Shelter'
import { valleyHeightAt } from '@/game/models/terrain/valleyHeight'
import type { QualitySettings } from '@/types/game'
import { TRAIL, trailCenterX, trailNormal, trailSurfaceY } from './trailPath'
import { solidTrailBoulders, trailShelterPosition } from './trailPlacement'

/** Spacing of rows along the path. */
const STEP = 4
/** Past the walkable edge, so the soft boundary always stops the player first. */
const REACH = TRAIL.corridorHalf + 10
const OFFSETS = [-REACH, -24, -15, -8, -3.5, -TRAIL.halfWidth, 0, TRAIL.halfWidth, 3.5, 8, 15, 24, REACH]

function buildCorridor(): { vertices: Float32Array; indices: Uint32Array } {
  const fromZ = TRAIL.startZ + 1
  const toZ = TRAIL.endZ + 14
  const rows = Math.round((toZ - fromZ) / STEP)
  const stride = OFFSETS.length

  const vertices = new Float32Array((rows + 1) * stride * 3)
  for (let r = 0; r <= rows; r++) {
    const z = fromZ + ((toZ - fromZ) * r) / rows
    const x = trailCenterX(z)
    const [nx, nz] = trailNormal(z)
    const surface = trailSurfaceY(z)

    OFFSETS.forEach((offset, c) => {
      const px = x + nx * offset
      const pz = z + nz * offset
      const o = (r * stride + c) * 3
      vertices[o] = px
      vertices[o + 1] = Math.abs(offset) <= TRAIL.halfWidth ? surface : valleyHeightAt(px, pz)
      vertices[o + 2] = pz
    })
  }

  return { vertices, indices: new Uint32Array(gridIndices(rows, stride - 1)) }
}

export function TrailCollision({ settings }: { settings: QualitySettings }) {
  const mesh = useMemo(() => buildCorridor(), [])
  const boulders = useMemo(() => solidTrailBoulders(settings.scatterDensity), [settings.scatterDensity])
  const shelter = useMemo(() => trailShelterPosition(), [])

  useEffect(() => {
    if (!import.meta.env.DEV) return
    console.info(`[trail] collision trimesh: ${mesh.indices.length / 3} triangles`)
  }, [mesh])

  const postHalf = SHELTER.postSize / 2 + 0.03

  return (
    <RigidBody type="fixed" colliders={false} name="trail-collision">
      <TrimeshCollider args={[mesh.vertices, mesh.indices]} />
      {boulders.map((boulder, index) => (
        <CuboidCollider
          key={index}
          args={[boulder.scale.x * 0.6, boulder.scale.y * 0.7, boulder.scale.z * 0.6]}
          position={[boulder.position.x, boulder.position.y + boulder.scale.y * 0.3, boulder.position.z]}
        />
      ))}
      {SHELTER.posts.map(([x, z]) => (
        <CuboidCollider
          key={`${x}:${z}`}
          args={[postHalf, SHELTER.postHeight / 2, postHalf]}
          position={[shelter.x + x, shelter.y + SHELTER.postHeight / 2, shelter.z + z]}
        />
      ))}
    </RigidBody>
  )
}
