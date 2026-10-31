/** Scalar helpers shared by the terrain, the textures and procedural placement. */

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

export const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Hermite ramp from 0 at `edge0` to 1 at `edge1`. Falls instead if the edges are swapped. */
export const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}
