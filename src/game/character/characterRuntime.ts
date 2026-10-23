/**
 * The mutable per-frame state shared between the character's three systems.
 *
 * The controller writes position, velocity and grounding; the model reads
 * them to place and animate the body; the camera reads position and writes
 * the orbit angles the controller needs to resolve movement into world space.
 *
 * It is a plain mutable object passed by reference, never React state. That is
 * the whole reason the character can run at 60 fps without the React tree
 * re-rendering once: nothing here crosses into the DOM.
 */
import * as THREE from 'three'
import { WORLD } from '@/game/config'

export interface CharacterRuntime {
  /** Feet position in world space. */
  position: THREE.Vector3
  velocity: THREE.Vector3
  /** Horizontal speed in m/s, used to pick and drive the gait. */
  horizontalSpeed: number
  grounded: boolean
  /** Seconds since the character last touched the ground. */
  airTime: number
  /** Direction the body is facing, smoothed toward the travel direction. */
  modelYaw: number
  /** Orbit angles owned by the follow camera. */
  cameraYaw: number
  cameraPitch: number
  cameraDistance: number
  /** Set by the scene while a scripted camera (darshan) has control. */
  cameraScripted: boolean
}

export function createCharacterRuntime(): CharacterRuntime {
  return {
    position: new THREE.Vector3(...WORLD.player.spawn),
    velocity: new THREE.Vector3(),
    horizontalSpeed: 0,
    grounded: false,
    airTime: 0,
    // The camera looks at the character's back, so the body faces the
    // opposite way from the boom. See `sphericalOffset` in FollowCamera.
    modelYaw: WORLD.player.spawnYaw + Math.PI,
    cameraYaw: WORLD.player.spawnYaw,
    cameraPitch: 0.12,
    cameraDistance: WORLD.camera.distance,
    cameraScripted: false,
  }
}

/**
 * Boom offset from the look target, shared by the follow camera and the
 * cinematic director so a scripted shot can hand control back to exactly the
 * pose the follow camera would have chosen.
 *
 * Yaw 0 puts the camera behind a character looking down -Z, which matches the
 * controller's convention that forward input maps to -Z rotated by yaw.
 */
export function cameraBoomOffset(
  yaw: number,
  pitch: number,
  distance: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const horizontal = Math.cos(pitch) * distance
  return out.set(Math.sin(yaw) * horizontal, Math.sin(pitch) * distance, Math.cos(yaw) * horizontal)
}
