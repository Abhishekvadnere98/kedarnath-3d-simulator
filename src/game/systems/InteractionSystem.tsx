/**
 * Proximity detection for interaction hotspots.
 *
 * Runs every frame but writes to the store almost never: `setNearTarget`
 * compares ids and bails when nothing changed, so the HUD re-renders only
 * when the player actually crosses a threshold. This is the one place the 3D
 * loop is allowed to touch React state, and it is guarded accordingly.
 *
 * Horizontal distance only - the player standing on the plinth terrace above
 * the entrance should still be "at" it.
 */
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { INTERACTIONS } from '@/game/config'
import { useGameStore } from '@/store/gameStore'
import type { CharacterRuntime } from '@/game/character/characterRuntime'
import type { InteractionTarget } from '@/types/game'

interface Props {
  runtimeRef: React.RefObject<CharacterRuntime | null>
  /** Suspended while paused or in darshan mode. */
  active: boolean
}

export function InteractionSystem({ runtimeRef, active }: Props) {
  const setNearTarget = useGameStore((state) => state.setNearTarget)
  const accumulator = useRef(0)

  useFrame((_, delta) => {
    const runtime = runtimeRef.current
    if (!runtime) return

    if (!active) {
      setNearTarget(null)
      return
    }

    // Ten checks a second is far more than enough for a walking player.
    accumulator.current += delta
    if (accumulator.current < 0.1) return
    accumulator.current = 0

    let best: InteractionTarget | null = null
    let bestDistance = Infinity

    for (const target of INTERACTIONS) {
      const dx = runtime.position.x - target.position[0]
      const dz = runtime.position.z - target.position[2]
      const distance = Math.hypot(dx, dz)
      if (distance <= target.radius && distance < bestDistance) {
        best = target
        bestDistance = distance
      }
    }

    setNearTarget(best)
  })

  return null
}
