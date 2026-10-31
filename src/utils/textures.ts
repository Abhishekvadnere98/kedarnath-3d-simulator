/**
 * Procedural PBR texture factory.
 *
 * The project ships no image assets: every surface map (colour, normal,
 * roughness, ambient occlusion) is rasterised into an offscreen canvas at
 * startup from the noise field in `noise.ts`. That keeps the build
 * self-contained and offline-capable, and it means material look can be tuned
 * in code rather than in an external authoring tool.
 *
 * Each generator is memoised: the first call pays the rasterisation cost (which
 * happens behind the loading screen) and every later call reuses the same
 * texture objects.
 */
import * as THREE from 'three'
import { fbm2Tiled, noise2Tiled } from './noise'
import { clamp01, mix, smoothstep } from '@/utils/math'

export interface PbrTextureSet {
  map: THREE.Texture
  normalMap: THREE.Texture
  roughnessMap: THREE.Texture
  aoMap: THREE.Texture
}

interface Texel {
  /** Height in [0,1], used to derive the normal and AO maps. */
  h: number
  r: number
  g: number
  b: number
  /** Roughness in [0,1]. */
  rough: number
}

type Sampler = (u: number, v: number, out: Texel) => void


function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas context unavailable - cannot build procedural textures')
  return [canvas, ctx]
}

function finish(canvas: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

/**
 * Rasterise one sampler into a colour/normal/roughness/AO set.
 *
 * The normal map is derived from the height field with a Sobel filter and the
 * AO map from a cheap neighbourhood height comparison, so a single sampler
 * drives the whole material.
 */
function buildPbrSet(size: number, sample: Sampler, normalStrength = 2.4): PbrTextureSet {
  const n = size * size
  const height = new Float32Array(n)
  const [colorCanvas, colorCtx] = makeCanvas(size)
  const [roughCanvas, roughCtx] = makeCanvas(size)
  const [normalCanvas, normalCtx] = makeCanvas(size)
  const [aoCanvas, aoCtx] = makeCanvas(size)

  const colorData = colorCtx.createImageData(size, size)
  const roughData = roughCtx.createImageData(size, size)
  const normalData = normalCtx.createImageData(size, size)
  const aoData = aoCtx.createImageData(size, size)

  const texel: Texel = { h: 0.5, r: 0.5, g: 0.5, b: 0.5, rough: 0.8 }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      sample(x / size, y / size, texel)
      height[i] = texel.h
      const o = i * 4
      colorData.data[o] = clamp01(texel.r) * 255
      colorData.data[o + 1] = clamp01(texel.g) * 255
      colorData.data[o + 2] = clamp01(texel.b) * 255
      colorData.data[o + 3] = 255
      const rough = clamp01(texel.rough) * 255
      roughData.data[o] = rough
      roughData.data[o + 1] = rough
      roughData.data[o + 2] = rough
      roughData.data[o + 3] = 255
    }
  }

  // Sobel over the wrapped height field -> tangent-space normal map.
  const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)]
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = at(x - 1, y - 1)
      const t = at(x, y - 1)
      const tr = at(x + 1, y - 1)
      const l = at(x - 1, y)
      const r = at(x + 1, y)
      const bl = at(x - 1, y + 1)
      const b = at(x, y + 1)
      const br = at(x + 1, y + 1)
      const dx = tl + 2 * l + bl - (tr + 2 * r + br)
      const dy = tl + 2 * t + tr - (bl + 2 * b + br)
      let nx = dx * normalStrength
      let ny = dy * normalStrength
      let nz = 1
      const len = Math.hypot(nx, ny, nz) || 1
      nx /= len
      ny /= len
      nz /= len
      const o = (y * size + x) * 4
      normalData.data[o] = (nx * 0.5 + 0.5) * 255
      normalData.data[o + 1] = (ny * 0.5 + 0.5) * 255
      normalData.data[o + 2] = (nz * 0.5 + 0.5) * 255
      normalData.data[o + 3] = 255

      // Crevices sit below their neighbourhood average; use that as occlusion.
      const avg = (tl + t + tr + l + r + bl + b + br) / 8
      const ao = clamp01(1 + (at(x, y) - avg) * 3.2)
      const aoByte = mix(0.45, 1, ao) * 255
      aoData.data[o] = aoByte
      aoData.data[o + 1] = aoByte
      aoData.data[o + 2] = aoByte
      aoData.data[o + 3] = 255
    }
  }

  colorCtx.putImageData(colorData, 0, 0)
  roughCtx.putImageData(roughData, 0, 0)
  normalCtx.putImageData(normalData, 0, 0)
  aoCtx.putImageData(aoData, 0, 0)

  return {
    map: finish(colorCanvas, true),
    normalMap: finish(normalCanvas, false),
    roughnessMap: finish(roughCanvas, false),
    aoMap: finish(aoCanvas, false),
  }
}

/* ------------------------------------------------------------------ *
 * Repeat helper
 * ------------------------------------------------------------------ */

/**
 * Textures are shared between meshes, but `repeat` lives on the texture, so a
 * surface that needs its own tiling density takes a clone. Clones share the
 * underlying canvas, so this costs no extra GPU memory beyond the sampler.
 */
export function tiled(set: PbrTextureSet, repeatX: number, repeatY = repeatX): PbrTextureSet {
  const out: PbrTextureSet = {
    map: set.map.clone(),
    normalMap: set.normalMap.clone(),
    roughnessMap: set.roughnessMap.clone(),
    aoMap: set.aoMap.clone(),
  }
  for (const tex of [out.map, out.normalMap, out.roughnessMap, out.aoMap]) {
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(repeatX, repeatY)
    tex.needsUpdate = true
  }
  return out
}

/* ------------------------------------------------------------------ *
 * Surface definitions
 * ------------------------------------------------------------------ */

const generated: PbrTextureSet[] = []
const resetters: Array<() => void> = []

function memo(factory: () => PbrTextureSet): () => PbrTextureSet {
  let value: PbrTextureSet | undefined
  resetters.push(() => {
    value = undefined
  })
  return () => {
    if (value === undefined) {
      value = factory()
      generated.push(value)
    }
    return value
  }
}

/**
 * The temple masonry is a grey, coarse-grained stone with warm iron staining
 * and heavy pitting from centuries of weather at 3,580 m. The sampler layers
 * broad tonal drift, mid-scale mottling and fine grit so the blocks read as
 * quarried rock rather than cast concrete.
 */
export const getTempleStoneTextures = memo(() =>
  buildPbrSet(
    512,
    (u, v, out) => {
      const broad = fbm2Tiled(u, v, { octaves: 4, frequency: 3, seed: 11 })
      const mid = fbm2Tiled(u, v, { octaves: 4, frequency: 11, seed: 23 })
      const grit = fbm2Tiled(u, v, { octaves: 3, frequency: 41, seed: 37 })
      const pits = noise2Tiled(u * 23, v * 23, 23, 53)

      // Fine pitting plus a few deeper chips knocked out of the face.
      const chip = smoothstep(0.82, 0.98, pits) * 0.55
      out.h = clamp01(grit * 0.55 + mid * 0.35 - chip + 0.1)

      // Light, warm grey: the reference photographs show a pale stone that
      // reads almost beige in morning sun. Keep the base tone high - the
      // material colour multiplies it down, never up.
      const tone = 0.56 + broad * 0.18 + mid * 0.1 + grit * 0.06
      const stain = smoothstep(0.55, 0.85, fbm2Tiled(u, v, { octaves: 3, frequency: 5, seed: 71 }))
      const lichen = smoothstep(0.68, 0.95, fbm2Tiled(u, v, { octaves: 4, frequency: 9, seed: 91 }))

      out.r = tone * 1.03 * mix(1, 1.1, stain) * mix(1, 0.92, lichen)
      out.g = tone * 1.0 * mix(1, 1.02, stain) * mix(1, 1.0, lichen)
      out.b = tone * 0.93 * mix(1, 0.86, stain) * mix(1, 0.88, lichen)

      out.rough = clamp01(0.78 + grit * 0.18 - chip * 0.1)
    },
    2.8,
  ),
)

/**
 * Coursed ashlar: rows of large rectangular blocks with fine recessed joints.
 *
 * Used on the tower, which is one continuous procedural surface rather than
 * instanced blocks. One tile covers four courses; each course is split into
 * two blocks at a different phase, so the joints break bond irregularly the
 * way they do on the real shrine instead of forming a brick-wall grid.
 */
export const getAshlarTextures = memo(() =>
  buildPbrSet(
    1024,
    (u, v, out) => {
      const rows = 4
      const cv = v * rows
      const row = Math.floor(cv)
      const fv = cv - row

      // Per-course joint layout: an offset for the course and a split point.
      const offset = noise2Tiled(row * 7.13 + 0.5, 0.5, 64, 211)
      const split = 0.3 + noise2Tiled(row * 3.71 + 0.5, 1.5, 64, 223) * 0.4
      let cu = u + offset
      cu -= Math.floor(cu)
      const block = cu < split ? 0 : 1
      const blockStart = block === 0 ? 0 : split
      const blockEnd = block === 0 ? split : 1
      const fu = (cu - blockStart) / (blockEnd - blockStart)
      const blockLength = blockEnd - blockStart

      // Joint distance in roughly isotropic units (a tile is square).
      const du = Math.min(fu, 1 - fu) * blockLength
      const dv = Math.min(fv, 1 - fv) / rows
      const edge = Math.min(du, dv)
      const joint = smoothstep(0.0, 0.006, edge)
      // Arrises are slightly worn, so the face rolls off before the joint.
      const arris = smoothstep(0.0, 0.03, edge)

      const blockSeed = noise2Tiled(row * 5.3 + block * 2.9 + 0.5, row * 1.7 + 0.5, 64, 229)
      const broad = fbm2Tiled(u, v, { octaves: 3, frequency: 4, seed: 233 })
      const grit = fbm2Tiled(u, v, { octaves: 3, frequency: 61, seed: 239 })
      const pits = smoothstep(0.8, 0.97, noise2Tiled(u * 47, v * 47, 47, 241)) * 0.4

      out.h = clamp01(joint * (0.55 + arris * 0.25 + grit * 0.15 - pits * 0.3) + 0.05)

      // Rain streaks run down from each joint - a vertical darkening that
      // fades over the course below.
      const streak = smoothstep(0.55, 0.9, fbm2Tiled(u * 1, v * 0.25, { octaves: 3, frequency: 9, seed: 251 }))
      const tone =
        (0.54 + blockSeed * 0.16 + broad * 0.1 + grit * 0.06) *
        mix(0.62, 1, joint) *
        mix(0.9, 1, arris) *
        mix(1, 0.86, streak)

      out.r = tone * 1.03
      out.g = tone * 0.99
      out.b = tone * 0.92
      out.rough = clamp01(0.8 + grit * 0.15 + (1 - joint) * 0.1)
    },
    3.4,
  ),
)

/**
 * Courtyard paving: large rectangular flagstones laid in staggered rows, as
 * in the reference render of the temple forecourt. A small domain warp keeps
 * the joints from being ruler-straight.
 */
export const getPavingTextures = memo(() =>
  buildPbrSet(
    768,
    (u, v, out) => {
      const warpX = (fbm2Tiled(u, v, { octaves: 3, frequency: 6, seed: 5 }) - 0.5) * 0.014
      const warpY = (fbm2Tiled(u, v, { octaves: 3, frequency: 6, seed: 9 }) - 0.5) * 0.014
      const cols = 4
      const rows = 6
      const cv = (v + warpY) * rows
      const row = Math.floor(cv)
      const rowOffset = noise2Tiled(row * 3.1 + 0.5, 0.5, 64, 13)
      const cu = (u + warpX) * cols + rowOffset * cols
      const col = Math.floor(cu)
      const fu = cu - col
      const fv = cv - row

      // Joint width measured in tile units on both axes.
      const edge = Math.min(Math.min(fu, 1 - fu) / cols, Math.min(fv, 1 - fv) / rows)
      const joint = smoothstep(0, 0.004, edge)

      const slabSeed = noise2Tiled(col * 7.3 + 0.5, row * 5.1 + 0.5, 64, 29)
      const surface = fbm2Tiled(u, v, { octaves: 4, frequency: 19, seed: 43 })
      const grain = fbm2Tiled(u, v, { octaves: 3, frequency: 47, seed: 61 })

      out.h = clamp01(joint * (0.62 + surface * 0.22 + grain * 0.1) + 0.04)

      // Foot traffic polishes some slabs lighter than others.
      const wear = smoothstep(0.3, 0.75, fbm2Tiled(u, v, { octaves: 3, frequency: 2, seed: 83 }))
      const tone = (0.44 + slabSeed * 0.16 + surface * 0.1 + grain * 0.05) * mix(0.94, 1.1, wear)
      const damp = mix(0.5, 1, joint)

      out.r = tone * damp * 1.02
      out.g = tone * damp
      out.b = tone * damp * 0.96
      out.rough = clamp01(mix(0.95, 0.7 + grain * 0.2, joint * wear))
    },
    3.2,
  ),
)

/**
 * The pilgrim path: irregular flat stones laid edge to edge, pale grey-cream,
 * as in the approach photo. Worley cells give the shapes; F2 - F1 is the
 * distance to the nearest joint, so the joints keep a steady width however
 * uneven the stones are.
 */
export const getTrailStoneTextures = memo(() =>
  buildPbrSet(
    512,
    (u, v, out) => {
      const cells = 9
      const hash = (x: number, y: number, seed: number) => {
        const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453
        return n - Math.floor(n)
      }
      const wrap = (i: number) => ((i % cells) + cells) % cells

      const warpX = (fbm2Tiled(u, v, { octaves: 3, frequency: 9, seed: 17 }) - 0.5) * 0.03
      const warpY = (fbm2Tiled(u, v, { octaves: 3, frequency: 9, seed: 21 }) - 0.5) * 0.03
      const px = (u + warpX) * cells
      const py = (v + warpY) * cells
      const cx = Math.floor(px)
      const cy = Math.floor(py)

      let f1 = Infinity
      let f2 = Infinity
      let stone = 0
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const gx = wrap(cx + dx)
          const gy = wrap(cy + dy)
          const d = Math.hypot(px - (cx + dx + hash(gx, gy, 1)), py - (cy + dy + hash(gx, gy, 2)))
          if (d < f1) {
            f2 = f1
            f1 = d
            stone = hash(gx, gy, 3)
          } else if (d < f2) {
            f2 = d
          }
        }
      }

      const joint = smoothstep(0.03, 0.11, f2 - f1)
      const surface = fbm2Tiled(u, v, { octaves: 4, frequency: 21, seed: 47 })

      out.h = clamp01(joint * (0.6 + surface * 0.28) + 0.03)
      const tone = (0.58 + stone * 0.17 + surface * 0.12) * mix(0.42, 1, joint)
      out.r = tone * 1.03
      out.g = tone
      out.b = tone * 0.92
      out.rough = clamp01(0.95 - joint * 0.1)
    },
    3.2,
  ),
)

/** Strata-banded granite for boulders, with patches of lichen. */
export const getRockTextures = memo(() =>
  buildPbrSet(
    512,
    (u, v, out) => {
      const strata = fbm2Tiled(u, v * 0.35, { octaves: 4, frequency: 7, seed: 17 })
      const detail = fbm2Tiled(u, v, { octaves: 5, frequency: 17, seed: 31 })
      const grit = fbm2Tiled(u, v, { octaves: 3, frequency: 53, seed: 47 })
      out.h = clamp01(detail * 0.6 + grit * 0.3 + strata * 0.1)
      // The boulders in the reference photo are pale, almost white granite.
      const tone = 0.46 + strata * 0.16 + detail * 0.14 + grit * 0.06
      const lichen = smoothstep(0.62, 0.9, fbm2Tiled(u, v, { octaves: 3, frequency: 6, seed: 67 }))
      out.r = tone * mix(1, 0.86, lichen)
      out.g = tone * mix(1, 0.94, lichen)
      out.b = tone * mix(0.98, 0.72, lichen)
      out.rough = clamp01(0.84 + grit * 0.14)
    },
    3,
  ),
)

/**
 * Alpine meadow: short green turf, patches of dry golden grass and bare
 * earth, and scattered stones - the valley floor in the reference photograph
 * of the approach path.
 */
export const getGroundTextures = memo(() =>
  buildPbrSet(
    512,
    (u, v, out) => {
      const patches = fbm2Tiled(u, v, { octaves: 4, frequency: 4, seed: 101 })
      const dry = smoothstep(0.5, 0.72, fbm2Tiled(u, v, { octaves: 4, frequency: 6, seed: 103 }))
      const earth = smoothstep(0.66, 0.82, fbm2Tiled(u, v, { octaves: 4, frequency: 9, seed: 107 }))
      // Grass texture: stretched noise reads as tufts at walking distance.
      const tufts = fbm2Tiled(u, v, { octaves: 3, frequency: 96, seed: 113 })
      const stones = smoothstep(0.78, 0.94, noise2Tiled(u * 41, v * 41, 41, 109))

      const green: [number, number, number] = [0.33, 0.42, 0.17]
      const golden: [number, number, number] = [0.58, 0.5, 0.27]
      const soil: [number, number, number] = [0.4, 0.31, 0.22]
      const rock: [number, number, number] = [0.62, 0.6, 0.57]

      const shade = 0.78 + tufts * 0.34 + patches * 0.12
      let r = mix(green[0], golden[0], dry)
      let g = mix(green[1], golden[1], dry)
      let b = mix(green[2], golden[2], dry)
      r = mix(r, soil[0], earth)
      g = mix(g, soil[1], earth)
      b = mix(b, soil[2], earth)
      r = mix(r * shade, rock[0], stones)
      g = mix(g * shade, rock[1], stones)
      b = mix(b * shade, rock[2], stones)

      out.r = r
      out.g = g
      out.b = b
      out.h = clamp01(tufts * 0.55 + stones * 0.4 + patches * 0.1 - earth * 0.15)
      out.rough = clamp01(0.93 - stones * 0.12)
    },
    2.2,
  ),
)

/**
 * Glacial meltwater: fine ripples stretched along the direction of flow.
 *
 * Only the normal and roughness maps really matter here - the colour comes
 * from the material - but the ripples are deliberately anisotropic, long in
 * v and short in u, because scrolling an isotropic pattern reads as a
 * sliding texture rather than as moving water.
 */
export const getWaterTextures = memo(() =>
  buildPbrSet(
    256,
    (u, v, out) => {
      const ripple = fbm2Tiled(u, v * 0.3, { octaves: 4, frequency: 8, seed: 811 })
      const fine = fbm2Tiled(u, v * 0.6, { octaves: 3, frequency: 29, seed: 823 })
      out.h = clamp01(ripple * 0.68 + fine * 0.32)
      // Milky, desaturated: glacial flour, not a blue swimming pool.
      const tone = 0.74 + ripple * 0.14 + fine * 0.08
      out.r = tone * 0.93
      out.g = tone * 0.99
      out.b = tone * 1.04
      out.rough = clamp01(0.16 + fine * 0.16)
    },
    3.2,
  ),
)

/** Dark, oiled hardwood with a vertical grain for the entrance door leaves. */
export const getWoodTextures = memo(() =>
  buildPbrSet(
    256,
    (u, v, out) => {
      const grain = fbm2Tiled(u * 6, v * 0.4, { octaves: 4, frequency: 8, seed: 7 })
      const rings = Math.abs(Math.sin((u * 18 + grain * 2.2) * Math.PI))
      const fine = fbm2Tiled(u, v, { octaves: 3, frequency: 37, seed: 19 })
      out.h = clamp01(rings * 0.5 + fine * 0.3 + 0.1)
      const tone = 0.1 + rings * 0.1 + grain * 0.07 + fine * 0.03
      out.r = tone * 1.5
      out.g = tone * 1.05
      out.b = tone * 0.72
      out.rough = clamp01(0.52 + fine * 0.2)
    },
    1.6,
  ),
)

/** Woven saffron cloth for the temple flags. */
export const getClothTextures = memo(() =>
  buildPbrSet(
    256,
    (u, v, out) => {
      const weave =
        (Math.sin(u * Math.PI * 128) * 0.5 + 0.5) * 0.5 + (Math.sin(v * Math.PI * 128) * 0.5 + 0.5) * 0.5
      const fade = fbm2Tiled(u, v, { octaves: 3, frequency: 5, seed: 3 })
      out.h = clamp01(weave * 0.6 + fade * 0.4)
      const tone = 0.72 + fade * 0.2 + weave * 0.08
      out.r = tone * 1.02
      out.g = tone * 0.46
      out.b = tone * 0.12
      out.rough = 0.88
    },
    1.2,
  ),
)

/* ------------------------------------------------------------------ *
 * Build order
 *
 * The loading screen walks this list one entry per animation frame so the
 * browser can paint progress between the (synchronous, several-hundred-
 * millisecond) rasterisation passes.
 * ------------------------------------------------------------------ */
export const TEXTURE_STEPS: Array<{ label: string; build: () => PbrTextureSet }> = [
  { label: 'Quarrying temple stone', build: getTempleStoneTextures },
  { label: 'Dressing the shikhara courses', build: getAshlarTextures },
  { label: 'Laying courtyard flagstones', build: getPavingTextures },
  { label: 'Paving the pilgrim path', build: getTrailStoneTextures },
  { label: 'Weathering Himalayan rock', build: getRockTextures },
  { label: 'Growing the alpine meadow', build: getGroundTextures },
  { label: 'Carving the sanctum doors', build: getWoodTextures },
  { label: 'Melting the glacier', build: getWaterTextures },
  { label: 'Dyeing the prayer flags', build: getClothTextures },
]

/** Release the GPU resources held by a generated set. */
export function disposeTextureSet(set: PbrTextureSet) {
  set.map.dispose()
  set.normalMap.dispose()
  set.roughnessMap.dispose()
  set.aoMap.dispose()
}

/**
 * Drop every texture generated this session and clear the memo caches, so a
 * later visit rebuilds from scratch instead of handing out disposed handles.
 */
export function disposeAllTextures() {
  for (const set of generated) disposeTextureSet(set)
  generated.length = 0
  for (const reset of resetters) reset()
}

