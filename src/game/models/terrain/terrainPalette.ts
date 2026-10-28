/**
 * Vertex colouring for the valley terrain.
 *
 * The old `applyAltitudeSnow` is what made the mountains read as black
 * cut-outs: it multiplied the rock colour by 0.62 for steep faces and then
 * again by a shade factor averaging 0.75, landing near 4% albedo, and it
 * refused snow on anything steep. Rock in daylight is not dark - a granite
 * face sits around 30-40% albedo, and even a near-vertical face catches snow
 * on its ledges.
 *
 * Colour here is decided by four things, in the order the eye notices them:
 *
 *   1. **Altitude band** - meadow, scree, rock, high rock. Boundaries are
 *      pushed around by noise so they never read as contour lines.
 *   2. **Slope** - steep ground sheds soil and snow and reads darker and
 *      greyer; benches and shoulders collect both.
 *   3. **Snow** - above the snow line, weighted by slope, broken up with
 *      noise so the line is ragged and gullies stay bare.
 *   4. **Aerial perspective** - a slight lift toward the haze colour with
 *      distance. The scene fog does most of this work; the small baked
 *      amount stops the furthest ridges reading as flat silhouettes when
 *      they happen to fall in front of a bright sky.
 *
 * All values are albedo multipliers on a white material.
 */
import * as THREE from 'three'
import { fbm2, noise2 } from '@/utils/noise'
import { VALLEY, VALLEY_CENTER } from './valleyHeight'
import { RIVER, riverCenterX, riverHalfWidth, riverStrength } from '@/game/models/river/riverPath'

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

type RGB = readonly [number, number, number]

const mixRGB = (a: RGB, b: RGB, t: number): RGB => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
]

/**
 * Sampled from the reference photographs: olive turf at the valley floor,
 * dry golden grass on the sunny shoulders, warm grey scree above that,
 * cooler grey rock higher still, and snow that is blue-white in shade.
 */
const PALETTE = {
  turf: [0.30, 0.37, 0.18] as RGB,
  driedGrass: [0.52, 0.47, 0.26] as RGB,
  soil: [0.38, 0.31, 0.22] as RGB,
  scree: [0.56, 0.52, 0.45] as RGB,
  rock: [0.47, 0.45, 0.42] as RGB,
  rockSteep: [0.29, 0.28, 0.27] as RGB,
  highRock: [0.40, 0.41, 0.45] as RGB,
  snow: [0.93, 0.95, 0.99] as RGB,
  /** Horizon haze; distant ground lifts toward this. */
  haze: [0.74, 0.81, 0.89] as RGB,
  /**
   * River shingle: pale grey granite gravel, as in the approach-path
   * photograph. Turf does not grow down to the waterline - the band of
   * washed stone either side is most of what makes a river read as a
   * river rather than a blue stripe painted on a field.
   */
  shingle: [0.56, 0.55, 0.52] as RGB,
  shingleWet: [0.40, 0.40, 0.39] as RGB,
}

export interface TerrainPaintOptions {
  /** Distance at which baked aerial perspective starts. */
  hazeStart?: number
  /** Distance at which it reaches `hazeMax`. */
  hazeEnd?: number
  /** Maximum baked haze, 0-1. Kept low; scene fog does most of the work. */
  hazeMax?: number
}

/**
 * Paint a terrain geometry in place, writing a `color` attribute.
 *
 * Positions must already be displaced and normals computed - the slope term
 * reads `normal.y`. Safe to call on both the near meadow mesh and the far
 * mountain mesh; the altitude bands handle the difference.
 */
export function paintValleyTerrain(
  geo: THREE.BufferGeometry,
  options: TerrainPaintOptions = {},
): THREE.BufferGeometry {
  const { hazeStart = 2500, hazeEnd = 8200, hazeMax = 0.14 } = options

  const position = geo.attributes.position as THREE.BufferAttribute
  const normal = geo.attributes.normal as THREE.BufferAttribute
  const colors = new Float32Array(position.count * 3)
  const [cx, cz] = VALLEY_CENTER

  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const y = position.getY(i)
    const z = position.getZ(i)
    // 1 on flat ground, 0 on a vertical face.
    const slope = clamp01(normal.getY(i))

    // Broad mottling that breaks up every band boundary below, plus a finer
    // grain so large flat areas are not a single colour.
    const broad = fbm2(x * 0.0016, z * 0.0016, { octaves: 3, seed: 601 })
    const mid = fbm2(x * 0.011, z * 0.011, { octaves: 3, seed: 607 })
    const fine = noise2(x * 0.09, z * 0.09, 613)

    // ---- 1. Altitude bands ------------------------------------------
    // Each boundary is jittered by the broad field so it wanders by tens of
    // metres instead of ringing the valley at a constant height.
    const jitter = (broad - 0.5) * 130
    const meadowTop = 120 + jitter
    const screeTop = 420 + jitter * 1.4
    const rockTop = 1100 + jitter * 2

    let base: RGB
    if (y < meadowTop) {
      // Turf, drying out on the warmer ground and showing bare soil.
      const dry = smoothstep(0.42, 0.72, mid)
      const bare = smoothstep(0.74, 0.9, mid)
      base = mixRGB(mixRGB(PALETTE.turf, PALETTE.driedGrass, dry), PALETTE.soil, bare)
      // Grass gives way to stone as the ground tips over.
      base = mixRGB(base, PALETTE.scree, smoothstep(0.86, 0.6, slope))
    } else if (y < screeTop) {
      const t = smoothstep(meadowTop, screeTop, y)
      const grassy = mixRGB(PALETTE.driedGrass, PALETTE.turf, smoothstep(0.55, 0.3, mid))
      base = mixRGB(grassy, PALETTE.scree, clamp01(t * 1.25))
    } else if (y < rockTop) {
      base = mixRGB(PALETTE.scree, PALETTE.rock, smoothstep(screeTop, rockTop, y))
    } else {
      base = mixRGB(PALETTE.rock, PALETTE.highRock, smoothstep(rockTop, rockTop + 900, y))
    }

    // ---- 2. Slope -----------------------------------------------------
    // Steep faces are bare, shadowed and cooler.
    base = mixRGB(base, PALETTE.rockSteep, smoothstep(0.72, 0.3, slope) * 0.85)

    // ---- River shingle ------------------------------------------------
    // Gravel replaces turf toward the water, wet and darker at the edge.
    const riverNear = riverStrength(x, z)
    if (riverNear > 0.01) {
      const fromCentre = Math.abs(x - riverCenterX(z))
      const water = riverHalfWidth(z)
      const dry = water + RIVER.bankWidth * 1.35
      const gravel = (1 - smoothstep(water, dry, fromCentre)) * riverNear
      if (gravel > 0.001) {
        const washed = 1 - smoothstep(water * 0.9, water + 3.5, fromCentre)
        const stone = mixRGB(PALETTE.shingle, PALETTE.shingleWet, washed * 0.8)
        // Mottle it, or a 30 m band of one grey reads as tarmac.
        const speckle = 0.88 + mid * 0.3
        base = mixRGB(base, [stone[0] * speckle, stone[1] * speckle, stone[2] * speckle], gravel)
      }
    }

    // Fine-grain tonal variation, stronger on rock than on turf.
    const grainStrength = y < meadowTop ? 0.1 : 0.17
    const shade = 1 + (fine - 0.5) * 2 * grainStrength
    let r = base[0] * shade
    let g = base[1] * shade
    let b = base[2] * shade

    // ---- 3. Snow ------------------------------------------------------
    const snowJitter = (fbm2(x * 0.0035, z * 0.0035, { octaves: 4, seed: 619 }) - 0.5) * VALLEY.snowBlend * 1.5
    let snow = smoothstep(
      VALLEY.snowLine + snowJitter,
      VALLEY.snowLine + snowJitter + VALLEY.snowBlend,
      y,
    )
    // Snow slides off steep ground. Only ledges and couloirs hold any, so
    // this falls close to zero on a face - which is what carves the dark
    // buttresses out of the white and stops the massif reading as a wall.
    snow *= mix(0.04, 1, smoothstep(0.38, 0.88, slope))
    // Gullies scoured bare, picked out by the mid-frequency field.
    snow *= mix(0.55, 1, smoothstep(0.3, 0.6, mid))

    if (snow > 0.001) {
      // Snow in shade is blue; on the flat it is near-white.
      const snowTone = mixRGB(
        [PALETTE.snow[0] * 0.84, PALETTE.snow[1] * 0.89, PALETTE.snow[2] * 1.0],
        PALETTE.snow,
        slope,
      )
      r = mix(r, snowTone[0], snow)
      g = mix(g, snowTone[1], snow)
      b = mix(b, snowTone[2], snow)
    }

    // ---- 4. Aerial perspective ----------------------------------------
    const distance = Math.hypot(x - cx, z - cz)
    const haze = smoothstep(hazeStart, hazeEnd, distance) * hazeMax
    if (haze > 0.001) {
      r = mix(r, PALETTE.haze[0], haze)
      g = mix(g, PALETTE.haze[1], haze)
      b = mix(b, PALETTE.haze[2], haze)
    }

    colors[i * 3] = r
    colors[i * 3 + 1] = g
    colors[i * 3 + 2] = b
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geo
}
