/**
 * Conifers and scrub on the valley slopes.
 *
 * Placement is rule-driven rather than hand-placed, so it stays correct if
 * the height field is retuned. Each species declares the altitude band,
 * maximum steepness and distance range it will grow in, and the scatter
 * rejects anything that fails - which is also how the treeline comes out
 * looking like a treeline instead of a contour line: the altitude limit is
 * jittered by a noise field, so the forest edge wanders.
 *
 * A note on the botany, because it is a deliberate departure. Kedarnath sits
 * at 3,583 m, above the local treeline; the photograph of the approach path
 * has no trees in it at all. The owner's target image does, on the lower
 * slopes. Both can be true at once if the conifers are kept well down-valley
 * and off the high ground, which is what the rules below do: pines only
 * below 150 m above the valley floor and only beyond 200 m from the temple,
 * thinning toward the north. Near the shrine there is nothing but grass,
 * juniper scrub and stone.
 *
 * Everything is instanced - one draw call per species - and each species is
 * a single merged geometry, so a tree is one instance rather than four.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { createRng, range } from '@/utils/random'
import { fbm2 } from '@/utils/noise'
import { disposeAll } from '@/utils/geometry'
import type { QualitySettings } from '@/types/game'
import { VALLEY_CENTER, valleyHeightAt, valleyNormalAt } from '@/game/models/terrain/valleyHeight'
import { trailClearance } from '@/game/models/trail/trailPath'

const [CX, CZ] = VALLEY_CENTER

interface Placement {
  position: THREE.Vector3
  scale: number
  /** Slight lean, so a hillside of trees is not a field of flagpoles. */
  tiltX: number
  tiltZ: number
  yaw: number
  shade: number
}

interface SpeciesRule {
  name: string
  count: number
  radiusMin: number
  radiusMax: number
  /** Altitude band above the valley floor. */
  heightMin: number
  heightMax: number
  /** Reject ground steeper than this (1 = flat, 0 = vertical). */
  minSlope: number
  scaleMin: number
  scaleMax: number
  /** How far the altitude limit wanders, in metres. */
  jitter: number
  /** Multiplier on density toward the north, where the ground is bare. */
  northFalloff: number
  tilt: number
  seed: number
}

/**
 * Scatter one species.
 *
 * Candidates are drawn uniformly over the annulus (sqrt-weighted radius, or
 * everything crowds the centre) and then filtered, so `count` is an upper
 * bound rather than a guarantee - which is what makes the distribution
 * follow the terrain instead of fighting it.
 */
function scatterSpecies(rule: SpeciesRule, density: number): Placement[] {
  const rng = createRng(rule.seed)
  const out: Placement[] = []
  const attempts = Math.round(rule.count * density)

  for (let i = 0; i < attempts; i++) {
    const angle = rng() * Math.PI * 2
    const radius =
      Math.sqrt(range(rng, (rule.radiusMin / rule.radiusMax) ** 2, 1)) * rule.radiusMax
    const x = CX + Math.cos(angle) * radius
    const z = CZ + Math.sin(angle) * radius

    // Thin out toward the massif: the north side is rock and snow.
    const northness = Math.max(0, -Math.sin(angle))
    if (rng() < northness * rule.northFalloff) continue

    if (trailClearance(x, z) < 9) continue

    const y = valleyHeightAt(x, z)
    const wander = (fbm2(x * 0.0035, z * 0.0035, { octaves: 3, seed: rule.seed + 3 }) - 0.5) * 2 * rule.jitter
    if (y < rule.heightMin || y > rule.heightMax + wander) continue

    const normal = valleyNormalAt(x, z)
    if (normal[1] < rule.minSlope) continue

    // Patchiness: trees clump, they do not spread evenly.
    const clump = fbm2(x * 0.012, z * 0.012, { octaves: 3, seed: rule.seed + 11 })
    if (clump < 0.42) continue

    out.push({
      position: new THREE.Vector3(x, y - 0.15, z),
      scale: range(rng, rule.scaleMin, rule.scaleMax),
      // Lean partly downslope, partly at random.
      tiltX: normal[2] * rule.tilt + range(rng, -0.05, 0.05),
      tiltZ: -normal[0] * rule.tilt + range(rng, -0.05, 0.05),
      yaw: rng() * Math.PI * 2,
      shade: range(rng, 0.72, 1.18),
    })
  }

  return out
}

/* ------------------------------------------------------------------ *
 * Geometry
 * ------------------------------------------------------------------ */

/** Merge primitives that share an attribute layout into one geometry. */
function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const positions: number[] = []
  const normals: number[] = []

  for (const part of parts) {
    const source = part.index ? part.toNonIndexed() : part
    const p = source.attributes.position as THREE.BufferAttribute
    const n = source.attributes.normal as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i))
      normals.push(n.getX(i), n.getY(i), n.getZ(i))
    }
    if (source !== part) source.dispose()
    part.dispose()
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geo.computeBoundingSphere()
  return geo
}

/**
 * A Himalayan conifer: a bare lower trunk and three stacked, slightly
 * irregular cones. Unit height, so instance scale is the tree's height in
 * metres.
 */
function createConiferGeometry(seed: number): THREE.BufferGeometry {
  const rng = createRng(seed)
  const parts: THREE.BufferGeometry[] = []

  const trunk = new THREE.CylinderGeometry(0.018, 0.035, 0.42, 5)
  trunk.translate(0, 0.21, 0)
  parts.push(trunk)

  const tiers = 3
  let base = 0.2
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1)
    const radius = range(rng, 0.2, 0.26) * (1 - t * 0.55)
    const height = range(rng, 0.42, 0.52) * (1 - t * 0.28)
    const cone = new THREE.ConeGeometry(radius, height, 7, 1)
    cone.translate(range(rng, -0.012, 0.012), base + height / 2, range(rng, -0.012, 0.012))
    parts.push(cone)
    base += height * 0.56
  }

  return mergeParts(parts)
}

/** A low juniper or rhododendron bush: a cluster of squashed spheres. */
function createShrubGeometry(seed: number): THREE.BufferGeometry {
  const rng = createRng(seed)
  const parts: THREE.BufferGeometry[] = []
  const lobes = 3 + Math.floor(rng() * 2)
  for (let i = 0; i < lobes; i++) {
    const lobe = new THREE.IcosahedronGeometry(range(rng, 0.3, 0.5), 0)
    lobe.scale(1, range(rng, 0.5, 0.72), 1)
    lobe.translate(range(rng, -0.3, 0.3), range(rng, 0.18, 0.34), range(rng, -0.3, 0.3))
    parts.push(lobe)
  }
  return mergeParts(parts)
}

/* ------------------------------------------------------------------ *
 * Rendering
 * ------------------------------------------------------------------ */

function InstancedSpecies({
  geometry,
  material,
  placements,
  castShadow,
}: {
  geometry: THREE.BufferGeometry
  material: THREE.Material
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
      dummy.rotation.set(placement.tiltX, placement.yaw, placement.tiltZ)
      dummy.scale.setScalar(placement.scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
      color.setScalar(placement.shade)
      mesh.setColorAt(index, color)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    // Instanced bounds are not derived automatically; without this the whole
    // forest is culled using one tree's bounding sphere.
    mesh.computeBoundingSphere()
  }, [placements])

  if (placements.length === 0) return null

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, placements.length]}
      castShadow={castShadow}
      receiveShadow
    />
  )
}

const CONIFER_RULES: SpeciesRule[] = [
  {
    name: 'conifer-lower',
    count: 900,
    radiusMin: 200,
    radiusMax: 1500,
    heightMin: 12,
    heightMax: 165,
    minSlope: 0.62,
    scaleMin: 9,
    scaleMax: 17,
    jitter: 45,
    northFalloff: 0.85,
    tilt: 0.12,
    seed: 7001,
  },
]

const SHRUB_RULES: SpeciesRule[] = [
  {
    name: 'scrub',
    count: 700,
    radiusMin: 70,
    radiusMax: 520,
    heightMin: 0.2,
    heightMax: 110,
    minSlope: 0.55,
    scaleMin: 0.8,
    scaleMax: 2.1,
    jitter: 30,
    northFalloff: 0.45,
    tilt: 0.2,
    seed: 7307,
  },
]

export function AlpineVegetation({ settings }: { settings: QualitySettings }) {
  const geometries = useMemo(
    () => ({
      conifers: [createConiferGeometry(11), createConiferGeometry(29), createConiferGeometry(53)],
      shrubs: [createShrubGeometry(71), createShrubGeometry(97)],
    }),
    [],
  )

  const materials = useMemo(
    () => ({
      // Vertex colours are off: these carry per-instance tint only, which
      // three applies through `instanceColor` without needing an attribute.
      conifer: new THREE.MeshStandardMaterial({
        color: '#2f4430',
        roughness: 0.93,
        metalness: 0,
        flatShading: true,
        envMapIntensity: 0.4,
      }),
      shrub: new THREE.MeshStandardMaterial({
        color: '#4a5733',
        roughness: 0.95,
        metalness: 0,
        flatShading: true,
        envMapIntensity: 0.4,
      }),
    }),
    [],
  )

  useEffect(
    () => () => {
      disposeAll([...geometries.conifers, ...geometries.shrubs])
      disposeAll(Object.values(materials))
    },
    [geometries, materials],
  )

  const density = settings.scatterDensity

  // Split each species' placements across its geometry variants, so a
  // hillside is not one silhouette repeated.
  const coniferGroups = useMemo(() => {
    const all = CONIFER_RULES.flatMap((rule) => scatterSpecies(rule, density))
    return splitAcross(all, geometries.conifers.length)
  }, [density, geometries.conifers.length])

  const shrubGroups = useMemo(() => {
    const all = SHRUB_RULES.flatMap((rule) => scatterSpecies(rule, density))
    return splitAcross(all, geometries.shrubs.length)
  }, [density, geometries.shrubs.length])

  return (
    <group name="alpine-vegetation">
      {coniferGroups.map((group, index) => (
        <InstancedSpecies
          key={`conifer-${index}`}
          geometry={geometries.conifers[index]}
          material={materials.conifer}
          placements={group}
          // Trees start 200 m out, far outside the 55 m shadow camera.
          castShadow={false}
        />
      ))}
      {shrubGroups.map((group, index) => (
        <InstancedSpecies
          key={`shrub-${index}`}
          geometry={geometries.shrubs[index]}
          material={materials.shrub}
          placements={group}
          castShadow={settings.detailShadows}
        />
      ))}
    </group>
  )
}

function splitAcross(items: Placement[], buckets: number): Placement[][] {
  const out: Placement[][] = Array.from({ length: buckets }, () => [])
  items.forEach((item, index) => out[index % buckets].push(item))
  return out
}
