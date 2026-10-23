/**
 * The paved courtyard in front of the temple.
 *
 * A single flagstone surface, very slightly undulating. The undulation is
 * only a few centimetres but it does real work: a perfectly flat plane
 * produces an unbroken specular sheen under the sun that immediately reads as
 * CG, whereas a gently warped one breaks that highlight into patches the way
 * a settled stone pavement does.
 *
 * The physics floor stays perfectly flat underneath - the player should never
 * feel these bumps.
 */
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { createHeightfieldGeometry } from '@/utils/geometry'
import { carvedStoneMaterial, pavingMaterial } from '@/game/systems/materials'
import { fbm2 } from '@/utils/noise'
import { WORLD } from '@/game/config'
import { TEMPLE } from '@/game/models/temple/templeConfig'

export function TempleCourtyard() {
  const { center, sizeX, sizeZ } = WORLD.courtyard

  const geometry = useMemo(() => {
    const size = Math.max(sizeX, sizeZ)
    // Amplitude is a few centimetres at most. Combined with the base height
    // below, the surface stays between ~0.5 cm and ~10 cm above the physics
    // floor: enough to break up the specular sheen, never enough to bury feet
    // or dip under the terrain mesh beneath it.
    const geo = createHeightfieldGeometry(size, 72, (x, z) => {
      const settle = (fbm2(x * 0.045, z * 0.045, { octaves: 3, seed: 401 }) - 0.5) * 0.04
      const dish = (fbm2(x * 0.014, z * 0.014, { octaves: 2, seed: 409 }) - 0.5) * 0.05
      return settle + dish
    })
    return geo
  }, [sizeX, sizeZ])

  useEffect(() => () => geometry.dispose(), [geometry])

  const size = Math.max(sizeX, sizeZ)

  return (
    <group name="temple-courtyard">
      <mesh
        geometry={geometry}
        material={pavingMaterial()}
        position={[center[0], 0.05, center[2]]}
        // The heightfield is square; scale it to the courtyard's footprint so
        // the paving ends exactly at the kerbs.
        scale={[sizeX / size, 1, sizeZ / size]}
        receiveShadow
      />
      <ProcessionalKerbs />
    </group>
  )
}

/**
 * Low kerb lines flanking the processional axis from the courtyard gate to
 * the foot of the stair.
 *
 * Purely a compositional device: they funnel the eye - and the player - toward
 * the entrance, which is what a courtyard this open otherwise lacks.
 */
function ProcessionalKerbs() {
  const geometry = useMemo(() => new THREE.BoxGeometry(0.5, 0.3, 1.6), [])
  useEffect(() => () => geometry.dispose(), [geometry])

  const fromZ = TEMPLE.steps.startZ + 1.5
  const toZ = WORLD.courtyard.center[2] + WORLD.courtyard.sizeZ / 2 - 6
  const count = Math.floor((toZ - fromZ) / 1.9)

  const stones: Array<{ key: string; position: [number, number, number]; rotation: number }> = []
  for (const side of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const z = fromZ + i * ((toZ - fromZ) / count)
      // The gap widens with distance, exaggerating the perspective toward
      // the temple.
      const spread = TEMPLE.steps.halfWidth + 1.6 + (z - fromZ) * 0.11
      stones.push({
        key: `${side}-${i}`,
        position: [side * spread, 0.14, z],
        rotation: ((i * 37) % 10) * 0.012,
      })
    }
  }

  return (
    <>
      {stones.map((stone) => (
        <mesh
          key={stone.key}
          geometry={geometry}
          material={carvedStoneMaterial()}
          position={stone.position}
          rotation={[0, stone.rotation, 0]}
          castShadow
          receiveShadow
        />
      ))}
    </>
  )
}
