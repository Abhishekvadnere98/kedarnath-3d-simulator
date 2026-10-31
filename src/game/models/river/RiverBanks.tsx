/**
 * Boulders in the bed and along the banks.
 *
 * Placement is driven entirely by `riverPath`, so the stones follow the
 * meander without anyone maintaining a list of positions. Three bands, each
 * with its own character:
 *
 *   - **in the bed**, mostly submerged, breaking the water line
 *   - **at the edge**, half in and half out, which is where a river reads as
 *     a river rather than a painted stripe
 *   - **on the shingle**, dry, scattered more loosely
 *
 * All instanced, reusing the existing rock geometry builder.
 */
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { createGridGeometry, createRockGeometry, disposeAll } from '@/utils/geometry'
import { riverShingleMaterial } from '@/game/systems/materials'
import { InstancedRocks, type RockPlacement } from '@/game/models/stone/InstancedRocks'
import { createRng, range } from '@/utils/random'
import type { QualitySettings } from '@/types/game'
import { channelSurfaceY, riverSurfaceY } from './riverCarve'
import { RIVER, riverCenterX, riverHalfWidth, riverStrength } from './riverPath'

interface Band {
  name: string
  count: number
  /** Lateral offset from the centreline, as a multiple of the half-width. */
  spreadMin: number
  spreadMax: number
  sizeMin: number
  sizeMax: number
  /** Fraction of the stone's height buried below the surface it sits on. */
  bury: number
  /** Sit on the water surface rather than on the ground. */
  inWater: boolean
  seed: number
}

const BANDS: Band[] = [
  { name: 'bed', count: 70, spreadMin: 0, spreadMax: 0.8, sizeMin: 0.5, sizeMax: 1.6, bury: 0.55, inWater: true, seed: 5101 },
  { name: 'edge', count: 90, spreadMin: 0.85, spreadMax: 1.25, sizeMin: 0.6, sizeMax: 2.2, bury: 0.4, inWater: false, seed: 5209 },
  { name: 'shingle', count: 120, spreadMin: 1.3, spreadMax: 2.6, sizeMin: 0.35, sizeMax: 1.4, bury: 0.45, inWater: false, seed: 5303 },
]

function scatterBand(band: Band, density: number, variants: number): RockPlacement[] {
  const rng = createRng(band.seed)
  const out: RockPlacement[] = []
  const from = RIVER.startZ + RIVER.ribbonInset * 0.4
  const to = RIVER.endZ - RIVER.ribbonInset * 0.4
  const attempts = Math.round(band.count * density)

  for (let i = 0; i < attempts; i++) {
    const z = range(rng, from, to)
    if (riverStrength(riverCenterX(z), z) < 0.6) continue

    const half = riverHalfWidth(z)
    const side = rng() > 0.5 ? 1 : -1
    const x = riverCenterX(z) + side * range(rng, band.spreadMin, band.spreadMax) * half
    const size = range(rng, band.sizeMin, band.sizeMax)

    // Bed stones sit at the waterline; everything else rests on the ground.
    const surface = band.inWater ? riverSurfaceY(z) : channelSurfaceY(x, z)
    out.push({
      position: new THREE.Vector3(x, surface - size * band.bury, z),
      scale: new THREE.Vector3(size, size * range(rng, 0.65, 1), size * range(rng, 0.8, 1.2)),
      rotation: new THREE.Euler(range(rng, -0.2, 0.2), rng() * Math.PI * 2, range(rng, -0.2, 0.2)),
      variant: Math.floor(rng() * variants) % variants,
      shade: range(rng, 0.7, 1.15),
    })
  }

  return out
}

/** World size of one gravel texture tile. */
const SHINGLE_TILE = 5

/**
 * The gravel surface: one ribbon covering the bed and both banks,
 * draped on the carved terrain and lifted slightly clear of it.
 *
 * The outer edge stops a little inside the carve, where the ground is
 * still smoothed, so the ribbon cannot poke through the rougher meadow
 * beyond.
 */
function ShingleBed() {
  const geometry = useMemo(() => {
    const from = RIVER.startZ + RIVER.ribbonInset * 0.5
    const to = RIVER.endZ - RIVER.ribbonInset * 0.5
    const rows = Math.max(2, Math.round((to - from) / 7))
    const columns = 14

    const positions: number[] = []
    const uvs: number[] = []
    for (let r = 0; r <= rows; r++) {
      const z = from + ((to - from) * r) / rows
      const centre = riverCenterX(z)
      const outer = riverHalfWidth(z) + RIVER.bankWidth
      for (let c = 0; c <= columns; c++) {
        const t = (c / columns) * 2 - 1
        const x = centre + t * outer
        // The channel profile is analytic, not sampled from the terrain:
        // it runs from the bed at the centre up to the hollow floor at
        // the rim, which is exactly the level the terrain was carved to.
        // Deriving it from the mesh instead would inherit the mesh's own
        // coarse faceting, which is the whole problem this avoids.
        positions.push(x, channelSurfaceY(x, z) + 0.06, z)
        uvs.push(x / SHINGLE_TILE, z / SHINGLE_TILE)
      }
    }

    return createGridGeometry(positions, uvs, rows, columns)
  }, [])

  useEffect(() => () => geometry.dispose(), [geometry])

  return <mesh name="river-shingle" geometry={geometry} material={riverShingleMaterial()} receiveShadow />
}

export function RiverBanks({ settings }: { settings: QualitySettings }) {
  const geometries = useMemo(
    () => [
      createRockGeometry(1, { seed: 311, detail: 2, amplitude: 0.36, flatten: 0.74 }),
      createRockGeometry(1, { seed: 337, detail: 2, amplitude: 0.44, flatten: 0.66 }),
      createRockGeometry(1, { seed: 359, detail: 1, amplitude: 0.5, flatten: 0.7 }),
    ],
    [],
  )

  useEffect(() => () => disposeAll(geometries), [geometries])

  const stones = useMemo(
    () => BANDS.flatMap((band) => scatterBand(band, settings.scatterDensity, geometries.length)),
    [settings.scatterDensity, geometries],
  )

  return (
    <group name="river-banks">
      <ShingleBed />
      <InstancedRocks geometries={geometries} placements={stones} castShadow={settings.detailShadows} />
    </group>
  )
}
