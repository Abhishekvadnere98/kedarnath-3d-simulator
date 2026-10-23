/**
 * Pause menu and graphics settings.
 *
 * Changing quality re-runs the geometry builders that depend on it (terrain
 * resolution, scatter density) and resizes the shadow map, so it is offered
 * here rather than mid-play: the rebuild costs a visible hitch.
 */
import type { QualityLevel } from '@/types/game'
import { useGameStore } from '@/store/gameStore'

const QUALITY_OPTIONS: Array<{ value: QualityLevel; label: string }> = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
]

export function PauseMenu() {
  const resume = useGameStore((state) => state.resume)
  const returnToMenu = useGameStore((state) => state.returnToMenu)
  const quality = useGameStore((state) => state.quality)
  const setQuality = useGameStore((state) => state.setQuality)

  return (
    <div className="scrim">
      <div className="panel pause" role="dialog" aria-modal="true" aria-label="Paused">
        <p className="eyebrow">Paused</p>
        <h2 className="display-title panel__title">Kedarnath</h2>

        <div className="pause__actions">
          <button className="button button--primary" onClick={resume} autoFocus>
            Resume
          </button>
          <button className="button" onClick={returnToMenu}>
            Return to title
          </button>
        </div>

        <div className="pause__settings">
          <div>
            <p className="setting__label">Graphics quality</p>
            <div className="segmented">
              {QUALITY_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  data-active={quality === option.value}
                  onClick={() => setQuality(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
