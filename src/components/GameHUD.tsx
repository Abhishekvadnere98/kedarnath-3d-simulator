/**
 * In-game heads-up display.
 *
 * Four elements and no more: where you are, what you can do right now, the
 * controls, and a way out. No stat cards, no minimap, no decorative frames -
 * the 3D view is the content, and everything here is a thin border around it.
 *
 * Subscriptions are narrow on purpose. The contextual prompt is the only part
 * that changes during play, and the store only publishes a change when the
 * player actually crosses an interaction threshold.
 */
import { useGameStore } from '@/store/gameStore'
import { ControlsGuide } from './ControlsGuide'

export function GameHUD() {
  const nearTarget = useGameStore((state) => state.nearTarget)
  const pointerLocked = useGameStore((state) => state.pointerLocked)
  const pause = useGameStore((state) => state.pause)
  const audioEnabled = useGameStore((state) => state.audioEnabled)
  const toggleAudio = useGameStore((state) => state.toggleAudio)

  return (
    <div className="overlay">
      <div className="hud__location">
        <p className="hud__location-name">Kedarnath Temple</p>
        <p className="hud__location-sub">Rudraprayag &middot; Uttarakhand</p>
      </div>

      <div className="hud__actions">
        <button
          className="button button--icon"
          onClick={toggleAudio}
          aria-pressed={audioEnabled}
          title="Ambient sound is not implemented in this phase"
          disabled
        >
          {audioEnabled ? 'Sound on' : 'Sound off'}
        </button>
        <button className="button button--icon" onClick={pause}>
          Menu
        </button>
      </div>

      {/* Shown until the player clicks to capture the mouse. */}
      {!pointerLocked && (
        <div className="hud__hint">
          Click anywhere to look around
          <br />
          <span style={{ color: 'var(--text-faint)', fontSize: 12 }}>
            Press Esc at any time to release the cursor
          </span>
        </div>
      )}

      <ControlsGuide />

      {nearTarget && pointerLocked && (
        <div className="hud__prompt">
          <kbd className="hud__key">E</kbd>
          <span className="hud__prompt-label">{nearTarget.label}</span>
        </div>
      )}
    </div>
  )
}
