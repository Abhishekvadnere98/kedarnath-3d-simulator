/**
 * The mountain amphitheatre around the temple.
 *
 * Built as two concentric rings of terrain rather than a skybox, because the
 * silhouette has to survive the player orbiting the camera through 360
 * degrees and climbing the temple stair - a painted backdrop would shear
 * against that parallax immediately.
 *
 *   - An inner ring of dark foothills just beyond the courtyard, which gives
 *     the near-field a sense of enclosure.
 *   - An outer wall of ridged peaks carrying the snow line.
 *
 * Height comes from a ridged multifractal: the `1 - |noise|` folding produces
 * sharp crests and smooth valleys, which is the difference between the
 * Himalaya and a set of sand dunes. Snow is painted per vertex by altitude
 * and slope, so vertical rock faces stay bare the way real ones do.
 */
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { applyAltitudeSnow } from '@/utils/geometry'
import { mountainMaterial } from '@/game/systems/materials'
import { fbm2, ridged2 } from '@/utils/noise'
import { WORLD } from '@/game/config'
import type { QualitySettings } from '@/types/game'

interface RingSpec {
  innerRadius: number
  outerRadius: number
  maxHeight: number
  /** Angular frequency of the ridge field - higher means more, finer peaks. */
  ridgeScale: number
  snowLine: number
  seed: number
  rockColor: string
  angularSegments: number
  radialSegments: number
}

/**
 * A ring of terrain. Vertices are laid out in polar coordinates so the band
 * closes seamlessly and resolution can be spent where it is seen - densely
 * around the horizon, sparsely toward the outer edge.
 */
function createMountainRing(spec: RingSpec): THREE.BufferGeometry {
  const { innerRadius, outerRadius, maxHeight, ridgeScale, seed, angularSegments, radialSegments } = spec

  const positions: number[] = []
  const indices: number[] = []

  for (let r = 0; r <= radialSegments; r++) {
    // Bias samples toward the inner edge, which is what the camera sees most.
    const tRaw = r / radialSegments
    const t = Math.pow(tRaw, 1.25)
    const radius = innerRadius + (outerRadius - innerRadius) * t

    for (let a = 0; a <= angularSegments; a++) {
      const angle = (a / angularSegments) * Math.PI * 2
      const x = Math.cos(angle) * radius
      const z = Math.sin(angle) * radius

      // Ridged field sampled in world space so neighbouring rings agree.
      const ridge = ridged2(x * ridgeScale, z * ridgeScale, { octaves: 5, seed })
      const macro = fbm2(x * ridgeScale * 0.32, z * ridgeScale * 0.32, { octaves: 3, seed: seed + 5 })
      const detail = (fbm2(x * ridgeScale * 4, z * ridgeScale * 4, { octaves: 3, seed: seed + 9 }) - 0.5) * 0.12

      // Rise steeply away from the valley floor, then plateau.
      const profile = Math.pow(t, 1.35)
      const height = maxHeight * profile * (0.3 + 0.7 * ridge) * (0.55 + 0.75 * macro) + maxHeight * detail * profile

      positions.push(x, height, z)
    }
  }

  const stride = angularSegments + 1
  for (let r = 0; r < radialSegments; r++) {
    for (let a = 0; a < angularSegments; a++) {
      const i0 = r * stride + a
      const i1 = i0 + 1
      const i2 = i0 + stride
      const i3 = i2 + 1
      indices.push(i0, i2, i1, i1, i2, i3)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

export function HimalayanMountains({ settings }: { settings: QualitySettings }) {
  const geometries = useMemo(() => {
    const detail = settings.terrainDetail

    const foothills = createMountainRing({
      innerRadius: 110,
      outerRadius: 340,
      maxHeight: 118,
      ridgeScale: 0.0062,
      snowLine: 95,
      seed: 601,
      rockColor: '#3c3f42',
      angularSegments: Math.round(200 * detail),
      radialSegments: Math.round(16 * detail),
    })
    applyAltitudeSnow(foothills, {
      snowLine: 86,
      blend: 46,
      rock: new THREE.Color('#4a4a46'),
      snow: new THREE.Color('#dfe8f2'),
      seed: 601,
    })

    const peaks = createMountainRing({
      innerRadius: 300,
      outerRadius: 1180,
      maxHeight: 560,
      ridgeScale: 0.0024,
      snowLine: 200,
      seed: 733,
      rockColor: '#545962',
      angularSegments: Math.round(260 * detail),
      radialSegments: Math.round(26 * detail),
    })
    applyAltitudeSnow(peaks, {
      snowLine: 168,
      blend: 110,
      rock: new THREE.Color('#5a5f69'),
      snow: new THREE.Color('#f2f7ff'),
      seed: 733,
    })

    return { foothills, peaks }
  }, [settings.terrainDetail])

  useEffect(
    () => () => {
      geometries.foothills.dispose()
      geometries.peaks.dispose()
    },
    [geometries],
  )

  const [cx, , cz] = WORLD.courtyard.center

  return (
    <group name="himalayan-mountains" position={[cx, -6, cz]}>
      {/* Neither ring casts shadows: at this scale a shadow map detailed
          enough to matter would blow the budget, and the sun is high. */}
      <mesh geometry={geometries.foothills} material={mountainMaterial()} />
      <mesh geometry={geometries.peaks} material={mountainMaterial()} />
    </group>
  )
}
