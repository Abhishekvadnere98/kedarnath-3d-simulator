/**
 * Boulder and scree scatter.
 *
 * Three size classes, each instanced from a small set of displaced icospheres:
 *
 *   - **Boulders** - a handful, large enough to read as landmarks and to be
 *     worth a collider each.
 *   - **Rocks** - mid-size, scattered densely outside the paving.
 *   - **Scree** - small debris that softens the edge where the flagstones
 *     meet bare ground. This is the layer that stops the courtyard looking
 *     like a plane pasted onto a terrain.
 *
 * Every placement is seeded, so the scatter is identical on every run, and
 * every rock is sampled onto the terrain height function so nothing floats.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import * as THREE from 'three'
import { createRockGeometry, disposeAll } from '@/utils/geometry'
import { rockMaterial } from '@/game/systems/materials'
import { createRng, range } from '@/utils/random'
import { WORLD } from '@/game/config'
import type { QualitySettings } from '@/types/game'
import { groundHeightAt } from './Ground'

interface Placement {
  position: THREE.Vector3
  scale: THREE.Vector3
  rotation: THREE.Euler
  variant: number
  shade: number
}

interface ScatterSpec {
  count: number
  radiusMin: number
  radiusMax: number
  sizeMin: number
  sizeMax: number
  /** Sink into the ground by this fraction of the radius. */
  bury: number
  seed: number
  /** Keep clear of the temple footprint by this margin. */
  templeClearance: number
}

function scatter(spec: ScatterSpec, variantCount: number): Placement[] {
  const rng = createRng(spec.seed)
  const out: Placement[] = []
  const [cx, , cz] = WORLD.courtyard.center

  for (let i = 0; i < spec.count; i++) {
    const angle = rng() * Math.PI * 2
    // sqrt keeps the areal density even instead of crowding the centre.
    const radius = Math.sqrt(range(rng, (spec.radiusMin / spec.radiusMax) ** 2, 1)) * spec.radiusMax
    if (radius < spec.radiusMin) continue

    const x = cx + Math.cos(angle) * radius
    const z = cz + Math.sin(angle) * radius

    // Never inside the building or on the stair.
    if (Math.abs(x) < 10 + spec.templeClearance && z > -15 - spec.templeClearance && z < 20 + spec.templeClearance) {
      continue
    }

    const size = range(rng, spec.sizeMin, spec.sizeMax)
    out.push({
      position: new THREE.Vector3(x, groundHeightAt(x, z) - size * spec.bury, z),
      scale: new THREE.Vector3(size, size * range(rng, 0.7, 1.05), size * range(rng, 0.8, 1.2)),
      rotation: new THREE.Euler(range(rng, -0.25, 0.25), rng() * Math.PI * 2, range(rng, -0.25, 0.25)),
      variant: Math.floor(rng() * variantCount) % variantCount,
      shade: range(rng, 0.72, 1.14),
    })
  }

  return out
}

function InstancedRocks({
  geometries,
  placements,
  castShadow,
}: {
  geometries: THREE.BufferGeometry[]
  placements: Placement[]
  castShadow: boolean
}) {
  const groups = useMemo(() => {
    const byVariant: Placement[][] = geometries.map(() => [])
    for (const placement of placements) byVariant[placement.variant % geometries.length].push(placement)
    return byVariant
  }, [geometries, placements])

  return (
    <>
      {groups.map((group, index) => (
        <RockBatch
          key={index}
          geometry={geometries[index]}
          placements={group}
          castShadow={castShadow}
        />
      ))}
    </>
  )
}

function RockBatch({
  geometry,
  placements,
  castShadow,
}: {
  geometry: THREE.BufferGeometry
  placements: Placement[]
  castShadow: boolean
}) {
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

export function Rocks({ settings }: { settings: QualitySettings }) {
  const geometries = useMemo(
    () => ({
      large: Array.from({ length: 4 }, (_, i) =>
        createRockGeometry(1, { seed: 11 + i * 7, detail: 3, amplitude: 0.38, flatten: 0.78 }),
      ),
      medium: Array.from({ length: 4 }, (_, i) =>
        createRockGeometry(1, { seed: 51 + i * 7, detail: 2, amplitude: 0.42, flatten: 0.7 }),
      ),
      small: Array.from({ length: 3 }, (_, i) =>
        createRockGeometry(1, { seed: 91 + i * 7, detail: 1, amplitude: 0.5, flatten: 0.62 }),
      ),
    }),
    [],
  )

  useEffect(
    () => () => disposeAll([...geometries.large, ...geometries.medium, ...geometries.small]),
    [geometries],
  )

  const density = settings.scatterDensity

  const boulders = useMemo(
    () =>
      scatter(
        {
          count: Math.round(22 * density),
          radiusMin: 40,
          radiusMax: 120,
          sizeMin: 2.4,
          sizeMax: 5.6,
          bury: 0.3,
          seed: 1301,
          templeClearance: 12,
        },
        geometries.large.length,
      ),
    [density, geometries.large.length],
  )

  const rocks = useMemo(
    () =>
      scatter(
        {
          count: Math.round(130 * density),
          radiusMin: 33,
          radiusMax: 170,
          sizeMin: 0.7,
          sizeMax: 2.2,
          bury: 0.34,
          seed: 1409,
          templeClearance: 6,
        },
        geometries.medium.length,
      ),
    [density, geometries.medium.length],
  )

  const screeRing = useMemo(
    () =>
      scatter(
        {
          count: Math.round(220 * density),
          radiusMin: 24,
          radiusMax: 60,
          sizeMin: 0.22,
          sizeMax: 0.72,
          bury: 0.42,
          seed: 1511,
          templeClearance: 2,
        },
        geometries.small.length,
      ),
    [density, geometries.small.length],
  )

  return (
    <group name="rocks">
      <InstancedRocks geometries={geometries.large} placements={boulders} castShadow />
      <InstancedRocks geometries={geometries.medium} placements={rocks} castShadow={settings.detailShadows} />
      <InstancedRocks geometries={geometries.small} placements={screeRing} castShadow={false} />

      {/* Only the big ones are solid. A collider per pebble would cost a lot
          and change nothing the player can feel. */}
      <RigidBody type="fixed" colliders={false} name="boulder-collision">
        {boulders
          .filter((boulder) => boulder.scale.x > 3)
          .map((boulder, index) => (
            <CuboidCollider
              key={index}
              args={[boulder.scale.x * 0.62, boulder.scale.y * 0.8, boulder.scale.z * 0.62]}
              position={[boulder.position.x, boulder.position.y + boulder.scale.y * 0.4, boulder.position.z]}
            />
          ))}
      </RigidBody>
    </group>
  )
}
