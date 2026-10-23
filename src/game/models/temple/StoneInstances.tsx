/**
 * Renders a masonry placement list as InstancedMeshes.
 *
 * One mesh per block variant, so an entire wall of ~400 stones costs six draw
 * calls. Matrices and per-instance tints are written once in a layout effect
 * and never touched again - nothing here runs per frame.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { createStoneBlockVariants, disposeAll, type StoneBlockOptions } from '@/utils/geometry'
import { groupByVariant, type BlockPlacement } from './masonry'

interface BatchProps {
  geometry: THREE.BufferGeometry
  material: THREE.Material
  matrices: THREE.Matrix4[]
  shades: number[]
  castShadow: boolean
  receiveShadow: boolean
}

function InstancedBatch({ geometry, material, matrices, shades, castShadow, receiveShadow }: BatchProps) {
  const ref = useRef<THREE.InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const color = new THREE.Color()
    for (let i = 0; i < matrices.length; i++) {
      mesh.setMatrixAt(i, matrices[i])
      color.setScalar(shades[i])
      mesh.setColorAt(i, color)
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    // Instanced bounds are not derived automatically; without this the mesh is
    // culled using the single-block bounding sphere and pops out of view.
    mesh.computeBoundingSphere()
  }, [matrices, shades])

  if (matrices.length === 0) return null

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, matrices.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  )
}

export interface StoneInstancesProps {
  placements: BlockPlacement[]
  material: THREE.Material
  /** Must match the `variantCount` used when the placements were generated. */
  variantCount?: number
  castShadow?: boolean
  receiveShadow?: boolean
  /** Forwarded to the block geometry builder - amplitude, detail, chamfer. */
  blockOptions?: StoneBlockOptions
}

/**
 * Block geometry is authored as a unit cube and scaled per instance, so one
 * small set of variant meshes serves walls, plinth courses, roof slabs and
 * tower tiers alike.
 */
export function StoneInstances({
  placements,
  material,
  variantCount = 6,
  castShadow = true,
  receiveShadow = true,
  blockOptions,
}: StoneInstancesProps) {
  const geometries = useMemo(
    () =>
      createStoneBlockVariants(1, 1, 1, variantCount, {
        detail: 2,
        amplitude: 0.05,
        frequency: 2.4,
        uvScale: 1,
        chamfer: 0.4,
        seed: 3,
        ...blockOptions,
      }),
    [variantCount, blockOptions],
  )

  const groups = useMemo(() => groupByVariant(placements, variantCount), [placements, variantCount])

  useEffect(() => () => disposeAll(geometries), [geometries])

  return (
    <>
      {groups.map((group, index) => (
        <InstancedBatch
          key={index}
          geometry={geometries[index]}
          material={material}
          matrices={group.matrices}
          shades={group.shades}
          castShadow={castShadow}
          receiveShadow={receiveShadow}
        />
      ))}
    </>
  )
}
