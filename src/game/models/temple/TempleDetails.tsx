/**
 * Exterior dressing that belongs to the building itself: a dentil frieze
 * under the hall cornice and the saffron flags flying from poles on the
 * platform either side of the porch.
 *
 * The flags are the only animated geometry on the temple, and they matter out
 * of proportion to their size: a completely static scene reads as a render,
 * and a little cloth movement at the edge of vision is enough to make the
 * courtyard feel like a place with weather in it.
 */
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createBoxGeometry, disposeAll } from '@/utils/geometry'
import { brassMaterial, carvedStoneMaterial, clothMaterial, ironMaterial } from '@/game/systems/materials'
import { PLINTH_TOP, TEMPLE } from './templeConfig'
import { HALL_CENTER_Z, HALL_HALF_Z } from './TempleHall'

/** Flag poles stand on the platform terrace beside the porch. */
export const FLAG_POLE_POSITIONS: Array<[number, number]> = [
  [-6.6, 10.6],
  [6.6, 10.6],
]

export function TempleDetails() {
  const geo = useMemo(
    () => ({
      friezeBlock: createBoxGeometry(0.32, 0.28, 0.24, 0.5, 0.06, 311),
      poleSegment: new THREE.CylinderGeometry(0.075, 0.095, 7.4, 10),
      poleFoot: createBoxGeometry(0.75, 0.45, 0.75, 0.6, 0.05, 317),
      poleCap: new THREE.SphereGeometry(0.13, 10, 8),
    }),
    [],
  )

  useEffect(() => () => disposeAll(Object.values(geo)), [geo])

  const friezePositions = useMemo(() => buildFriezePositions(), [])

  return (
    <group name="temple-details">
      <FriezeBand geometry={geo.friezeBlock} placements={friezePositions} />

      {FLAG_POLE_POSITIONS.map(([x, z]) => {
        const side = Math.sign(x)
        return (
          <group key={`flag-${x}`} position={[x, PLINTH_TOP, z]}>
            <mesh geometry={geo.poleFoot} material={carvedStoneMaterial()} position={[0, 0.22, 0]} castShadow receiveShadow />
            <mesh geometry={geo.poleSegment} material={ironMaterial()} position={[0, 4.15, 0]} castShadow />
            <mesh geometry={geo.poleCap} material={brassMaterial()} position={[0, 7.92, 0]} castShadow />
            <Flag position={[side * 0.08, 6.5, 0]} facing={side} seed={side > 0 ? 3 : 8} />
          </group>
        )
      })}
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * Frieze
 * ------------------------------------------------------------------ */

interface FriezePlacement {
  position: [number, number, number]
  rotation: number
}

function FriezeBand({ geometry, placements }: { geometry: THREE.BufferGeometry; placements: FriezePlacement[] }) {
  const ref = useRef<THREE.InstancedMesh>(null)

  useEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    for (let i = 0; i < placements.length; i++) {
      dummy.position.set(...placements[i].position)
      dummy.rotation.set(0, placements[i].rotation, 0)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      color.setScalar(0.88 + ((i * 7) % 5) * 0.05)
      mesh.setColorAt(i, color)
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [placements])

  if (placements.length === 0) return null

  return (
    <instancedMesh
      ref={ref}
      name="hall-frieze"
      args={[geometry, carvedStoneMaterial(), placements.length]}
      castShadow
      receiveShadow
    />
  )
}

/**
 * A run of small projecting blocks just under the hall cornice, on the two
 * flanks and the visible strips of the front wall either side of the porch.
 */
function buildFriezePositions(): FriezePlacement[] {
  const { hall, porch } = TEMPLE
  const y = PLINTH_TOP + hall.height - 0.6
  const lean = 1 - 0.012 * ((hall.height - 0.6) / hall.height)
  const halfX = hall.halfX * lean + 0.11
  const halfZ = HALL_HALF_Z * lean + 0.11
  const spacing = 0.6
  const out: FriezePlacement[] = []

  const countX = Math.floor((halfX * 2) / spacing)
  for (let i = 0; i <= countX; i++) {
    const x = -halfX + (i * halfX * 2) / countX
    // The porch roof covers the middle of the front wall.
    if (Math.abs(x) > porch.halfX + 0.5) out.push({ position: [x, y, HALL_CENTER_Z + halfZ], rotation: 0 })
  }

  const countZ = Math.floor((halfZ * 2) / spacing)
  for (let i = 1; i < countZ; i++) {
    const z = HALL_CENTER_Z - halfZ + (i * halfZ * 2) / countZ
    out.push({ position: [halfX, y, z], rotation: Math.PI / 2 })
    out.push({ position: [-halfX, y, z], rotation: -Math.PI / 2 })
  }

  return out
}

/* ------------------------------------------------------------------ *
 * Flags
 * ------------------------------------------------------------------ */

/**
 * A cloth flag driven on the CPU. The mesh is tiny (a 12x8 grid), so
 * rewriting its positions every frame is cheaper than compiling a custom
 * shader, and it keeps the material shared.
 */
function Flag({ position, facing, seed }: { position: [number, number, number]; facing: number; seed: number }) {
  const ref = useRef<THREE.Mesh>(null)
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(2.1, 1.3, 12, 8)
    // Shift so the hoist edge sits on the pole.
    geo.translate(1.05, 0, 0)
    return geo
  }, [])
  const rest = useMemo(() => Float32Array.from((geometry.attributes.position as THREE.BufferAttribute).array), [geometry])

  useEffect(() => () => geometry.dispose(), [geometry])

  useFrame((state) => {
    const mesh = ref.current
    if (!mesh) return
    const t = state.clock.elapsedTime
    const attr = mesh.geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < attr.count; i++) {
      const x = rest[i * 3]
      const y = rest[i * 3 + 1]
      // Amplitude grows toward the free edge, as a real flag's does.
      const grip = Math.min(1, x / 2.1)
      const wave = Math.sin(t * 3.1 + x * 2.6 + seed) * 0.17 + Math.sin(t * 5.3 + x * 4.1 + y * 2) * 0.07
      attr.setXYZ(i, x, y + wave * grip * 0.35, wave * grip * 1.15)
    }
    attr.needsUpdate = true
    mesh.geometry.computeVertexNormals()
  })

  return (
    <mesh
      ref={ref}
      name="flag"
      geometry={geometry}
      material={clothMaterial()}
      position={position}
      rotation={[0, facing > 0 ? 0.25 : Math.PI - 0.25, 0]}
      castShadow
    />
  )
}
