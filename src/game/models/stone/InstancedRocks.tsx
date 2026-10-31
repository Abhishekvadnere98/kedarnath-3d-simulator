/**
 * Draw a scatter of rocks, one instanced mesh per geometry variant.
 *
 * Shared by everything that scatters stone: the valley, the river and the
 * trail. Each decides where its rocks go and passes the placements in. Each
 * instance carries its own shade, so a field of one geometry does not read as
 * one flat grey.
 */
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { rockMaterial } from '@/game/systems/materials'

export interface RockPlacement {
  position: THREE.Vector3
  scale: THREE.Vector3
  rotation: THREE.Euler
  variant: number
  shade: number
}

interface BatchProps {
  geometry: THREE.BufferGeometry
  placements: RockPlacement[]
  castShadow: boolean
}

function RockBatch({ geometry, placements, castShadow }: BatchProps) {
  const ref = useRef<THREE.InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    placements.forEach((placement, index) => {
      dummy.position.copy(placement.position)
      dummy.rotation.copy(placement.rotation)
      dummy.scale.copy(placement.scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
      color.setScalar(placement.shade)
      mesh.setColorAt(index, color)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [placements])

  if (placements.length === 0) return null

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, rockMaterial(), placements.length]}
      castShadow={castShadow}
      receiveShadow
    />
  )
}

interface Props {
  geometries: THREE.BufferGeometry[]
  placements: RockPlacement[]
  castShadow: boolean
}

export function InstancedRocks({ geometries, placements, castShadow }: Props) {
  const groups = useMemo(() => {
    const byVariant: RockPlacement[][] = geometries.map(() => [])
    for (const placement of placements) byVariant[placement.variant % geometries.length].push(placement)
    return byVariant
  }, [geometries, placements])

  return (
    <>
      {groups.map((group, index) => (
        <RockBatch key={index} geometry={geometries[index]} placements={group} castShadow={castShadow} />
      ))}
    </>
  )
}
