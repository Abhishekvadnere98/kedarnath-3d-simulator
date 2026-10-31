/**
 * Bhim Shila: the boulder behind the temple, said to have turned the 2013
 * flood aside. Facts and sources are in docs/REAL_KEDARNATH.md.
 *
 * `BhimShilaModel` is the visual only, with no physics, so it can be exported
 * to GLB with the other models. `BhimShila` adds the collider.
 *
 * Sized from the geometry's measured bounds rather than from the radius it
 * was built with: displacement moves the surface by up to a third of the
 * radius, so the nominal numbers would not be the real ones.
 */
import { useEffect, useMemo } from 'react'
import { RigidBody } from '@react-three/rapier'
import * as THREE from 'three'
import { createRockGeometry } from '@/utils/geometry'
import { rockMaterial } from '@/game/systems/materials'
import type { Vec3 } from '@/types/game'

export const BHIM_SHILA = {
  /** On the temple axis, about 9 m behind the tower's rear wall (z = -11.4). */
  position: [0, 0, -22.5] as Vec3,
  width: 6,
  /** Height above the ground. */
  height: 3.6,
  depth: 4.8,
  /** How far the rock continues below the ground. */
  bury: 0.8,
}

function buildShila(): THREE.BufferGeometry {
  // Built at roughly final size so the texture keeps the density the other
  // rocks have; its UVs are in metres, so scaling afterwards would stretch it.
  const geometry = createRockGeometry(3, { seed: 23, detail: 3, amplitude: 0.36, flatten: 0.88 })
  geometry.computeBoundingBox()
  const box = geometry.boundingBox as THREE.Box3
  const size = box.getSize(new THREE.Vector3())

  geometry.translate(0, -box.min.y, 0)
  geometry.scale(
    BHIM_SHILA.width / size.x,
    (BHIM_SHILA.height + BHIM_SHILA.bury) / size.y,
    BHIM_SHILA.depth / size.z,
  )
  geometry.translate(0, -BHIM_SHILA.bury, 0)
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}

export function BhimShilaModel() {
  const geometry = useMemo(() => buildShila(), [])
  useEffect(() => () => geometry.dispose(), [geometry])

  return <mesh name="bhim-shila" geometry={geometry} material={rockMaterial()} castShadow receiveShadow />
}

export function BhimShila() {
  return (
    <RigidBody type="fixed" colliders="hull" name="bhim-shila-collision" position={BHIM_SHILA.position}>
      <BhimShilaModel />
    </RigidBody>
  )
}
