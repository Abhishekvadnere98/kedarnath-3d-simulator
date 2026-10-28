/**
 * Physics-side character controller.
 *
 * Owns a capsule rigid body and nothing visual. The model is a separate
 * component that reads this one's output, so swapping in an animated GLTF
 * later touches no movement code.
 *
 * Implementation notes:
 *
 * - The body is **dynamic with locked rotations**, and horizontal velocity is
 *   overwritten each frame while vertical velocity is left to gravity. That
 *   gives arcade-tight control without giving up real collision response -
 *   the solver still resolves the capsule out of walls, so the player cannot
 *   tunnel into the temple.
 * - Friction on the capsule is zero. With velocity driven directly, friction
 *   only ever causes the player to stick to walls they brush against.
 * - Grounding comes from a short downward ray that excludes the player's own
 *   body. Velocity-based checks misfire on the stair ramp. It gates air
 *   control and drives the model's stance; there is no jump (see
 *   InputManager for why).
 */
import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CapsuleCollider, RigidBody, useRapier, type RapierRigidBody } from '@react-three/rapier'
import * as THREE from 'three'
import { WORLD } from '@/game/config'
import type { InputManager } from '@/game/systems/InputManager'
import { exposeForTesting } from '@/game/systems/devHandle'
import { FRAME_PRIORITY } from '@/game/systems/framePriority'
import { riverCenterX, riverHalfWidth, riverStrength } from '@/game/models/river/riverPath'
import type { CharacterRuntime } from './characterRuntime'

const UP = new THREE.Vector3(0, 1, 0)

interface Props {
  runtime: CharacterRuntime
  input: InputManager
  /** Movement is suspended while the game is paused or in darshan mode. */
  active: boolean
}

export function CharacterController({ runtime, input, active }: Props) {
  const bodyRef = useRef<RapierRigidBody>(null)
  const { world, rapier } = useRapier()

  // Scratch vectors, allocated once. Allocating inside useFrame would churn
  // the GC sixty times a second.
  const scratch = useRef({
    desired: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    rayOrigin: new rapier.Vector3(0, 0, 0),
    rayDir: new rapier.Vector3(0, -1, 0),
  })

  useEffect(() => {
    const body = bodyRef.current
    if (!body) return
    const [x, y, z] = WORLD.player.spawn
    body.setTranslation({ x, y, z }, true)
    body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    exposeForTesting('runtime', runtime)
    exposeForTesting('body', body)
  }, [runtime])

  useFrame((_, rawDelta) => {
    const body = bodyRef.current
    if (!body) return

    // Clamp: a long tab-switch produces a huge delta that would teleport the
    // player through geometry on the first frame back.
    const delta = Math.min(rawDelta, 1 / 20)
    const { desired, velocity } = scratch.current
    const config = WORLD.player

    const translation = body.translation()
    runtime.position.set(translation.x, translation.y - (config.radius + config.halfHeight), translation.z)

    const linvel = body.linvel()
    velocity.set(linvel.x, linvel.y, linvel.z)

    // ---- Grounding -----------------------------------------------------
    const grounded = castGround(translation)
    runtime.grounded = grounded
    runtime.airTime = grounded ? 0 : runtime.airTime + delta

    // ---- Horizontal movement -------------------------------------------
    let targetX = 0
    let targetZ = 0

    if (active) {
      const axes = input.getAxes()
      desired.set(axes.strafe, 0, -axes.forward)
      if (desired.lengthSq() > 0) {
        desired.normalize().applyAxisAngle(UP, runtime.cameraYaw)
        const speed = input.isSprinting() ? config.runSpeed : config.walkSpeed
        targetX = desired.x * speed
        targetZ = desired.z * speed
      }
    }

    // Converge on the target rather than snapping, so starts and stops have
    // a little weight to them. Airborne control is deliberately reduced.
    const responsiveness = grounded ? config.acceleration : config.acceleration * 0.25
    const blend = 1 - Math.exp(-responsiveness * delta)
    velocity.x += (targetX - velocity.x) * blend
    velocity.z += (targetZ - velocity.z) * blend

    // Hold the body down while grounded. Without a jump there is never a
    // reason to rise, and clamping stops the capsule from launching off the
    // top of the stair ramp when it is taken at a sprint.
    if (grounded && velocity.y > 0) velocity.y = 0

    // ---- Soft boundary ---------------------------------------------------
    // The balustrade stops the player physically; this is a backstop in case
    // they find a way past it (or a later phase removes the railing).
    const [cx, , cz] = WORLD.courtyard.center
    const dx = translation.x - cx
    const dz = translation.z - cz
    const distance = Math.hypot(dx, dz)
    if (distance > WORLD.playableRadius) {
      const push = (distance - WORLD.playableRadius) * 6
      velocity.x -= (dx / distance) * push
      velocity.z -= (dz / distance) * push
    }

    // ---- Keep out of the water -------------------------------------
    // There is no swimming, so the river is a boundary like any other.
    // Pushing on the lateral offset from the centreline rather than on a
    // fixed box means this follows the meander for free.
    if (riverStrength(translation.x, translation.z) > 0.15) {
      const bankOffset = riverHalfWidth(translation.z) + 2.2
      const fromCentre = translation.x - riverCenterX(translation.z)
      if (Math.abs(fromCentre) < bankOffset) {
        const push = (bankOffset - Math.abs(fromCentre)) * 7
        velocity.x += Math.sign(fromCentre || 1) * push
      }
    }

    body.setLinvel({ x: velocity.x, y: velocity.y, z: velocity.z }, true)

    runtime.velocity.copy(velocity)
    runtime.horizontalSpeed = Math.hypot(velocity.x, velocity.z)

    // ---- Facing ----------------------------------------------------------
    // Turn toward travel, not toward the camera: the character keeps its back
    // to you when running away and shows its side when strafing.
    if (runtime.horizontalSpeed > 0.35) {
      const targetYaw = Math.atan2(velocity.x, velocity.z)
      runtime.modelYaw = approachAngle(runtime.modelYaw, targetYaw, config.turnSpeed * delta)
    }
  }, FRAME_PRIORITY.controller)

  /**
   * Short ray from the capsule centre to just below its feet. `solid` is true
   * so a ray starting inside a collider still reports a hit.
   */
  function castGround(origin: { x: number; y: number; z: number }): boolean {
    const body = bodyRef.current
    if (!body) return false
    const config = WORLD.player
    const { rayOrigin, rayDir } = scratch.current
    rayOrigin.x = origin.x
    rayOrigin.y = origin.y
    rayOrigin.z = origin.z
    rayDir.x = 0
    rayDir.y = -1
    rayDir.z = 0

    try {
      const ray = new rapier.Ray(rayOrigin, rayDir)
      const reach = config.radius + config.halfHeight + 0.18
      const hit = world.castRay(ray, reach, true, undefined, undefined, undefined, body)
      if (hit) return true
    } catch {
      // Defensive: if the query API shifts under us, fall back to a velocity
      // heuristic rather than breaking movement entirely.
      const linvel = body.linvel()
      return Math.abs(linvel.y) < 0.35
    }
    return false
  }

  return (
    <RigidBody
      ref={bodyRef}
      name="player"
      colliders={false}
      type="dynamic"
      mass={70}
      lockRotations
      enabledRotations={[false, false, false]}
      linearDamping={0}
      angularDamping={0}
      ccd
      position={WORLD.player.spawn}
      canSleep={false}
    >
      <CapsuleCollider
        args={[WORLD.player.halfHeight, WORLD.player.radius]}
        friction={0}
        restitution={0}
      />
    </RigidBody>
  )
}

/** Rotate `current` toward `target` by at most `maxStep`, the short way round. */
function approachAngle(current: number, target: number, maxStep: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI
  if (diff < -Math.PI) diff += Math.PI * 2
  const step = THREE.MathUtils.clamp(diff, -maxStep, maxStep)
  return current + step
}
