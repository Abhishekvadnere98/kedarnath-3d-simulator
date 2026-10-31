/**
 * The 3D scene: renderer configuration, world assembly and system wiring.
 *
 * Everything below the `<Canvas>` runs outside React's render cycle. The only
 * store subscriptions here are coarse ones - phase and quality - that change a
 * handful of times per session; per-frame state lives in the character runtime
 * object and never crosses back into React.
 */
import { Suspense, useCallback, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Physics } from '@react-three/rapier'
import * as THREE from 'three'
import { WORLD } from './config'
import { KedarnathTemple } from './models/temple/KedarnathTemple'
import { BhimShila } from './models/bhimShila/BhimShila'
import { TrailCollision } from './models/trail/TrailCollision'
import { Trail } from './models/trail/Trail'
import { CourtyardKerb } from './environment/Ground'
import { TempleCourtyard } from './environment/TempleCourtyard'
import { SkyDome } from './environment/SkyDome'
import { ValleyTerrain } from './models/terrain/ValleyTerrain'
import { AlpineVegetation } from './models/vegetation/AlpineVegetation'
import { TerrainCollision } from './models/terrain/TerrainCollision'
import { River } from './models/river/River'
import { Rocks } from './environment/Rocks'
import { Props } from './environment/Props'
import { Lighting } from './environment/Lighting'
import { Player } from './character/Player'
import type { CharacterRuntime } from './character/characterRuntime'
import { CameraDirector, type CameraMode } from './systems/CameraDirector'
import { InteractionSystem } from './systems/InteractionSystem'
import type { InputManager } from './systems/InputManager'
import { exposeForTesting } from './systems/devHandle'
import { useGameStore } from '@/store/gameStore'

/**
 * Fires once the renderer has actually drawn a few frames.
 *
 * Mounting the canvas is not the same as having something on screen: shader
 * compilation and the first geometry upload happen during the first frames,
 * and dismissing the loading screen before then shows the player a stutter.
 */
function SceneReady({ onReady }: { onReady: () => void }) {
  const frames = useRef(0)
  const fired = useRef(false)
  useFrame(() => {
    if (fired.current) return
    frames.current += 1
    if (frames.current >= 3) {
      fired.current = true
      onReady()
    }
  })
  return null
}

export function KedarnathScene({ input, onReady }: { input: InputManager; onReady?: () => void }) {
  const phase = useGameStore((state) => state.phase)
  const settings = useGameStore((state) => state.settings)
  const setFatalError = useGameStore((state) => state.setFatalError)

  const runtimeRef = useRef<CharacterRuntime | null>(null)
  const [introDone, setIntroDone] = useState(false)

  const handleRuntime = useCallback((runtime: CharacterRuntime) => {
    runtimeRef.current = runtime
  }, [])

  const handleIntroComplete = useCallback(() => setIntroDone(true), [])

  // The establishing flight runs once, the first time the grounds are entered.
  const cameraMode: CameraMode =
    phase === 'darshan' ? 'darshan' : phase === 'playing' && !introDone ? 'intro' : 'player'

  // Movement and interaction are live only during free roam, and not while
  // the opening shot is still flying.
  const playerActive = phase === 'playing' && introDone

  return (
    <Canvas
      // PCF filtering. three r186 removed PCFSoftShadowMap, which `shadows`
      // (boolean true) still requests - it falls back with a warning.
      shadows="percentage"
      dpr={[1, settings.maxDpr]}
      gl={{
        antialias: settings.antialias,
        powerPreference: 'high-performance',
        stencil: false,
      }}
      camera={{
        fov: WORLD.camera.fov,
        near: WORLD.camera.near,
        far: WORLD.camera.far,
        position: [...WORLD.establishingShot.position],
      }}
      onCreated={({ gl, scene, camera }) => {
        // Filmic response: the default linear mapping clips the snowfields and
        // the gold finial to flat white the moment the sun reaches them.
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = WORLD.lighting.exposure
        scene.fog = new THREE.FogExp2(WORLD.fog.color, WORLD.fog.density)
        const [lx, ly, lz] = WORLD.establishingShot.lookAt
        camera.lookAt(lx, ly, lz)
        exposeForTesting('three', { gl, scene, camera })
      }}
      onPointerMissed={() => {
        if (useGameStore.getState().phase === 'playing') input.requestPointerLock()
      }}
      onError={() => setFatalError('The 3D renderer failed to start on this device.')}
    >
      <Suspense fallback={null}>
        <SkyDome />
        <Lighting settings={settings} runtimeRef={runtimeRef} />

        <Physics
          gravity={[...WORLD.physics.gravity]}
          timeStep="vary"
          paused={phase === 'paused'}
        >
          <KedarnathTemple position={[0, 0, 0]} />

          <BhimShila />

          <TerrainCollision />
          <TrailCollision settings={settings} />
          <CourtyardKerb />
          <TempleCourtyard />
          <Rocks settings={settings} />
          <Props />

          <Player input={input} active={playerActive} onRuntime={handleRuntime} />
          <InteractionSystem runtimeRef={runtimeRef} active={playerActive} />
        </Physics>

        {/* Outside Physics: visuals only. Their collision is mounted above. */}
        <ValleyTerrain settings={settings} />
        <River settings={settings} />
        <Trail settings={settings} />
        <AlpineVegetation settings={settings} />

        <CameraDirector runtimeRef={runtimeRef} mode={cameraMode} onIntroComplete={handleIntroComplete} />
        {onReady && <SceneReady onReady={onReady} />}
      </Suspense>
    </Canvas>
  )
}
