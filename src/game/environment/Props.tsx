/**
 * Courtyard dressing: the Nandi shrine on the temple axis, iron lamp posts
 * along the processional route, a stone balustrade at the courtyard edge, and
 * a line of prayer flags.
 *
 * These objects are not decoration for its own sake. An empty paved square
 * gives the player nothing to judge distance or scale against; the lamp posts
 * in particular establish human height every few metres, which is what makes
 * the temple read as twenty metres tall rather than as an ambiguous grey mass.
 */
import { useEffect, useMemo } from 'react'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import * as THREE from 'three'
import { createBoxGeometry, disposeAll } from '@/utils/geometry'
import {
  brassMaterial,
  carvedStoneMaterial,
  darkStoneMaterial,
  ironMaterial,
  lampGlassMaterial,
} from '@/game/systems/materials'
import { createRng, range } from '@/utils/random'
import { WORLD } from '@/game/config'
import { TEMPLE } from '@/game/models/temple/templeConfig'
import { INTERACTIONS } from '@/game/config'

const NANDI = INTERACTIONS.find((target) => target.id === 'nandi')!

/**
 * Gate in the west balustrade.
 *
 * The player walks out through here to reach the river. Without it the
 * railing is a continuous collider and the wider playable radius buys
 * nothing.
 */
const WEST_GATE_Z = 10
const WEST_GATE_HALF = 5

export function Props() {
  return (
    <group name="courtyard-props">
      <NandiShrine />
      <LampPosts />
      <Balustrade />
      <PrayerFlagLine />
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * Nandi
 * ------------------------------------------------------------------ */

/**
 * A seated Nandi on a low plinth, facing the sanctum.
 *
 * Assembled from scaled primitives rather than sculpted: the silhouette - a
 * heavy recumbent bull with a pronounced shoulder hump and swept horns - is
 * what is recognisable at courtyard distance, and that reads correctly from
 * simple forms.
 */
function NandiShrine() {
  const geo = useMemo(
    () => ({
      plinth: createBoxGeometry(3.6, 0.78, 2.6, 1, 0.05, 811),
      cap: createBoxGeometry(3.9, 0.2, 2.9, 1, 0.05, 821),
      body: new THREE.SphereGeometry(1, 16, 12),
      leg: new THREE.CapsuleGeometry(0.19, 0.5, 4, 8),
      horn: new THREE.ConeGeometry(0.1, 0.62, 8),
      ear: new THREE.SphereGeometry(0.16, 8, 6),
      tail: new THREE.CapsuleGeometry(0.07, 0.8, 3, 6),
      bellRing: new THREE.TorusGeometry(0.3, 0.045, 6, 14),
    }),
    [],
  )

  useEffect(() => () => disposeAll(Object.values(geo)), [geo])

  const [x, , z] = NANDI.position
  const deckY = 0.78 + 0.2

  return (
    <group name="nandi-shrine" position={[x, 0, z]}>
      <mesh geometry={geo.plinth} material={carvedStoneMaterial()} position={[0, 0.39, 0]} castShadow receiveShadow />
      <mesh geometry={geo.cap} material={carvedStoneMaterial()} position={[0, 0.88, 0]} castShadow receiveShadow />

      {/* The bull faces -Z, toward the temple. */}
      <group position={[0, deckY, 0]} rotation={[0, Math.PI, 0]}>
        <mesh
          geometry={geo.body}
          material={darkStoneMaterial()}
          position={[0, 0.62, 0.05]}
          scale={[0.72, 0.58, 1.18]}
          castShadow
          receiveShadow
        />
        {/* Shoulder hump - the defining feature of a zebu bull. */}
        <mesh
          geometry={geo.body}
          material={darkStoneMaterial()}
          position={[0, 1.02, -0.35]}
          scale={[0.42, 0.34, 0.44]}
          castShadow
        />
        {/* Head and muzzle. */}
        <mesh
          geometry={geo.body}
          material={darkStoneMaterial()}
          position={[0, 0.92, -1.08]}
          scale={[0.34, 0.33, 0.42]}
          castShadow
        />
        <mesh
          geometry={geo.body}
          material={darkStoneMaterial()}
          position={[0, 0.76, -1.42]}
          scale={[0.21, 0.19, 0.24]}
          castShadow
        />
        {[-1, 1].map((side) => (
          <group key={`head-${side}`}>
            <mesh
              geometry={geo.horn}
              material={darkStoneMaterial()}
              position={[side * 0.26, 1.2, -1.02]}
              rotation={[0.3, 0, side * 0.9]}
              castShadow
            />
            <mesh
              geometry={geo.ear}
              material={darkStoneMaterial()}
              position={[side * 0.34, 1.02, -0.94]}
              scale={[1, 0.6, 1.4]}
              castShadow
            />
            {/* Folded forelegs, tucked under in the seated posture. */}
            <mesh
              geometry={geo.leg}
              material={darkStoneMaterial()}
              position={[side * 0.4, 0.22, -0.62]}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow
            />
            <mesh
              geometry={geo.leg}
              material={darkStoneMaterial()}
              position={[side * 0.46, 0.22, 0.6]}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow
            />
          </group>
        ))}
        <mesh
          geometry={geo.tail}
          material={darkStoneMaterial()}
          position={[0.3, 0.42, 0.95]}
          rotation={[0.5, 0, -0.3]}
          castShadow
        />
        {/* Brass neck ring - a small bright accent at eye level. */}
        <mesh
          geometry={geo.bellRing}
          material={brassMaterial()}
          position={[0, 0.88, -0.74]}
          rotation={[0.35, 0, 0]}
          castShadow
        />
      </group>

      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[1.95, 1.1, 1.45]} position={[0, 1.1, 0]} />
      </RigidBody>
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * Lamp posts
 * ------------------------------------------------------------------ */

function LampPosts() {
  const geo = useMemo(
    () => ({
      base: createBoxGeometry(0.52, 0.34, 0.52, 0.5, 0.05, 831),
      shaft: new THREE.CylinderGeometry(0.055, 0.085, 3.5, 8),
      arm: new THREE.CylinderGeometry(0.04, 0.04, 0.5, 6),
      housing: new THREE.CylinderGeometry(0.19, 0.12, 0.44, 6),
      hood: new THREE.ConeGeometry(0.26, 0.2, 6),
      glass: new THREE.SphereGeometry(0.14, 10, 8),
    }),
    [],
  )

  useEffect(() => () => disposeAll(Object.values(geo)), [geo])

  const positions = useMemo(() => {
    const fromZ = TEMPLE.steps.startZ + 3.5
    const toZ = WORLD.courtyard.center[2] + WORLD.courtyard.sizeZ / 2 - 8
    const count = 5
    const list: Array<[number, number, number]> = []
    for (const side of [-1, 1]) {
      for (let i = 0; i < count; i++) {
        const z = fromZ + (i * (toZ - fromZ)) / (count - 1)
        const spread = TEMPLE.steps.halfWidth + 4.4 + (z - fromZ) * 0.12
        list.push([side * spread, 0, z])
      }
    }
    return list
  }, [])

  return (
    <group name="lamp-posts">
      {positions.map((position, index) => (
        <group key={index} position={position}>
          <mesh geometry={geo.base} material={carvedStoneMaterial()} position={[0, 0.17, 0]} castShadow receiveShadow />
          <mesh geometry={geo.shaft} material={ironMaterial()} position={[0, 2.09, 0]} castShadow />
          <mesh geometry={geo.housing} material={ironMaterial()} position={[0, 4.0, 0]} castShadow />
          <mesh geometry={geo.hood} material={ironMaterial()} position={[0, 4.3, 0]} castShadow />
          <mesh geometry={geo.glass} material={lampGlassMaterial()} position={[0, 3.98, 0]} />
        </group>
      ))}

      <RigidBody type="fixed" colliders={false}>
        {positions.map((position, index) => (
          <CuboidCollider key={index} args={[0.3, 1.2, 0.3]} position={[position[0], 1.2, position[2]]} />
        ))}
      </RigidBody>
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * Balustrade
 * ------------------------------------------------------------------ */

/**
 * Stone posts and rails along the far edge of the paving.
 *
 * This is also the physical boundary of the playable area: the player meets a
 * wall they can see rather than an invisible one, which is the difference
 * between a world that ends and a world that is bounded.
 */
function Balustrade() {
  const geo = useMemo(
    () => ({
      post: createBoxGeometry(0.34, 1.15, 0.34, 0.6, 0.06, 841),
      cap: createBoxGeometry(0.46, 0.14, 0.46, 0.5, 0.05, 843),
      rail: createBoxGeometry(1.9, 0.16, 0.18, 0.8, 0.04, 847),
    }),
    [],
  )

  useEffect(() => () => disposeAll(Object.values(geo)), [geo])

  const { center, sizeX, sizeZ } = WORLD.courtyard
  const halfX = sizeX / 2 - 1.5
  const frontZ = center[2] + sizeZ / 2 - 3

  const segments = useMemo(() => {
    const list: Array<{ key: string; position: [number, number, number]; rotation: number }> = []
    const spacing = 2.1

    // Front run, with a gap on the axis for the player to pass through.
    const countFront = Math.floor((halfX * 2) / spacing)
    for (let i = 0; i <= countFront; i++) {
      const x = -halfX + i * ((halfX * 2) / countFront)
      if (Math.abs(x) < 5.5) continue
      list.push({ key: `f-${i}`, position: [x, 0, frontZ], rotation: 0 })
    }

    // Side runs, with a gate on the west side: the path down to the river
    // leaves the courtyard here, so the railing has to open for it.
    const backZ = center[2] - sizeZ / 2 + 4
    const countSide = Math.floor((frontZ - backZ) / spacing)
    for (const side of [-1, 1]) {
      for (let i = 0; i <= countSide; i++) {
        const z = backZ + i * ((frontZ - backZ) / countSide)
        if (side < 0 && Math.abs(z - WEST_GATE_Z) < WEST_GATE_HALF) continue
        list.push({ key: `s-${side}-${i}`, position: [side * halfX, 0, z], rotation: Math.PI / 2 })
      }
    }

    return list
  }, [halfX, frontZ, center])

  return (
    <group name="balustrade">
      {segments.map((segment) => (
        <group key={segment.key} position={segment.position} rotation={[0, segment.rotation, 0]}>
          <mesh geometry={geo.post} material={carvedStoneMaterial()} position={[0, 0.575, 0]} castShadow receiveShadow />
          <mesh geometry={geo.cap} material={carvedStoneMaterial()} position={[0, 1.22, 0]} castShadow />
          <mesh geometry={geo.rail} material={carvedStoneMaterial()} position={[1.05, 0.88, 0]} castShadow />
          <mesh geometry={geo.rail} material={carvedStoneMaterial()} position={[1.05, 0.38, 0]} castShadow />
        </group>
      ))}

      {/* Collision runs as a few long boxes rather than one per post. */}
      <RigidBody type="fixed" colliders={false} name="courtyard-boundary">
        <CuboidCollider args={[halfX - 5, 0.9, 0.4]} position={[-halfX / 2 - 2.75, 0.9, frontZ]} />
        <CuboidCollider args={[halfX - 5, 0.9, 0.4]} position={[halfX / 2 + 2.75, 0.9, frontZ]} />
        {/* East side is solid; the west side is split around the gate. */}
        <CuboidCollider
          args={[0.4, 0.9, sizeZ / 2 - 3.5]}
          position={[halfX, 0.9, center[2] - 0.5]}
        />
        {[-1, 1].map((half) => {
          const near = WEST_GATE_Z + half * WEST_GATE_HALF
          const far = half < 0 ? center[2] - sizeZ / 2 + 3.5 : frontZ
          const length = Math.abs(far - near) / 2
          if (length < 0.5) return null
          return (
            <CuboidCollider
              key={half}
              args={[0.4, 0.9, length]}
              position={[-halfX, 0.9, (near + far) / 2]}
            />
          )
        })}
        {/* Back edge, north of the Bhim Shila so the player can walk round it. */}
        <CuboidCollider args={[halfX, 1.2, 0.5]} position={[0, 1.2, center[2] - sizeZ / 2 - 9]} />
      </RigidBody>
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * Prayer flags
 * ------------------------------------------------------------------ */

/** A catenary of small flags strung between two poles beside the approach. */
function PrayerFlagLine() {
  const colors = useMemo(
    () => ['#d64040', '#e8e8e8', '#2f6fc0', '#2f9e52', '#e3b63a'].map((hex) => new THREE.Color(hex)),
    [],
  )

  const geo = useMemo(
    () => ({
      pole: new THREE.CylinderGeometry(0.06, 0.08, 5.2, 8),
      flag: new THREE.PlaneGeometry(0.38, 0.46),
      cord: new THREE.CylinderGeometry(0.012, 0.012, 1, 4),
    }),
    [],
  )

  const materials = useMemo(
    () =>
      colors.map(
        (color) =>
          new THREE.MeshStandardMaterial({
            color,
            roughness: 0.92,
            metalness: 0,
            side: THREE.DoubleSide,
          }),
      ),
    [colors],
  )

  useEffect(
    () => () => {
      disposeAll(Object.values(geo))
      disposeAll(materials)
    },
    [geo, materials],
  )

  const left = new THREE.Vector3(-21, 0, 34)
  const right = new THREE.Vector3(-4, 0, 41)
  const topY = 4.6
  const sag = 1.5

  const flags = useMemo(() => {
    const rng = createRng(2203)
    const count = 22
    const list: Array<{ position: [number, number, number]; rotation: [number, number, number]; material: number }> = []
    for (let i = 1; i < count; i++) {
      const t = i / count
      const x = left.x + (right.x - left.x) * t
      const z = left.z + (right.z - left.z) * t
      // Catenary approximated by a parabola - visually indistinguishable here.
      const y = topY - sag * 4 * t * (1 - t)
      list.push({
        position: [x, y - 0.26, z],
        rotation: [0, Math.atan2(right.x - left.x, right.z - left.z) + range(rng, -0.3, 0.3), range(rng, -0.12, 0.12)],
        material: i % materials.length,
      })
    }
    return list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [materials.length])

  const cordLength = left.distanceTo(right)

  return (
    <group name="prayer-flags">
      {[left, right].map((position, index) => (
        <mesh
          key={index}
          geometry={geo.pole}
          material={ironMaterial()}
          position={[position.x, 2.6, position.z]}
          castShadow
        />
      ))}
      <mesh
        geometry={geo.cord}
        material={ironMaterial()}
        position={[(left.x + right.x) / 2, topY - sag * 0.5, (left.z + right.z) / 2]}
        rotation={[Math.PI / 2, 0, Math.atan2(right.x - left.x, right.z - left.z)]}
        scale={[1, cordLength, 1]}
      />
      {flags.map((flag, index) => (
        <mesh
          key={index}
          geometry={geo.flag}
          material={materials[flag.material]}
          position={flag.position}
          rotation={flag.rotation}
          castShadow
        />
      ))}
    </group>
  )
}
