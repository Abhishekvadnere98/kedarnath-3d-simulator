/**
 * The lighting rig: one sun, one hemisphere fill, one bounce.
 *
 * Three decisions carry the look:
 *
 * 1. **The shadow camera is sized to the courtyard, not the world.** The
 *    mountains extend 1.2 km out; fitting them into the shadow map would leave
 *    each temple block covered by a fraction of a texel. The peaks therefore
 *    neither cast nor receive, and nothing is lost - the sun is high and they
 *    are beyond the fog anyway.
 * 2. **The shadow camera tracks the player.** A static frustum large enough to
 *    cover the whole courtyard at useful resolution does not exist in a 4k
 *    map, so it follows instead, snapped to texel increments to stop the
 *    shadow edges crawling as it moves.
 * 3. **A dim, warm upward-facing bounce** stands in for light reflected off
 *    the pale flagstones. Without it the undersides of the cornice and the
 *    eaves go to pure ambient and the building loses its weight.
 */
import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { WORLD } from '@/game/config'
import type { QualitySettings } from '@/types/game'
import type { CharacterRuntime } from '@/game/character/characterRuntime'

interface Props {
  settings: QualitySettings
  runtimeRef: React.RefObject<CharacterRuntime | null>
}

export function Lighting({ settings, runtimeRef }: Props) {
  const sunRef = useRef<THREE.DirectionalLight>(null)
  const targetRef = useRef<THREE.Object3D>(null)
  const { lighting } = WORLD

  useEffect(() => {
    const sun = sunRef.current
    const target = targetRef.current
    if (!sun || !target) return
    sun.target = target
    sun.shadow.bias = -0.0008
    sun.shadow.normalBias = 0.035
    sun.shadow.camera.updateProjectionMatrix()
  }, [])

  // Direction from the target to the sun, kept constant as the rig follows.
  const sunOffset = useRef(new THREE.Vector3(...lighting.sunPosition).normalize().multiplyScalar(140))

  useFrame(() => {
    const sun = sunRef.current
    const target = targetRef.current
    if (!sun || !target) return

    const runtime = runtimeRef.current
    const focusX = runtime ? runtime.position.x : WORLD.courtyard.center[0]
    const focusZ = runtime ? runtime.position.z : WORLD.courtyard.center[2]

    // Snap to shadow-texel increments. Without this the whole shadow map
    // resamples every frame as the camera slides, and every edge shimmers.
    const extent = lighting.shadowExtent
    const texelSize = (extent * 2) / settings.shadowMapSize
    const snappedX = Math.round(focusX / texelSize) * texelSize
    const snappedZ = Math.round(focusZ / texelSize) * texelSize

    target.position.set(snappedX, 0, snappedZ)
    target.updateMatrixWorld()
    sun.position.set(snappedX + sunOffset.current.x, sunOffset.current.y, snappedZ + sunOffset.current.z)
    sun.updateMatrixWorld()
  })

  return (
    <>
      <object3D ref={targetRef} />

      <directionalLight
        ref={sunRef}
        color={lighting.sunColor}
        intensity={lighting.sunIntensity}
        castShadow
        shadow-mapSize-width={settings.shadowMapSize}
        shadow-mapSize-height={settings.shadowMapSize}
        shadow-camera-near={1}
        shadow-camera-far={340}
        shadow-camera-left={-lighting.shadowExtent}
        shadow-camera-right={lighting.shadowExtent}
        shadow-camera-top={lighting.shadowExtent}
        shadow-camera-bottom={-lighting.shadowExtent}
      />

      {/* Sky/ground fill. Cool from above, warm from the stone below. */}
      <hemisphereLight
        args={[lighting.skyColor, lighting.groundColor, lighting.ambientIntensity]}
      />

      {/* Bounce off the courtyard, aimed up into the overhangs. */}
      <directionalLight
        position={[-30, -12, 24]}
        intensity={0.22}
        color="#d9c6a8"
      />
    </>
  )
}
