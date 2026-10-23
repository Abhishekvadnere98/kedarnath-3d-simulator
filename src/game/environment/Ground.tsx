/**
 * The rocky apron the courtyard sits in.
 *
 * A displaced heightfield rather than a flat plane, with one important
 * constraint: it is **forced flat** inside the courtyard footprint and feathers
 * out from there. That keeps the paving, the plinth and the stair sitting
 * cleanly on the ground while the terrain beyond still rolls and rises toward
 * the mountains.
 *
 * Its physics proxy is a flat box, not a trimesh - the player never walks on
 * the sloped part, so there is nothing to gain from matching it exactly.
 */
import { useEffect, useMemo } from 'react'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import * as THREE from 'three'
import { createHeightfieldGeometry } from '@/utils/geometry'
import { groundMaterial } from '@/game/systems/materials'
import { fbm2, ridged2 } from '@/utils/noise'
import { WORLD } from '@/game/config'
import type { QualitySettings } from '@/types/game'

/**
 * Terrain height at a point.
 *
 * Exported because the rock scatter needs to sit things *on* the ground, and
 * duplicating the formula there would guarantee they drift apart.
 */
export function groundHeightAt(x: number, z: number): number {
  const { center, sizeX, sizeZ } = WORLD.courtyard

  // Distance outside the flat courtyard zone, normalised over a feather band.
  const dx = Math.max(0, Math.abs(x - center[0]) - sizeX / 2)
  const dz = Math.max(0, Math.abs(z - center[2]) - sizeZ / 2)
  const outside = Math.hypot(dx, dz)
  const feather = Math.min(1, outside / 30)

  // Under the paving the ground sits a little low, so the flagstones' own
  // undulation can never dip beneath it and z-fight.
  if (feather <= 0) return UNDER_PAVING

  // Smoothstep so the join has no visible crease.
  const blend = feather * feather * (3 - 2 * feather)

  // Everything here is kept non-negative: a dip just outside the paving would
  // expose the flagstone edge as a floating lip.
  const rolling = fbm2(x * 0.014, z * 0.014, { octaves: 4, seed: 301 }) * 4.5
  const ridges = ridged2(x * 0.008, z * 0.008, { octaves: 4, seed: 307 }) * 4
  const detail = fbm2(x * 0.08, z * 0.08, { octaves: 3, seed: 311 }) * 0.9

  // A gentle bowl. It has to stay low: the peaks behind are what the eye is
  // meant to land on, and a near ridge only a few degrees above the horizon
  // is enough to hide all of them from a standing player.
  const distance = Math.hypot(x - center[0], z - center[2])
  const bowl = Math.pow(Math.max(0, distance - 70) / 150, 2) * 22

  return UNDER_PAVING + blend * (rolling + ridges + bowl + detail)
}

/** Ground level beneath the flagstones. */
const UNDER_PAVING = -0.08

export function Ground({ settings }: { settings: QualitySettings }) {
  const geometry = useMemo(() => {
    const segments = Math.max(48, Math.round(WORLD.terrain.segments * settings.terrainDetail))
    const geo = createHeightfieldGeometry(WORLD.terrain.size, segments, groundHeightAt)
    geo.translate(WORLD.courtyard.center[0], 0, WORLD.courtyard.center[2])
    return geo
  }, [settings.terrainDetail])

  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <group name="ground">
      <mesh geometry={geometry} material={groundMaterial()} receiveShadow />

      {/* Flat floor collider under the whole playable area. */}
      <RigidBody type="fixed" colliders={false} name="ground-collision">
        <CuboidCollider
          args={[WORLD.playableRadius + 30, 1, WORLD.playableRadius + 30]}
          position={[WORLD.courtyard.center[0], -1, WORLD.courtyard.center[2]]}
        />
      </RigidBody>
    </group>
  )
}

/**
 * A low stone kerb ringing the paved area.
 *
 * It exists for a gameplay reason as much as an aesthetic one: it draws the
 * edge of the walkable world so the invisible boundary never comes as a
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
          material={groundMaterial()}
          position={[side * halfX, height / 2, 0]}
          scale={[0.9, height, sizeZ]}
          castShadow
          receiveShadow
        />
      ))}
      <mesh
        geometry={geometry}
        material={groundMaterial()}
        position={[0, height / 2, halfZ]}
        scale={[sizeX, height, 0.9]}
        castShadow
        receiveShadow
      />
    </group>
  )
}
