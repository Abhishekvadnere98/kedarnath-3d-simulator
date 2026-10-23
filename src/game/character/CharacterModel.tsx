/**
 * The visible pilgrim: a procedural humanoid with a hand-animated gait.
 *
 * Purely presentational. It reads the controller's runtime state and never
 * writes to it, and it holds no physics of its own - which is what makes it
 * replaceable. Dropping in an animated GLTF later means swapping this one
 * file for a `useGLTF` + `useAnimations` version that reads the same
 * `horizontalSpeed` and `grounded` fields to blend idle / walk / run.
 *
 * The gait itself is a layered sine rig: a stride phase integrated from
 * ground speed drives hip and shoulder swing in opposition, knees and elbows
 * bend on a phase-shifted half-wave, and the torso bobs at twice stride
 * frequency. Amplitudes scale with speed, so the walk becomes a run without
 * any blend logic.
 */
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { characterMaterials } from '@/game/systems/materials'
import { FRAME_PRIORITY } from '@/game/systems/framePriority'
import { WORLD } from '@/game/config'
import type { CharacterRuntime } from './characterRuntime'

interface Joints {
  root: THREE.Group | null
  body: THREE.Group | null
  torso: THREE.Group | null
  head: THREE.Group | null
  hipLeft: THREE.Group | null
  hipRight: THREE.Group | null
  kneeLeft: THREE.Group | null
  kneeRight: THREE.Group | null
  shoulderLeft: THREE.Group | null
  shoulderRight: THREE.Group | null
  elbowLeft: THREE.Group | null
  elbowRight: THREE.Group | null
}

export function CharacterModel({ runtime }: { runtime: CharacterRuntime }) {
  const joints = useRef<Joints>({
    root: null,
    body: null,
    torso: null,
    head: null,
    hipLeft: null,
    hipRight: null,
    kneeLeft: null,
    kneeRight: null,
    shoulderLeft: null,
    shoulderRight: null,
    elbowLeft: null,
    elbowRight: null,
  })

  const phase = useRef(0)
  const materials = characterMaterials()

  const geo = useMemo(
    () => ({
      torso: new THREE.CapsuleGeometry(0.17, 0.3, 6, 12),
      chest: new THREE.CapsuleGeometry(0.19, 0.16, 6, 12),
      head: new THREE.SphereGeometry(0.115, 14, 12),
      hair: new THREE.SphereGeometry(0.12, 14, 12),
      neck: new THREE.CylinderGeometry(0.055, 0.065, 0.09, 8),
      upperLeg: new THREE.CapsuleGeometry(0.085, 0.26, 4, 10),
      lowerLeg: new THREE.CapsuleGeometry(0.07, 0.26, 4, 10),
      foot: new THREE.BoxGeometry(0.11, 0.08, 0.26),
      upperArm: new THREE.CapsuleGeometry(0.062, 0.18, 4, 10),
      forearm: new THREE.CapsuleGeometry(0.052, 0.18, 4, 10),
      hand: new THREE.SphereGeometry(0.055, 8, 8),
      pack: new THREE.BoxGeometry(0.3, 0.42, 0.19),
      packLid: new THREE.BoxGeometry(0.28, 0.12, 0.17),
      strap: new THREE.BoxGeometry(0.05, 0.34, 0.04),
    }),
    [],
  )

  useEffect(
    () => () => {
      for (const geometry of Object.values(geo)) geometry.dispose()
    },
    [geo],
  )

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 1 / 20)
    const j = joints.current
    if (!j.root) return

    // ---- Place and face ------------------------------------------------
    j.root.position.copy(runtime.position)
    j.root.rotation.y = runtime.modelYaw

    const speed = runtime.horizontalSpeed
    const walkSpeed = WORLD.player.walkSpeed
    const moving = speed > 0.25

    // Stride frequency rises with speed but flattens out, as a real gait does.
    const strideRate = moving ? 2.0 + Math.min(speed / walkSpeed, 2.2) * 1.9 : 0
    phase.current += delta * strideRate * Math.PI
    if (phase.current > Math.PI * 1000) phase.current -= Math.PI * 1000

    const run = THREE.MathUtils.clamp((speed - walkSpeed * 0.9) / (WORLD.player.runSpeed - walkSpeed), 0, 1)
    const intensity = moving ? THREE.MathUtils.clamp(speed / walkSpeed, 0.25, 2.1) : 0
    const t = phase.current
    const swing = Math.sin(t)
    const swingOpposite = Math.sin(t + Math.PI)

    // ---- Airborne pose ---------------------------------------------------
    const air = runtime.grounded ? 0 : THREE.MathUtils.clamp(runtime.airTime * 4, 0, 1)

    // ---- Legs -------------------------------------------------------------
    const hipAmp = (0.52 + run * 0.28) * intensity
    const kneeAmp = (0.75 + run * 0.5) * intensity

    if (j.hipLeft && j.hipRight && j.kneeLeft && j.kneeRight) {
      j.hipLeft.rotation.x = swing * hipAmp - air * 0.9
      j.hipRight.rotation.x = swingOpposite * hipAmp - air * 0.35
      // Knees only bend one way; the half-wave keeps the shin from
      // hyperextending through the thigh.
      j.kneeLeft.rotation.x = Math.max(0, -Math.sin(t + 0.75)) * kneeAmp + air * 1.25
      j.kneeRight.rotation.x = Math.max(0, -Math.sin(t + Math.PI + 0.75)) * kneeAmp + air * 0.5
    }

    // ---- Arms -------------------------------------------------------------
    // Opposed to the legs, with a standing rest pose slightly away from body.
    const armAmp = (0.5 + run * 0.4) * intensity
    const idleSway = moving ? 0 : Math.sin(phase.current * 0.0 + performance.now() * 0.0009) * 0.035

    if (j.shoulderLeft && j.shoulderRight && j.elbowLeft && j.elbowRight) {
      j.shoulderLeft.rotation.x = swingOpposite * armAmp + idleSway - air * 0.7
      j.shoulderRight.rotation.x = swing * armAmp - idleSway - air * 0.7
      const elbowBase = 0.22 + run * 0.75
      j.elbowLeft.rotation.x = -(elbowBase + Math.max(0, swingOpposite) * 0.5 * intensity)
      j.elbowRight.rotation.x = -(elbowBase + Math.max(0, swing) * 0.5 * intensity)
    }

    // ---- Torso and head ---------------------------------------------------
    if (j.body) {
      // Vertical bob at twice stride frequency, plus a breathing idle.
      const bob = Math.abs(Math.sin(t)) * 0.035 * intensity
      const breathe = moving ? 0 : Math.sin(performance.now() * 0.0016) * 0.008
      j.body.position.y = bob + breathe
      j.body.rotation.z = Math.sin(t) * 0.035 * intensity
    }
    if (j.torso) {
      // Lean into the run.
      j.torso.rotation.x = run * 0.17 + intensity * 0.03
      j.torso.rotation.y = Math.sin(t) * 0.09 * intensity
    }
    if (j.head) {
      // Counter-rotate the head so it stays level while the shoulders twist.
      j.head.rotation.y = -Math.sin(t) * 0.05 * intensity
      j.head.rotation.x = -run * 0.12 + Math.sin(t * 2) * 0.02 * intensity
    }
  }, FRAME_PRIORITY.model)

  const m = materials

  return (
    <group ref={(node) => void (joints.current.root = node)} name="character">
      <group ref={(node) => void (joints.current.body = node)}>
        {/* ---- Legs ---- */}
        {([
          ['hipLeft', 'kneeLeft', -1],
          ['hipRight', 'kneeRight', 1],
        ] as Array<[keyof Joints, keyof Joints, number]>).map(([hipKey, kneeKey, side]) => (
          <group
            key={hipKey}
            position={[side * 0.105, 0.88, 0]}
            ref={(node) => void (joints.current[hipKey] = node)}
          >
            <mesh geometry={geo.upperLeg} material={m.trousers} position={[0, -0.21, 0]} castShadow />
            <group position={[0, -0.44, 0]} ref={(node) => void (joints.current[kneeKey] = node)}>
              <mesh geometry={geo.lowerLeg} material={m.trousers} position={[0, -0.2, 0]} castShadow />
              <mesh geometry={geo.foot} material={m.boots} position={[0, -0.4, 0.05]} castShadow />
            </group>
          </group>
        ))}

        {/* ---- Torso ---- */}
        <group position={[0, 0.88, 0]} ref={(node) => void (joints.current.torso = node)}>
          <mesh geometry={geo.torso} material={m.jacket} position={[0, 0.26, 0]} castShadow receiveShadow />
          <mesh geometry={geo.chest} material={m.jacket} position={[0, 0.47, 0]} castShadow />
          <mesh geometry={geo.neck} material={m.skin} position={[0, 0.6, 0]} castShadow />

          {/* ---- Head ---- */}
          <group position={[0, 0.72, 0]} ref={(node) => void (joints.current.head = node)}>
            <mesh geometry={geo.head} material={m.skin} castShadow />
            <mesh
              geometry={geo.hair}
              material={m.hair}
              position={[0, 0.025, -0.012]}
              scale={[1.02, 0.92, 1.03]}
              castShadow
            />
          </group>

          {/* ---- Arms ---- */}
          {([
            ['shoulderLeft', 'elbowLeft', -1],
            ['shoulderRight', 'elbowRight', 1],
          ] as Array<[keyof Joints, keyof Joints, number]>).map(([shoulderKey, elbowKey, side]) => (
            <group
              key={shoulderKey}
              position={[side * 0.21, 0.47, 0]}
              rotation={[0, 0, side * 0.09]}
              ref={(node) => void (joints.current[shoulderKey] = node)}
            >
              <mesh geometry={geo.upperArm} material={m.jacket} position={[0, -0.14, 0]} castShadow />
              <group position={[0, -0.29, 0]} ref={(node) => void (joints.current[elbowKey] = node)}>
                <mesh geometry={geo.forearm} material={m.jacket} position={[0, -0.13, 0]} castShadow />
                <mesh geometry={geo.hand} material={m.skin} position={[0, -0.27, 0]} castShadow />
              </group>
            </group>
          ))}

          {/* ---- Backpack ---- */}
          <mesh geometry={geo.pack} material={m.pack} position={[0, 0.33, -0.25]} castShadow receiveShadow />
          <mesh geometry={geo.packLid} material={m.pack} position={[0, 0.56, -0.24]} castShadow />
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              geometry={geo.strap}
              material={m.strap}
              position={[side * 0.13, 0.36, 0.1]}
              rotation={[0.08, 0, side * 0.05]}
              castShadow
            />
          ))}
        </group>
      </group>
    </group>
  )
}
