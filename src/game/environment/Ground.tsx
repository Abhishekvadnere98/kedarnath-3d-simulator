/**
 * Ground collision and the courtyard kerb.
 *
 * The visible ground is no longer here: it is part of the single valley
 * terrain mesh in `models/terrain`, which runs continuously from the paving
 * out to the skyline. What remains is the physics floor and the kerb.
 *
 * The floor is a flat box, not a trimesh of the terrain, and that is correct
 * rather than lazy: the height field is dead flat inside `VALLEY.flatRadius`
 * (54 m) and the player is fenced in at `playableRadius` (52 m), so there is
 * no sloped ground they can ever stand on.
 */
import { useEffect, useMemo } from 'react'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import * as THREE from 'three'
import { carvedStoneMaterial } from '@/game/systems/materials'
import { WORLD } from '@/game/config'
import { valleyHeightAt } from '@/game/models/terrain/valleyHeight'

/**
 * Terrain height at a point.
 *
 * Re-exported so scatter code can keep importing it from here while the
 * module restructure is in progress. New code should import
 * `valleyHeightAt` from `models/terrain/valleyHeight` directly.
 */
export const groundHeightAt = valleyHeightAt

export function GroundCollision() {
  return (
    <RigidBody type="fixed" colliders={false} name="ground-collision">
      <CuboidCollider
        args={[WORLD.playableRadius + 30, 1, WORLD.playableRadius + 30]}
        position={[WORLD.courtyard.center[0], -1, WORLD.courtyard.center[2]]}
      />
    </RigidBody>
  )
}

/**
 * A low stone kerb ringing the paved area.
 *
 * It exists for a gameplay reason as much as an aesthetic one: it draws the
 * edge of the walkable world, so the invisible boundary never comes as a
 * surprise.
 */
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
      <mesh
        geometry={geometry}
        material={carvedStoneMaterial()}
        position={[0, height / 2, halfZ]}
        scale={[sizeX, height, 0.9]}
        castShadow
        receiveShadow
      />
    </group>
  )
}
