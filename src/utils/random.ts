/**
 * Deterministic pseudo-random helpers.
 *
 * Every procedural asset in the project (masonry jitter, rock scatter, terrain
 * displacement) is driven from a seed so that the scene is byte-identical on
 * every reload. That keeps art direction reproducible and makes visual
 * regressions debuggable.
 */

/** mulberry32 — small, fast, good enough statistical quality for scene dressing. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Uniform float in [min, max). */
export function range(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min)
}

/** Symmetric jitter in [-amount, +amount). */
export function jitter(rng: () => number, amount: number): number {
  return (rng() * 2 - 1) * amount
}

/** Pick a random element from a non-empty array. */
export function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.min(items.length - 1, Math.floor(rng() * items.length))]
}
