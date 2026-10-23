/**
 * Composes the three independent halves of the character.
 *
 *   CharacterController  physics capsule, movement, grounding   (writes state)
 *   CharacterModel       visible body and gait                  (reads state)
 *   FollowCamera         orbit boom and framing                 (reads + writes angles)
 *
 * Nothing but the shared `CharacterRuntime` object passes between them. That
 * is what lets the model be replaced with an animated GLTF, or the camera with
 * a cinematic rig, without touching movement.
 */
import { useMemo } from 'react'
import { CharacterController } from './CharacterController'
import { CharacterModel } from './CharacterModel'
import { FollowCamera } from './FollowCamera'
import { createCharacterRuntime, type CharacterRuntime } from './characterRuntime'
import type { InputManager } from '@/game/systems/InputManager'

interface Props {
  input: InputManager
  /** False while paused, in darshan mode, or reading the info panel. */
  active: boolean
  /** Lets the scene read the character's live state (for interaction checks). */
  onRuntime?: (runtime: CharacterRuntime) => void
}

export function Player({ input, active, onRuntime }: Props) {
  const runtime = useMemo(() => {
    const created = createCharacterRuntime()
    onRuntime?.(created)
    return created
    // Intentionally created once; `onRuntime` is only a handle-out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <group name="player">
      <CharacterController runtime={runtime} input={input} active={active} />
      <CharacterModel runtime={runtime} />
      <FollowCamera runtime={runtime} input={input} active={active} />
    </group>
  )
}
