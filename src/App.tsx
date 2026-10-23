/**
 * Application shell.
 *
 * Owns the three things that cannot live inside the 3D tree: the phase
 * machine, the input manager, and the DOM element the pointer is locked to.
 *
 * Mount order matters. The WebGL context is not created until the visitor
 * presses "Enter Temple Grounds", and once created the scene stays mounted -
 * returning to the title leaves it rendering underneath, which gives the menu
 * a live background and avoids paying the geometry build a second time.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { KedarnathScene } from '@/game/KedarnathScene'
import { InputManager } from '@/game/systems/InputManager'
import { exposeForTesting } from '@/game/systems/devHandle'
import { DarshanOverlay } from '@/components/DarshanOverlay'
import { GameHUD } from '@/components/GameHUD'
import { LoadingScreen } from '@/components/LoadingScreen'
import { PauseMenu } from '@/components/PauseMenu'
import { StartScreen } from '@/components/StartScreen'
import { TempleInfoPanel } from '@/components/TempleInfoPanel'
import { WebGLFallback, detectWebGL } from '@/components/WebGLFallback'
import { useGameStore } from '@/store/gameStore'

export default function App() {
  const phase = useGameStore((state) => state.phase)
  const infoOpen = useGameStore((state) => state.infoOpen)
  const fatalError = useGameStore((state) => state.fatalError)
  const setFatalError = useGameStore((state) => state.setFatalError)
  const setPointerLocked = useGameStore((state) => state.setPointerLocked)
  const setPhase = useGameStore((state) => state.setPhase)

  const containerRef = useRef<HTMLDivElement>(null)
  const input = useMemo(() => new InputManager(), [])

  const [texturesReady, setTexturesReady] = useState(false)
  const [sceneReady, setSceneReady] = useState(false)
  /** Once true the scene stays mounted for the rest of the session. */
  const [hasEntered, setHasEntered] = useState(false)

  useEffect(() => exposeForTesting('store', useGameStore), [])

  // ---- WebGL probe -----------------------------------------------------
  useEffect(() => {
    if (!detectWebGL()) {
      setFatalError('Your browser or device reported no usable WebGL context.')
    }
  }, [setFatalError])

  // ---- Input wiring ----------------------------------------------------
  const handleInteract = useCallback(() => {
    const state = useGameStore.getState()
    if (state.phase !== 'playing') return
    if (state.infoOpen) {
      state.setInfoOpen(false)
      return
    }
    const target = state.nearTarget
    if (!target) return
    state.openInfo(target.id === 'nandi' ? 'nandi' : 'temple')
    // Reading is a cursor activity; hand the pointer back.
    input.exitPointerLock()
  }, [input])

  const handlePause = useCallback(() => {
    const state = useGameStore.getState()
    if (state.infoOpen) {
      state.setInfoOpen(false)
      return
    }
    switch (state.phase) {
      case 'darshan':
        state.exitDarshan()
        break
      case 'playing':
        state.pause()
        break
      case 'paused':
        state.resume()
        break
      default:
        break
    }
  }, [])

  useEffect(() => {
    const element = containerRef.current
    if (!element) return
    input.attach(element, {
      onInteract: handleInteract,
      onPause: handlePause,
      onPointerLockChange: setPointerLocked,
    })
    return () => input.detach()
  }, [input, handleInteract, handlePause, setPointerLocked])

  // Gameplay keys are inert while a panel or menu has focus.
  useEffect(() => {
    input.enabled = phase === 'playing' && !infoOpen
    if (!input.enabled) input.clearMotion()
  }, [input, phase, infoOpen])

  // ---- Loading handoff --------------------------------------------------
  useEffect(() => {
    if (phase === 'loading') setHasEntered(true)
  }, [phase])

  const handleTexturesReady = useCallback(() => setTexturesReady(true), [])
  const handleSceneReady = useCallback(() => setSceneReady(true), [])

  useEffect(() => {
    if (phase !== 'loading' || !sceneReady) return
    // A short hold at 100% so the bar does not vanish mid-fill.
    useGameStore.getState().setLoadProgress(1)
    const timer = window.setTimeout(() => setPhase('playing'), 500)
    return () => window.clearTimeout(timer)
  }, [phase, sceneReady, setPhase])

  if (fatalError) return <WebGLFallback message={fatalError} />

  const showScene = hasEntered && texturesReady

  return (
    <div className="app" ref={containerRef}>
      {showScene && (
        <div className="scene-layer">
          <KedarnathScene input={input} onReady={handleSceneReady} />
        </div>
      )}

      {phase === 'menu' && <StartScreen />}

      {phase === 'loading' && (
        <LoadingScreen onTexturesReady={handleTexturesReady} dismissing={sceneReady} />
      )}

      {(phase === 'playing' || phase === 'darshan') && !infoOpen && (
        <div className="overlay">{phase === 'playing' ? <GameHUD /> : <DarshanOverlay />}</div>
      )}

      {infoOpen && (
        <div className="overlay overlay--blocking">
          <TempleInfoPanel />
        </div>
      )}

      {phase === 'paused' && (
        <div className="overlay overlay--blocking">
          <PauseMenu />
        </div>
      )}
    </div>
  )
}
