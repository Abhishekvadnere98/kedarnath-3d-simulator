/**
 * The title screen.
 *
 * Shown before anything 3D is created, so the first paint is instant and the
 * WebGL context is not built until the visitor asks for it. The ridgeline
 * behind the title is pure CSS - no image, nothing to load.
 */
import { useGameStore } from '@/store/gameStore'

export function StartScreen() {
  const enterGame = useGameStore((state) => state.enterGame)

  return (
    <div className="start">
      <div className="start__ridge" aria-hidden="true" />
      <div className="start__content">
        <p className="eyebrow">Garhwal Himalaya &middot; 3,583 m</p>
        <h1 className="display-title start__title">Kedarnath Yatra</h1>
        <div className="start__rule" />
        <p className="start__subtitle">Experience the Sacred Himalayas.</p>

        <button className="button button--primary" onClick={enterGame} autoFocus>
          Enter Temple Grounds
        </button>

        <p className="start__note">
          Walk the courtyard with <strong>W A S D</strong>, look around with the mouse,
          and press <strong>E</strong> at the entrance.
          <br />
          Best on a desktop browser with a keyboard and mouse.
        </p>
      </div>
    </div>
  )
}
