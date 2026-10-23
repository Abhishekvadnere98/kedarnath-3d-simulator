/**
 * The movement crib sheet.
 *
 * Collapsible, and collapsed by default after the first visit in this session:
 * it is useful for about thirty seconds and then it is clutter on top of the
 * thing the player came to look at.
 */
import { useState } from 'react'

interface Row {
  keys: string[]
  label: string
}

const ROWS: Row[] = [
  { keys: ['W', 'A', 'S', 'D'], label: 'Move' },
  { keys: ['Shift'], label: 'Sprint' },
  { keys: ['Mouse'], label: 'Look around' },
  { keys: ['Wheel'], label: 'Zoom' },
  { keys: ['E'], label: 'Interact' },
  { keys: ['Esc'], label: 'Pause' },
]

export function ControlsGuide() {
  const [open, setOpen] = useState(true)

  return (
    <div className={`controls${open ? '' : ' controls--collapsed'}`}>
      <div className="controls__header">
        <span className="eyebrow">Controls</span>
        <button
          className="controls__toggle"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-label={open ? 'Hide controls' : 'Show controls'}
        >
          {open ? '–' : '+'}
        </button>
      </div>

      {open && (
        <div className="controls__rows">
          {ROWS.map((row) => (
            <div className="controls__row" key={row.label}>
              <span className="controls__keys">
                {row.keys.map((key) => (
                  <kbd className="hud__key" key={key}>
                    {key}
                  </kbd>
                ))}
              </span>
              <span>{row.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
