/**
 * Walkable terrain collision.
 *
 * Until the player could only reach the courtyard, a single flat box was the
 * correct proxy: the height field is dead flat inside `VALLEY.flatRadius`
 * and the soft boundary stopped them at 52 m. Letting them walk out to the
 * river means they are now on ground that genuinely rolls, so the collision
 * has to follow it.
 *
 * A trimesh sampled from `valleyHeightAt` rather than from the rendered mesh:
 * the visual terrain is a polar grid whose outer rings are hundreds of metres
 * apart, which is far too coarse near the player and absurdly fine far away.
 * This is a plain square grid over the reachable area only.
 *
 * The courtyard is deliberately **excluded**. Its paving sits at y = 0.05
 * while the terrain beneath is at -0.08, so following the terrain there would
 * sink the player 13 cm into the flagstones. A flat box covers that
 * rectangle instead, which is exact.
 */
import { useEffect, useMemo } from 'react'
import { CuboidCollider, RigidBody, TrimeshCollider } from '@react-three/rapier'
import { WORLD } from '@/game/config'
import { valleyHeightAt } from './valleyHeight'

const [CX, , CZ] = WORLD.courtyard.center

/** Half-extents of the flat courtyard box, covering the paving exactly. */
const COURTYARD_HALF_X = WORLD.courtyard.sizeX / 2 + 2
const COURTYARD_HALF_Z = WORLD.courtyard.sizeZ / 2 + 2

/** Reach of the trimesh. Comfortably past the soft boundary. */
const EXTENT = WORLD.playableRadius + 70
/** Grid spacing. Fine enough to resolve the river bank, coarse enough to stay cheap. */
const SPACING = 3.5

function buildTerrainTrimesh(): { vertices: Float32Array; indices: Uint32Array } {
  const cells = Math.ceil((EXTENT * 2) / SPACING)
  const step = (EXTENT * 2) / cells
  const stride = cells + 1

  const vertices = new Float32Array(stride * stride * 3)
  for (let j = 0; j <= cells; j++) {
    const z = CZ - EXTENT + j * step
    for (let i = 0; i <= cells; i++) {
      const x = CX - EXTENT + i * step
      const o = (j * stride + i) * 3
      vertices[o] = x
      vertices[o + 1] = valleyHeightAt(x, z)
      vertices[o + 2] = z
    }
  }

  const indices: number[] = []
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      // Skip the courtyard: the flat box owns it.
      const cx = CX - EXTENT + (i + 0.5) * step
      const cz = CZ - EXTENT + (j + 0.5) * step
      if (Math.abs(cx - CX) < COURTYARD_HALF_X && Math.abs(cz - CZ) < COURTYARD_HALF_Z) continue

      const i0 = j * stride + i
      const i1 = i0 + 1
      const i2 = i0 + stride
      const i3 = i2 + 1
      indices.push(i0, i2, i1, i1, i2, i3)
    }
  }

  return { vertices, indices: new Uint32Array(indices) }
}

export function TerrainCollision() {
  const mesh = useMemo(() => buildTerrainTrimesh(), [])

  useEffect(() => {
    if (!import.meta.env.DEV) return
    const tris = mesh.indices.length / 3
    console.info(`[terrain] collision trimesh: ${tris} triangles over ${EXTENT * 2} m`)
  }, [mesh])

  return (
    <RigidBody type="fixed" colliders={false} name="terrain-collision">
      {/* Flat, exact floor under the paving. */}
      <CuboidCollider
        args={[COURTYARD_HALF_X, 1, COURTYARD_HALF_Z]}
        position={[CX, -1, CZ]}
      />
      <TrimeshCollider args={[mesh.vertices, mesh.indices]} />
    </RigidBody>
  )
}
