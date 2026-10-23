/**
 * Scripted camera moves: the opening establishing shot and darshan mode.
 *
 * While a scripted shot is running the director sets `runtime.cameraScripted`,
 * which makes `FollowCamera` stand down entirely rather than fight it. On the
 * way back it does not simply release control - it eases toward the exact pose
 * the follow camera would have chosen and only hands over once it is close,
 * so there is no snap at the handover.
 *
 * Transitions use an ease-in-out curve rather than a linear lerp: a constant
 * velocity push-in reads as a machine move, an eased one reads as a camera
 * operator.
 */
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { DARSHAN_VIEW, WORLD } from '@/game/config'
import { cameraBoomOffset, type CharacterRuntime } from '@/game/character/characterRuntime'
import { FRAME_PRIORITY } from './framePriority'
import { devFlags } from './devHandle'

export type CameraMode = 'player' | 'intro' | 'darshan'

interface Props {
  /**
   * Passed as a ref, not a value: the runtime object is created during the
   * player's render and assigned to the ref, which does not re-render this
   * component. Reading it at effect time - after the whole tree has
   * rendered - is what guarantees it is there.
   */
  runtimeRef: React.RefObject<CharacterRuntime | null>
  mode: CameraMode
  /** Called when the intro flight finishes, to hand control to the player. */
  onIntroComplete?: () => void
}

const INTRO_DURATION = 4.2
const DARSHAN_DURATION = 1.5
const RETURN_DURATION = 1.1

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

export function CameraDirector({ runtimeRef, mode, onIntroComplete }: Props) {
  const camera = useThree((state) => state.camera)

  const state = useRef({
    /** 'idle' means the follow camera owns the view. */
    phase: 'idle' as 'idle' | 'intro' | 'toDarshan' | 'holdDarshan' | 'returning',
    elapsed: 0,
    fromPosition: new THREE.Vector3(),
    fromLookAt: new THREE.Vector3(),
    toPosition: new THREE.Vector3(),
    toLookAt: new THREE.Vector3(),
    // Annotated: WORLD is `as const`, so these would otherwise infer the
    // literal type of the default FOV and reject any other value.
    fromFov: WORLD.camera.fov as number,
    toFov: WORLD.camera.fov as number,
    lookAt: new THREE.Vector3(),
    boom: new THREE.Vector3(),
    followTarget: new THREE.Vector3(),
    followPosition: new THREE.Vector3(),
  })

  // Capture the current pose and start a new move whenever the mode changes.
  useEffect(() => {
    const runtime = runtimeRef.current
    if (!runtime) return
    const s = state.current
    s.elapsed = 0
    s.fromPosition.copy(camera.position)
    s.fromLookAt.copy(s.lookAt.lengthSq() > 0 ? s.lookAt : runtime.position)
    s.fromFov = (camera as THREE.PerspectiveCamera).fov

    if (mode === 'intro') {
      s.phase = 'intro'
      runtime.cameraScripted = true
      // Start wide on the whole building, then settle behind the player.
      camera.position.set(...WORLD.establishingShot.position)
      s.fromPosition.set(...WORLD.establishingShot.position)
      s.fromLookAt.set(...WORLD.establishingShot.lookAt)
      s.fromFov = 42
      s.toFov = WORLD.camera.fov
      return
    }

    if (mode === 'darshan') {
      s.phase = 'toDarshan'
      runtime.cameraScripted = true
      s.toPosition.set(...DARSHAN_VIEW.position)
      s.toLookAt.set(...DARSHAN_VIEW.lookAt)
      s.toFov = DARSHAN_VIEW.fov
      return
    }

    // Back to player control.
    if (s.phase !== 'idle') {
      s.phase = 'returning'
      s.toFov = WORLD.camera.fov
    }
  }, [mode, runtimeRef, camera])

  useFrame((_, rawDelta) => {
    const runtime = runtimeRef.current
    if (!runtime || devFlags.freeCamera) return
    const s = state.current
    if (s.phase === 'idle') return

    const delta = Math.min(rawDelta, 1 / 20)
    const perspective = camera as THREE.PerspectiveCamera

    // Darshan is a static hold: nothing to interpolate until the player
    // leaves it, so park the camera and skip the rest of the work.
    if (s.phase === 'holdDarshan') {
      camera.position.copy(s.toPosition)
      camera.lookAt(s.lookAt)
      return
    }

    // The follow camera's ideal pose, recomputed each frame because the
    // player is still settling under gravity during the intro.
    s.followTarget.copy(runtime.position)
    s.followTarget.y += WORLD.camera.heightOffset
    cameraBoomOffset(runtime.cameraYaw, runtime.cameraPitch, runtime.cameraDistance, s.boom)
    s.followPosition.copy(s.followTarget).add(s.boom)

    if (s.phase === 'intro' || s.phase === 'returning') {
      s.toPosition.copy(s.followPosition)
      s.toLookAt.copy(s.followTarget)
    }

    const duration =
      s.phase === 'intro' ? INTRO_DURATION : s.phase === 'toDarshan' ? DARSHAN_DURATION : RETURN_DURATION

    s.elapsed += delta
    const t = Math.min(1, s.elapsed / duration)
    const eased = easeInOut(t)

    camera.position.lerpVectors(s.fromPosition, s.toPosition, eased)
    s.lookAt.lerpVectors(s.fromLookAt, s.toLookAt, eased)
    camera.lookAt(s.lookAt)

    const fov = THREE.MathUtils.lerp(s.fromFov, s.toFov, eased)
    if (Math.abs(perspective.fov - fov) > 0.01) {
      perspective.fov = fov
      perspective.updateProjectionMatrix()
    }

    if (t >= 1) {
      if (s.phase === 'toDarshan') {
        s.phase = 'holdDarshan'
      } else {
        // Intro and return both end by handing the view back.
        const wasIntro = s.phase === 'intro'
        s.phase = 'idle'
        runtime.cameraScripted = false
        if (wasIntro) onIntroComplete?.()
      }
    }
  }, FRAME_PRIORITY.director)

  return null
}
