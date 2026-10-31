/**
 * A small open shelter: four posts under a red pitched roof, as seen along the
 * approach in the reference photo.
 *
 * Visual only and placed by its parent, so the trail and the town can both use
 * it. `SHELTER` is exported so a parent can build matching colliders.
 */
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { disposeAll } from '@/utils/geometry'
import { paintMaroonMaterial, paintRedMaterial } from '@/game/systems/materials'

export const SHELTER = {
  width: 5,
  depth: 3.4,
  postHeight: 2.3,
  postSize: 0.18,
  /** Post centres, relative to the shelter's origin. */
  posts: [
    [-2.2, -1.4],
    [2.2, -1.4],
    [-2.2, 1.4],
    [2.2, 1.4],
  ] as ReadonlyArray<readonly [number, number]>,
  roofPitch: 0.3,
  roofOverhang: 0.4,
  roofThickness: 0.1,
}

export function ShelterModel() {
  const { width, depth, postHeight, postSize, posts, roofPitch, roofOverhang, roofThickness } = SHELTER

  const geo = useMemo(
    () => ({
      post: new THREE.BoxGeometry(postSize, postHeight, postSize),
      roof: new THREE.BoxGeometry(width + roofOverhang * 2, roofThickness, depth / 2 + roofOverhang * 2),
    }),
    [width, depth, postHeight, postSize, roofOverhang, roofThickness],
  )
  useEffect(() => () => disposeAll(Object.values(geo)), [geo])

  const roofY = postHeight + 0.2
  const roofZ = depth / 4 + roofOverhang / 2

  return (
    <group name="shelter">
      {posts.map(([x, z]) => (
        <mesh
          key={`${x}:${z}`}
          geometry={geo.post}
          material={paintMaroonMaterial()}
          position={[x, postHeight / 2, z]}
          castShadow
        />
      ))}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          geometry={geo.roof}
          material={paintRedMaterial()}
          position={[0, roofY, side * roofZ]}
          rotation={[side * roofPitch, 0, 0]}
          castShadow
        />
      ))}
    </group>
  )
}
