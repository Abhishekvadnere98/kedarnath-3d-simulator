/**
 * Loading screen and asset builder.
 *
 * Every texture in the project is rasterised on the CPU, and each pass blocks
 * the main thread for a few hundred milliseconds. Running them back to back
 * would freeze the page with no feedback, so this component walks the build
 * list **one step per animation frame**, letting the browser paint the
 * progress bar between passes.
 *
 * Geometry is built later, when the scene mounts; the bar reserves its last
 * stretch for that and completes when the renderer signals its first frame.
 */
import { useEffect, useRef, useState } from 'react'
import { TEXTURE_STEPS } from '@/utils/textures'
import { useGameStore } from '@/store/gameStore'

interface Props {
  /** Fired once every texture has been generated. */
  onTexturesReady: () => void
  /** Drives the fade-out once the scene has rendered. */
  dismissing: boolean
}

export function LoadingScreen({ onTexturesReady, dismissing }: Props) {
  const setLoadProgress = useGameStore((state) => state.setLoadProgress)
  const progress = useGameStore((state) => state.loadProgress)
  const [label, setLabel] = useState(TEXTURE_STEPS[0]?.label ?? 'Preparing')
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true

    let index = 0
    let frame = 0
    let cancelled = false

    const step = () => {
      if (cancelled) return
      if (index >= TEXTURE_STEPS.length) {
        setLabel('Raising the temple')
        setLoadProgress(0.78)
        onTexturesReady()
        return
      }

      const current = TEXTURE_STEPS[index]
      setLabel(current.label)

      // One frame to paint the new label, then the blocking build on the next.
      frame = requestAnimationFrame(() => {
        if (cancelled) return
        current.build()
        index += 1
        setLoadProgress((index / TEXTURE_STEPS.length) * 0.72)
        frame = requestAnimationFrame(step)
      })
    }

    frame = requestAnimationFrame(step)
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
    }
  }, [onTexturesReady, setLoadProgress])

  return (
    <div className={`loading${dismissing ? ' loading--out' : ''}`}>
      <div className="loading__inner">
        <p className="display-title loading__title">Kedarnath</p>
        <div className="loading__bar">
          <div className="loading__fill" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
        <p className="loading__step">{label}&hellip;</p>
      </div>
    </div>
  )
}
