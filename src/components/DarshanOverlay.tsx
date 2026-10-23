/**
 * The overlay shown while the scripted darshan camera has control.
 *
 * Letterbox bars are doing real work here: they tell the player at a glance
 * that their input is suspended, which is otherwise an unexplained loss of
 * control.
 */
import { useGameStore } from '@/store/gameStore'

export function DarshanOverlay() {
  const exitDarshan = useGameStore((state) => state.exitDarshan)

  return (
    <div className="darshan">
      <div className="darshan__bar darshan__bar--top" />
      <div className="darshan__bar darshan__bar--bottom" />

      <div className="darshan__caption">
        <h3>Darshan</h3>
        <p>The exterior view from the courtyard, as a visitor would stand</p>
      </div>

      <div className="darshan__exit">
        <button className="button button--ghost" onClick={exitDarshan}>
          Return to the courtyard &middot; Esc
        </button>
      </div>
    </div>
  )
}
