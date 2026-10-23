/**
 * Lightweight value-noise field used for every procedural surface in the game:
 * stone block displacement, texture generation and mountain terrain.
 *
 * Value noise (rather than simplex) keeps the implementation small and
 * dependency free; several octaves of fBm hide the underlying grid well enough
 * for rock and masonry, which is all we ask of it.
 */

function hash2(x: number, y: number, seed: number): number {
  let h = x * 374761393 + y * 668265263 + seed * 2147483647
  h = (h ^ (h >>> 13)) * 1274126177
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function hash3(x: number, y: number, z: number, seed: number): number {
  let h = x * 374761393 + y * 668265263 + z * 2147483647 + seed * 1442695041
  h = (h ^ (h >>> 13)) * 1274126177
  h = (h ^ (h >>> 16)) * 2246822519
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}

const fade = (t: number) => t * t * (3 - 2 * t)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Value noise in [0, 1]. */
export function noise2(x: number, y: number, seed = 0): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = fade(x - xi)
  const yf = fade(y - yi)
  const v00 = hash2(xi, yi, seed)
  const v10 = hash2(xi + 1, yi, seed)
  const v01 = hash2(xi, yi + 1, seed)
  const v11 = hash2(xi + 1, yi + 1, seed)
  return lerp(lerp(v00, v10, xf), lerp(v01, v11, xf), yf)
}

/** Value noise in [0, 1]. */
export function noise3(x: number, y: number, z: number, seed = 0): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const zi = Math.floor(z)
  const xf = fade(x - xi)
  const yf = fade(y - yi)
  const zf = fade(z - zi)
  const n = (dx: number, dy: number, dz: number) => hash3(xi + dx, yi + dy, zi + dz, seed)
  const x00 = lerp(n(0, 0, 0), n(1, 0, 0), xf)
  const x10 = lerp(n(0, 1, 0), n(1, 1, 0), xf)
  const x01 = lerp(n(0, 0, 1), n(1, 0, 1), xf)
  const x11 = lerp(n(0, 1, 1), n(1, 1, 1), xf)
  return lerp(lerp(x00, x10, yf), lerp(x01, x11, yf), zf)
}

export interface FbmOptions {
  octaves?: number
  frequency?: number
  amplitude?: number
  lacunarity?: number
  gain?: number
  seed?: number
}

/** Fractal Brownian motion over `noise2`, normalised to roughly [0, 1]. */
export function fbm2(x: number, y: number, opts: FbmOptions = {}): number {
  const { octaves = 4, frequency = 1, amplitude = 1, lacunarity = 2, gain = 0.5, seed = 0 } = opts
  let f = frequency
  let a = amplitude
  let sum = 0
  let norm = 0
  for (let i = 0; i < octaves; i++) {
    sum += a * noise2(x * f, y * f, seed + i * 17)
    norm += a
    f *= lacunarity
    a *= gain
  }
  return norm > 0 ? sum / norm : 0
}

/** fBm over `noise3` — used to displace stone blocks in all three axes. */
export function fbm3(x: number, y: number, z: number, opts: FbmOptions = {}): number {
  const { octaves = 4, frequency = 1, amplitude = 1, lacunarity = 2, gain = 0.5, seed = 0 } = opts
  let f = frequency
  let a = amplitude
  let sum = 0
  let norm = 0
  for (let i = 0; i < octaves; i++) {
    sum += a * noise3(x * f, y * f, z * f, seed + i * 31)
    norm += a
    f *= lacunarity
    a *= gain
  }
  return norm > 0 ? sum / norm : 0
}

/**
 * Ridged multifractal — sharp crests, smooth valleys. This is what gives the
 * Himalayan ridgelines their characteristic knife-edge silhouette instead of
 * the rolling-hills look plain fBm produces.
 */
export function ridged2(x: number, y: number, opts: FbmOptions = {}): number {
  const { octaves = 5, frequency = 1, lacunarity = 2.1, gain = 0.5, seed = 0 } = opts
  let f = frequency
  let a = 1
  let sum = 0
  let norm = 0
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(noise2(x * f, y * f, seed + i * 23) * 2 - 1)
    sum += a * n * n
    norm += a
    f *= lacunarity
    a *= gain
  }
  return norm > 0 ? sum / norm : 0
}

/* ------------------------------------------------------------------ *
 * Tileable variants
 *
 * Procedural textures are repeated across large surfaces (courtyard paving,
 * ground, walls), so their source noise has to wrap seamlessly. These variants
 * fold the integer lattice coordinates back into `period`, which makes the
 * field exactly periodic as long as the frequency is a whole number.
 * ------------------------------------------------------------------ */

const wrap = (v: number, period: number) => ((v % period) + period) % period

/** Value noise that repeats exactly every `period` units. */
export function noise2Tiled(x: number, y: number, period: number, seed = 0): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = fade(x - xi)
  const yf = fade(y - yi)
  const x0 = wrap(xi, period)
  const y0 = wrap(yi, period)
  const x1 = wrap(xi + 1, period)
  const y1 = wrap(yi + 1, period)
  const v00 = hash2(x0, y0, seed)
  const v10 = hash2(x1, y0, seed)
  const v01 = hash2(x0, y1, seed)
  const v11 = hash2(x1, y1, seed)
  return lerp(lerp(v00, v10, xf), lerp(v01, v11, xf), yf)
}

/**
 * Seamless fBm over the unit square. `frequency` must be a whole number and
 * lacunarity is fixed at 2 so that every octave stays on a wrapping lattice.
 */
export function fbm2Tiled(u: number, v: number, opts: FbmOptions = {}): number {
  const { octaves = 4, frequency = 4, gain = 0.5, seed = 0 } = opts
  let f = Math.max(1, Math.round(frequency))
  let a = 1
  let sum = 0
  let norm = 0
  for (let i = 0; i < octaves; i++) {
    sum += a * noise2Tiled(u * f, v * f, f, seed + i * 19)
    norm += a
    f *= 2
    a *= gain
  }
  return norm > 0 ? sum / norm : 0
}
