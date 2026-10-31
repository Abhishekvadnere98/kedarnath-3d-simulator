/**
 * The courtyard kerb. The ground itself is the valley terrain in
 * `models/terrain`, and its collision is `TerrainCollision`.
 */
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { carvedStoneMaterial } from '@/game/systems/materials'
import { WORLD } from '@/game/config'

/**
 * A low stone kerb ringing the paved area.
 *
 * It exists for a gameplay reason as much as an aesthetic one: it draws the
 * edge of the walkable world, so the invisible boundary never comes as a
 * surprise.
 */
/** Half-width of the opening in the front kerb. Clears the path and its edging. */
const FRONT_GAP = 3.2

export function CourtyardKerb() {
  const geometry = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  useEffect(() => () => geometry.dispose(), [geometry])

  const { center, sizeX, sizeZ } = WORLD.courtyard
  const halfX = sizeX / 2
  const halfZ = sizeZ / 2
  const height = 0.34

  return (
    <group name="courtyard-kerb" position={[center[0], 0, center[2]]}>
      {[-1, 1].map((side) => (
        <mesh
          key={`kerb-x-${side}`}
          geometry={geometry}
          material={carvedStoneMaterial()}
          position={[side * halfX, height / 2, 0]}
          scale={[0.9, height, sizeZ]}
          castShadow
          receiveShadow
        />
      ))}
      {/* Front run, split on the axis where the pilgrim path comes in. */}
      {[-1, 1].map((side) => (
        <mesh
          key={`kerb-z-${side}`}
          geometry={geometry}
          material={carvedStoneMaterial()}
          position={[side * (halfX + FRONT_GAP) / 2, height / 2, halfZ]}
          scale={[halfX - FRONT_GAP, height, 0.9]}
          castShadow
          receiveShadow
        />
      ))}
    </group>
  )
}
