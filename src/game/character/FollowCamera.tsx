/**
 * Third-person orbit camera.
 *
 * Owns the orbit angles (the controller reads `cameraYaw` to resolve WASD into
 * world space) and nothing else. Three behaviours are worth calling out:
 *
 * - **Occlusion.** Before committing, the camera casts a ray from the
 *   character outward along its own boom and pulls in to the first hit. Static
 *   bodies only - the player's own capsule is excluded, or the camera would
 *   jam against the character's shoulders.
 * - **Asymmetric smoothing.** Pulling in happens almost instantly; pushing
 *   back out is eased. The reverse feels like the camera is lagging through
 *   walls.
 * - **Framing.** The look target sits at chest height and is nudged forward
 *   along the view direction, so the character sits slightly low in frame and
 *   the temple occupies the space above them.
 */
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import * as THREE from 'three'
import { WORLD } from '@/game/config'
import type { InputManager } from '@/game/systems/InputManager'
import { FRAME_PRIORITY } from '@/game/systems/framePriority'
import { devFlags } from '@/game/systems/devHandle'
import { cameraBoomOffset, type CharacterRuntime } from './characterRuntime'

interface Props {
  runtime: CharacterRuntime
  input: InputManager
  /** False while a menu is open or a scripted camera has control. */
  active: boolean
}

export function FollowCamera({ runtime, input, active }: Props) {
  const camera = useThree((state) => state.camera)
  const { world, rapier } = useRapier()

  const scratch = useRef({
    target: new THREE.Vector3(),
    desired: new THREE.Vector3(),
    offset: new THREE.Vector3(),
    direction: new THREE.Vector3(),
    smoothed: new THREE.Vector3(),
    lookAt: new THREE.Vector3(),
    currentBoom: WORLD.camera.distance,
  })

  // Snap the camera into place on mount so the first frame is already framed.
  useEffect(() => {
    const s = scratch.current
    s.target.copy(runtime.position).add(new THREE.Vector3(0, WORLD.camera.heightOffset, 0))
    cameraBoomOffset(runtime.cameraYaw, runtime.cameraPitch, runtime.cameraDistance, s.offset)
    s.smoothed.copy(s.target).add(s.offset)
    camera.position.copy(s.smoothed)
    camera.lookAt(s.target)
  }, [camera, runtime])

  useFrame((_, rawDelta) => {
    if (runtime.cameraScripted || devFlags.freeCamera) return

    const delta = Math.min(rawDelta, 1 / 20)
    const s = scratch.current
    const config = WORLD.camera

    // ---- Orbit input -----------------------------------------------------
    if (active && input.pointerLocked) {
      const mouse = input.consumeMouseDelta()
      runtime.cameraYaw -= mouse.x * config.mouseSensitivity
      runtime.cameraPitch = THREE.MathUtils.clamp(
        runtime.cameraPitch + mouse.y * config.mouseSensitivity,
        config.pitchMin,
        config.pitchMax,
      )
    } else {
      input.consumeMouseDelta()
    }

    if (active) {
      const wheel = input.consumeWheel()
      if (wheel !== 0) {
        runtime.cameraDistance = THREE.MathUtils.clamp(
          runtime.cameraDistance + (wheel / 100) * config.zoomSpeed,
          config.minDistance,
          config.maxDistance,
        )
      }
    } else {
      input.consumeWheel()
    }

    // ---- Target ----------------------------------------------------------
    s.target.copy(runtime.position)
    s.target.y += config.heightOffset

    // ---- Boom length, shortened by anything in the way --------------------
    cameraBoomOffset(runtime.cameraYaw, runtime.cameraPitch, runtime.cameraDistance, s.offset)
    s.direction.copy(s.offset).normalize()

    let boom = runtime.cameraDistance
    try {
      const ray = new rapier.Ray(
        { x: s.target.x, y: s.target.y, z: s.target.z },
        { x: s.direction.x, y: s.direction.y, z: s.direction.z },
      )
      const hit = world.castRay(
        ray,
        runtime.cameraDistance + config.collisionPadding,
        true,
        rapier.QueryFilterFlags.EXCLUDE_DYNAMIC,
      )
      if (hit) boom = Math.max(config.minDistance * 0.55, hit.timeOfImpact - config.collisionPadding)
    } catch {
      // Query unavailable: fall back to the unoccluded boom rather than
      // dropping the camera to the floor.
      boom = runtime.cameraDistance
    }

    // Snap inward, ease outward.
    const rate = boom < s.currentBoom ? 28 : 5
    s.currentBoom += (boom - s.currentBoom) * (1 - Math.exp(-rate * delta))

    s.desired.copy(s.target).addScaledVector(s.direction, s.currentBoom)

    // ---- Position smoothing ----------------------------------------------
    // Half-life formulation: frame-rate independent, unlike a raw lerp alpha.
    const alpha = 1 - Math.pow(2, -delta / config.smoothing)
    s.smoothed.lerp(s.desired, alpha)
    camera.position.copy(s.smoothed)

    // Nudge the look point forward so the character sits low in frame and the
    // temple fills the space above.
    s.lookAt.copy(s.target).addScaledVector(s.direction, -1.1)
    camera.lookAt(s.lookAt)
  }, FRAME_PRIORITY.camera)

  return null
}
