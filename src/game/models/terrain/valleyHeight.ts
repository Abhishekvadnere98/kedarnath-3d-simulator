/**
 * The valley's height field.
 *
 * One function that the terrain mesh, the rock scatter, the tree scatter and
 * anything else that needs to sit on the ground all agree on. The previous
 * version had three meshes with three different ideas of where the ground
 * was - a square apron that stopped dead at 210 m and two mountain rings
 * sunk 6 m below it - which is why the peaks read as separate objects
 * hovering behind a green lip.
 *
 * Shape of the land, matching both the real site and the reference images:
 *
 *   - A flat shelf under the courtyard, so the paving and the temple stair
 *     always sit cleanly on it.
 *   - An alpine meadow apron rolling up from there.
 *   - Five ridge layers at increasing distance, each subtending a larger
 *     angle than the one in front of it, so nearer ridges occlude the feet
 *     of the ones behind and the eye reads depth. The outermost is a wall
 *     that holds its height, closing the horizon with no visible mesh edge.
 *   - A compass bias on every layer: the valley opens to the **south** (+Z,
 *     the approach from Gaurikund) and the massif rises to the **north**
 *     (-Z, Kedarnath peak behind the temple).
 *
 * Heights are dramatic rather than surveyed. The massif crest subtends about
 * 37 degrees from the courtyard; the real Kedarnath peak is nearer 29. The
 * reference image the owner supplied is the stronger composition and that is
 * what this matches - see docs/models/terrain.md.
 */
import { fbm2, ridged2 } from '@/utils/noise'
import { WORLD } from '@/game/config'
import { riverCarveAt } from "@/game/models/river/riverCarve"
import { trailTroughAt } from "@/game/models/trail/trailCarve"
import { valleyBaselineAt } from "./valleyProfile"
import { smoothstep } from '@/utils/math'

const [CX, , CZ] = WORLD.courtyard.center



export const VALLEY = {
  /** Flat out to here. Covers the courtyard's far corner at 47 m. */
  flatRadius: 54,
  /** Terrain has fully taken over by here. */
  featherRadius: 100,
  /** Outer edge of the terrain mesh. */
  outerRadius: 8200,
  /** Ground level beneath the flagstones, so paving can never z-fight it. */
  baseY: -0.08,
  /**
   * Where the meadow gives way to rock and the mesh changes material. Clear of
   * the end of the trail, which is walked at r = 636.
   */
  meadowRadius: 760,
  /**
   * Height above the valley floor at which snow starts to lie.
   *
   * Set against the massif's crest (~3,300 m), not against the valley: at
   * 720 m essentially the whole massif was above the line and it rendered
   * as one flat white wall. At 1,450 m the lower half stays bare rock, which
   * is what gives the peaks their contrast and their shape.
   */
  snowLine: 1450,
  /** Width of the snow transition. */
  snowBlend: 650,
  /** Rough height of the highest crest, for framing and colour ramps. */
  maxHeight: 3300,
} as const

/** Layer strength by compass point, interpolated smoothly around the circle. */
type Compass = readonly [north: number, east: number, south: number, west: number]

interface RidgeLayer {
  name: string
  /** Distance of the crest from the courtyard centre. */
  distance: number
  /** Radial half-width of the band. */
  spread: number
  /** Crest height above the valley floor, before the compass bias. */
  height: number
  bias: Compass
  /** Spatial frequency of the crest noise. */
  frequency: number
  /** How much of the height the crest noise modulates, 0-1. */
  roughness: number
  /** `ridge` falls away past its crest; `wall` rises and holds. */
  kind: 'ridge' | 'wall'
  /** Softness of the union with the layers in front. */
  union: number
  seed: number
}

/**
 * Crest distances and heights are chosen so the elevation angle from the
 * courtyard increases with every layer - 10, 16, 20, 37 degrees - which is
 * what produces the stacked-ridge depth in the reference rather than one
 * ridge hiding the rest.
 */
const LAYERS: RidgeLayer[] = [
  {
    name: 'shoulders',
    distance: 520,
    spread: 320,
    height: 52,
    // Low to the north so the massif is not blocked from the courtyard.
    bias: [0.42, 1.0, 0.5, 1.0],
    frequency: 0.0045,
    roughness: 0.75,
    kind: 'ridge',
    union: 26,
    seed: 401,
  },
  {
    name: 'lower-ridges',
    distance: 1150,
    spread: 620,
    height: 210,
    bias: [0.62, 1.0, 0.45, 0.98],
    frequency: 0.0019,
    roughness: 0.8,
    kind: 'ridge',
    union: 70,
    seed: 433,
  },
  {
    name: 'mid-ridges',
    distance: 2300,
    spread: 1100,
    height: 620,
    bias: [0.88, 1.0, 0.5, 0.95],
    frequency: 0.0017,
    roughness: 0.84,
    kind: 'ridge',
    union: 150,
    seed: 467,
  },
  {
    name: 'massif',
    distance: 4200,
    spread: 2200,
    height: 3100,
    // The big one: Kedarnath peak and its neighbours, directly behind.
    bias: [1.25, 0.82, 0.46, 0.86],
    frequency: 0.0012,
    roughness: 0.82,
    kind: 'wall',
    union: 320,
    seed: 509,
  },
  {
    name: 'far-wall',
    distance: 7200,
    spread: 2600,
    height: 2600,
    // Fills the gaps between the massif's peaks and closes the skyline.
    bias: [1.0, 0.9, 0.66, 0.9],
    frequency: 0.00065,
    roughness: 0.72,
    kind: 'wall',
    union: 380,
    seed: 557,
  },
]

/**
 * Smooth union of two heights.
 *
 * A hard `Math.max` leaves a crease where two layers meet; this rounds the
 * join over `k` metres, so a ridge grows out of the slope in front of it.
 *
 * The early returns are not an optimisation - they are the whole point. The
 * quadratic term `k*h*(1-h)` peaks at `k/4` when the two inputs are equal,
 * so a union width of 380 m silently adds 95 m even where *both* layers
 * contribute nothing. Chained across five layers that lifted the ground to
 * 155 m at the edge of the courtyard and wrapped the terrain over the
 * camera like a ceiling. Outside the blend band the answer is just `max`.
 */
function smoothMax(a: number, b: number, k: number): number {
  const d = b - a
  if (d <= -k) return a
  if (d >= k) return b
  const h = 0.5 + (0.5 * d) / k
  return a + d * h + k * h * (1 - h)
}

/**
 * Interpolate a compass bias for a direction.
 *
 * The four weights are the positive parts of the direction vector, so they
 * sum to between 1 and sqrt(2); dividing by that total blends the two
 * neighbouring compass points and leaves the value continuous all the way
 * round.
 */
function compassWeight(dirX: number, dirZ: number, bias: Compass): number {
  const north = Math.max(0, -dirZ)
  const south = Math.max(0, dirZ)
  const east = Math.max(0, dirX)
  const west = Math.max(0, -dirX)
  const total = north + south + east + west
  if (total <= 1e-6) return bias[0]
  return (north * bias[0] + east * bias[1] + south * bias[2] + west * bias[3]) / total
}

function layerHeight(
  layer: RidgeLayer,
  x: number,
  z: number,
  r: number,
  dirX: number,
  dirZ: number,
): number {
  const profile =
    layer.kind === 'wall'
      ? smoothstep(layer.distance - layer.spread, layer.distance, r)
      : Math.exp(-(((r - layer.distance) / layer.spread) ** 2))

  // Cheap out before touching the noise field; most layers are inactive at
  // any given point and this function runs tens of thousands of times.
  if (profile < 0.004) return 0

  const weight = compassWeight(dirX, dirZ, layer.bias)
  if (weight < 0.01) return 0

  const f = layer.frequency
  // Ridged noise folds at 1 - |n|, giving sharp crests and smooth valleys -
  // the difference between the Himalaya and a field of dunes.
  const crest = ridged2(x * f, z * f, { octaves: 4, seed: layer.seed })
  const macro = fbm2(x * f * 0.35, z * f * 0.35, { octaves: 2, seed: layer.seed + 7 })
  // A second, finer ridged octave. Without it the massif's only relief is
  // at its own 2.4 km feature size, which reads as a smooth dome rather
  // than a mountain with buttresses and gullies.
  const fine = ridged2(x * f * 3.4, z * f * 3.4, { octaves: 3, seed: layer.seed + 13 })
  // Clamped: ridged noise occasionally stacks near 1 across every octave,
  // and unclamped that turned the massif into a 5 km spike.
  const shape = Math.min(
    1.35,
    Math.max(
      0.15,
      1 -
        layer.roughness +
        layer.roughness * (0.3 + 0.95 * crest) * (0.7 + 0.6 * macro) * (0.8 + 0.4 * fine),
    ),
  )

  return layer.height * weight * profile * shape
}

/**
 * Ground height at a world point.
 *
 * Continuous everywhere: the flat shelf, the feather and every layer union
 * are all smooth, so the mesh has no creases and scatter placed with this
 * function never floats or sinks.
 */
export function valleyHeightAt(x: number, z: number): number {
  const dx = x - CX
  const dz = z - CZ
  const r = Math.hypot(dx, dz)

  if (r <= VALLEY.flatRadius) return VALLEY.baseY

  const blend = smoothstep(VALLEY.flatRadius, VALLEY.featherRadius, r)
  const inv = 1 / Math.max(r, 1e-6)
  const dirX = dx * inv
  const dirZ = dz * inv

  // Alpine meadow apron. The smooth part - flanks rising laterally and the
  // floor falling southward - comes from the shared valley profile, so the
  // river can cut down to the same baseline. See valleyProfile.ts for why
  // this is a valley rather than a bowl.
  const rise = valleyBaselineAt(x, z)
  const roll = fbm2(x * 0.0045, z * 0.0045, { octaves: 4, seed: 301 }) * 12
  const hummocks = (fbm2(x * 0.016, z * 0.016, { octaves: 3, seed: 307 }) - 0.5) * 7
  const grain = (fbm2(x * 0.055, z * 0.055, { octaves: 3, seed: 311 }) - 0.5) * 1.6
  let height = rise + roll + hummocks + grain

  for (const layer of LAYERS) {
    const crest = layerHeight(layer, x, z, r, dirX, dirZ)
    if (crest < 1) continue
    // Narrow the blend when either side is small, so the rounding term can
    // never be large compared with the feature it is rounding.
    const union = Math.min(layer.union, crest * 0.3, Math.max(height, 1) * 0.5)
    height = smoothMax(height, crest, union)
  }

  // The floor the pilgrim path climbs. The ridges above would otherwise
  // leave the temple in a hollow, with the path walking down to it.
  height = trailTroughAt(x, z, height, hummocks * 0.6 + grain)

  // The river cuts its channel into whatever the land turned out to be,
  // so this is applied last. `riverStrength` holds it clear of the
  // courtyard, and the flat-shelf early return above is never reached
  // here, so the paving can never be trenched.
  height -= riverCarveAt(x, z, height)

  return VALLEY.baseY + blend * height
}

/**
 * Surface normal by central difference.
 *
 * Used by the scatter to tilt rocks onto the slope and to refuse to plant
 * trees on cliffs. `step` trades accuracy for the four extra height samples
 * it costs.
 */
export function valleyNormalAt(x: number, z: number, step = 2.5): [number, number, number] {
  const hx = valleyHeightAt(x + step, z) - valleyHeightAt(x - step, z)
  const hz = valleyHeightAt(x, z + step) - valleyHeightAt(x, z - step)
  const nx = -hx
  const nz = -hz
  const ny = 2 * step
  const length = Math.hypot(nx, ny, nz) || 1
  return [nx / length, ny / length, nz / length]
}

/** Upward component of the surface normal: 1 is flat, 0 is a vertical wall. */
export function valleySlopeAt(x: number, z: number, step = 2.5): number {
  return valleyNormalAt(x, z, step)[1]
}

/** Distance from the courtyard centre, which most placement rules key off. */
export function valleyRadiusAt(x: number, z: number): number {
  return Math.hypot(x - CX, z - CZ)
}

export const VALLEY_CENTER: readonly [number, number] = [CX, CZ]
