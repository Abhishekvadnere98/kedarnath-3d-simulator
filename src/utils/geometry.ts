/**
 * Procedural geometry builders.
 *
 * Everything the player sees is generated here or in the components that
 * consume these builders - there are no imported meshes. The two workhorses
 * are `createStoneBlockGeometry` (one weathered masonry block, instanced
 * hundreds of times across the temple) and `createRockGeometry` (boulders and
 * scree).
 *
 * Displacement is always a pure function of the *undisplaced* vertex position,
 * which matters: duplicated vertices that sit on a shared edge receive an
 * identical offset, so the shells stay watertight without any vertex welding
 * and each face keeps its own hard normal - exactly the faceted look that
 * split stone has.
 */
import * as THREE from 'three'
import { fbm3, noise3 } from './noise'

export interface StoneBlockOptions {
  /** Seed for the displacement field; vary it to get a different block. */
  seed?: number
  /** Subdivisions per axis. 2 is plenty for wall blocks, 3-4 for hero pieces. */
  detail?: number
  /** Peak displacement in world units. */
  amplitude?: number
  /** Noise frequency - higher values give a chippier, more granular surface. */
  frequency?: number
  /** World units mapped to one texture tile, so texel density stays uniform. */
  uvScale?: number
  /**
   * Shifts which region of the shared stone texture this block samples.
   * Variants use different offsets so instanced walls do not show the same
   * chip and stain pattern on every block.
   */
  uvOffset?: [number, number]
  /** Spread of the baked per-vertex tonal variation. */
  tonalVariation?: number
  /** Extra rounding pulled into the corners, 0-1. */
  chamfer?: number
}

/**
 * One irregular, hand-cut-looking stone block.
 *
 * The base is a subdivided box; every vertex is then pushed along three
 * independent noise fields and corners are pulled inwards slightly so edges
 * read as worn rather than machine-cut.
 */
export function createStoneBlockGeometry(
  width: number,
  height: number,
  depth: number,
  options: StoneBlockOptions = {},
): THREE.BufferGeometry {
  const {
    seed = 1,
    detail = 2,
    amplitude = 0.035,
    frequency = 2.6,
    uvScale = 1.1,
    uvOffset = [0, 0],
    tonalVariation = 0.07,
    chamfer = 0.35,
  } = options

  const geo = new THREE.BoxGeometry(width, height, depth, detail, detail, detail)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const uv = geo.attributes.uv as THREE.BufferAttribute

  const hx = width / 2
  const hy = height / 2
  const hz = depth / 2

  // BoxGeometry lays its six planes down in a fixed order: +X, -X, +Y, -Y,
  // +Z, -Z. Knowing each plane's vertex count lets us re-project UVs per face
  // without guessing which face an edge vertex belongs to.
  const d1 = detail + 1
  const faceVertexCounts = [
    d1 * d1, // +X
    d1 * d1, // -X
    d1 * d1, // +Y
    d1 * d1, // -Y
    d1 * d1, // +Z
    d1 * d1, // -Z
  ]

  let face = 0
  let faceRemaining = faceVertexCounts[0]

  for (let i = 0; i < pos.count; i++) {
    while (faceRemaining === 0 && face < 5) {
      face++
      faceRemaining = faceVertexCounts[face]
    }
    faceRemaining--

    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)

    // Consistent texel density: project onto the plane of the owning face and
    // divide by a fixed world scale rather than normalising to 0..1.
    if (face === 0 || face === 1) uv.setXY(i, z / uvScale + uvOffset[0], y / uvScale + uvOffset[1])
    else if (face === 2 || face === 3) uv.setXY(i, x / uvScale + uvOffset[0], z / uvScale + uvOffset[1])
    else uv.setXY(i, x / uvScale + uvOffset[0], y / uvScale + uvOffset[1])

    // Pure function of the original position -> coincident vertices agree.
    const nx = fbm3(x * frequency, y * frequency, z * frequency, { octaves: 3, seed: seed * 7 + 1 }) - 0.5
    const ny = fbm3(x * frequency, y * frequency, z * frequency, { octaves: 3, seed: seed * 7 + 2 }) - 0.5
    const nz = fbm3(x * frequency, y * frequency, z * frequency, { octaves: 3, seed: seed * 7 + 3 }) - 0.5

    // Corner proximity: 1 at a corner, 0 at a face centre.
    const cx = Math.abs(x) / hx
    const cy = Math.abs(y) / hy
    const cz = Math.abs(z) / hz
    const cornerness = Math.min(1, cx * cy + cy * cz + cz * cx)
    const pull = 1 - chamfer * cornerness * 0.5

    pos.setXYZ(
      i,
      (x + nx * amplitude * 2) * pull,
      (y + ny * amplitude * 2) * pull,
      (z + nz * amplitude * 2) * pull,
    )
  }

  pos.needsUpdate = true
  uv.needsUpdate = true
  // Stone materials run with `vertexColors` enabled so instanced blocks can be
  // tinted individually. three multiplies the instance colour by the geometry
  // colour attribute, and a missing attribute reads as black - so every block
  // carries one, with a little baked tonal drift for good measure.
  applyVertexTint(geo, tonalVariation, seed)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  geo.computeBoundingBox()
  return geo
}

/**
 * Write a near-white `color` attribute with gentle noise-driven variation.
 *
 * Required for any geometry drawn with a `vertexColors` material; the drift
 * also stops large single blocks from looking like flat painted panels.
 */
export function applyVertexTint(geo: THREE.BufferGeometry, variation: number, seed: number) {
  const pos = geo.attributes.position as THREE.BufferAttribute
  const colors = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const n = fbm3(pos.getX(i) * 0.9, pos.getY(i) * 0.9, pos.getZ(i) * 0.9, { octaves: 2, seed: seed * 3 + 5 })
    const tone = 1 + (n - 0.5) * 2 * variation
    colors[i * 3] = tone
    colors[i * 3 + 1] = tone * (1 - variation * 0.15)
    colors[i * 3 + 2] = tone * (1 - variation * 0.25)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
}

/**
 * A family of block variants sharing one footprint.
 *
 * Instanced masonry would betray itself instantly if every block were the same
 * mesh, so walls cycle through a handful of these and additionally jitter each
 * instance's scale and rotation.
 */
export function createStoneBlockVariants(
  width: number,
  height: number,
  depth: number,
  count: number,
  options: StoneBlockOptions = {},
): THREE.BufferGeometry[] {
  const variants: THREE.BufferGeometry[] = []
  for (let i = 0; i < count; i++) {
    variants.push(
      createStoneBlockGeometry(width, height, depth, {
        ...options,
        seed: (options.seed ?? 1) + i * 13,
        uvOffset: [i * 0.37, i * 0.61],
      }),
    )
  }
  return variants
}

export interface RockOptions {
  seed?: number
  /** Icosahedron subdivision level. 2 = ~320 tris, 3 = ~1280. */
  detail?: number
  /** Displacement as a fraction of the radius. */
  amplitude?: number
  frequency?: number
  /** Vertical squash; < 1 gives the settled, half-buried boulder look. */
  flatten?: number
}

/** A weathered boulder: displaced icosphere, squashed on Y and flat-shaded. */
export function createRockGeometry(radius: number, options: RockOptions = {}): THREE.BufferGeometry {
  const { seed = 1, detail = 2, amplitude = 0.3, frequency = 1.6, flatten = 0.72 } = options
  const geo = new THREE.IcosahedronGeometry(radius, detail)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const uv = geo.attributes.uv as THREE.BufferAttribute
  const v = new THREE.Vector3()

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const dir = v.clone().normalize()
    const f = frequency / radius
    const big = fbm3(v.x * f, v.y * f, v.z * f, { octaves: 3, seed: seed * 5 + 1 })
    const small = noise3(v.x * f * 4, v.y * f * 4, v.z * f * 4, seed * 5 + 2)
    const offset = radius * amplitude * (big - 0.5) + radius * amplitude * 0.3 * (small - 0.5)
    v.addScaledVector(dir, offset)
    v.y *= flatten
    pos.setXYZ(i, v.x, v.y, v.z)

    // Triplanar-ish projection keeps rock texel density close to the temple's.
    const an = Math.abs(dir.x) > Math.abs(dir.y) && Math.abs(dir.x) > Math.abs(dir.z) ? 0 : Math.abs(dir.y) > Math.abs(dir.z) ? 1 : 2
    if (an === 0) uv.setXY(i, v.z / 1.5, v.y / 1.5)
    else if (an === 1) uv.setXY(i, v.x / 1.5, v.z / 1.5)
    else uv.setXY(i, v.x / 1.5, v.y / 1.5)
  }

  pos.needsUpdate = true
  uv.needsUpdate = true
  geo.computeVertexNormals()
  applyVertexTint(geo, 0.1, seed)
  geo.computeBoundingSphere()
  return geo
}

/**
 * Triangle indices for a grid of quads, `rows` by `columns`.
 *
 * Vertices run column by column within a row. Wound to face +Y when rows
 * advance along +Z and columns along +X, the trap the terrain grid first hit.
 * `keep` can leave holes in the grid.
 */
export function gridIndices(
  rows: number,
  columns: number,
  keep?: (row: number, column: number) => boolean,
): number[] {
  const stride = columns + 1
  const index: number[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      if (keep && !keep(r, c)) continue
      const i0 = r * stride + c
      const i1 = i0 + 1
      const i2 = i0 + stride
      const i3 = i2 + 1
      index.push(i0, i2, i1, i1, i2, i3)
    }
  }
  return index
}

/** A mesh from a grid of vertices. See `gridIndices` for the layout. */
export function createGridGeometry(
  positions: number[],
  uvs: number[],
  rows: number,
  columns: number,
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(gridIndices(rows, columns))
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

/**
 * A square heightfield patch.
 *
 * Used for the ground immediately around the courtyard and - at a much larger
 * scale with a ridged noise field - for the mountain walls. `heightAt` is
 * supplied by the caller so terrain shaping stays with the component that owns
 * the art direction.
 */
export function createHeightfieldGeometry(
  size: number,
  segments: number,
  heightAt: (x: number, z: number) => number,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(size, size, segments, segments)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)))
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

/**
 * Writes a rock -> snow vertex-colour ramp onto a terrain mesh.
 *
 * Painting snow by altitude (with a noisy transition and a slope term, so
 * near-vertical cliff faces stay bare) is what sells the peaks as Himalayan
 * without any texture work at that distance.
 */
export function applyAltitudeSnow(
  geo: THREE.BufferGeometry,
  options: { snowLine: number; blend: number; rock?: THREE.Color; snow?: THREE.Color; seed?: number } ,
): THREE.BufferGeometry {
  const { snowLine, blend, rock = new THREE.Color('#4a4f58'), snow = new THREE.Color('#eef4ff'), seed = 1 } = options
  const pos = geo.attributes.position as THREE.BufferAttribute
  const normal = geo.attributes.normal as THREE.BufferAttribute
  const colors = new Float32Array(pos.count * 3)
  const c = new THREE.Color()
  const dark = rock.clone().multiplyScalar(0.62)

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const slope = normal.getY(i) // 1 = flat, 0 = vertical

    const wobble = (noise3(x * 0.01, y * 0.01, z * 0.01, seed) - 0.5) * blend * 1.4
    let t = (y - snowLine + wobble) / blend
    t = Math.max(0, Math.min(1, t))
    // Snow does not cling to near-vertical faces.
    t *= Math.max(0, Math.min(1, (slope - 0.25) / 0.45))

    const shade = 0.75 + 0.35 * (noise3(x * 0.02, y * 0.02, z * 0.02, seed + 9) - 0.5)
    c.copy(dark).lerp(rock, Math.max(0, Math.min(1, slope))).multiplyScalar(shade).lerp(snow, t)
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geo
}

/** Dispose a geometry list in one call (used by component cleanup effects). */
export function disposeAll(items: Array<{ dispose(): void } | null | undefined>) {
  for (const item of items) item?.dispose()
}

/**
 * A box whose UVs are scaled to world size rather than normalised 0-1.
 *
 * `BoxGeometry` maps each face to the full 0-1 range, which smears a tiling
 * texture badly over anything that is not a cube. Large structural pieces -
 * lintels, step cores, roof slabs - use this instead so their texel density
 * matches the surrounding masonry.
 */
export function createBoxGeometry(
  width: number,
  height: number,
  depth: number,
  uvScale = 1,
  tint = 0,
  seed = 1,
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(width, height, depth)
  const uv = geo.attributes.uv as THREE.BufferAttribute
  // BoxGeometry emits its faces in the order +X, -X, +Y, -Y, +Z, -Z with four
  // vertices each, so face dimensions can be applied by index block.
  const faceSize: Array<[number, number]> = [
    [depth, height],
    [depth, height],
    [width, depth],
    [width, depth],
    [width, height],
    [width, height],
  ]
  for (let face = 0; face < 6; face++) {
    const [fw, fh] = faceSize[face]
    for (let v = 0; v < 4; v++) {
      const i = face * 4 + v
      uv.setXY(i, uv.getX(i) * (fw / uvScale), uv.getY(i) * (fh / uvScale))
    }
  }
  uv.needsUpdate = true
  if (tint > 0) applyVertexTint(geo, tint, seed)
  return geo
}

/**
 * A right-triangular prism, used for the gable end walls and roof pitches.
 * The triangle lies in XY (apex centred on top) and is extruded along Z.
 */
export function createGableGeometry(width: number, height: number, depth: number, uvScale = 1): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(-width / 2, 0)
  shape.lineTo(width / 2, 0)
  shape.lineTo(0, height)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 })
  geo.translate(0, 0, -depth / 2)
  // ExtrudeGeometry's generated UVs are already in world units for the face
  // caps; divide through so they tile at the same density as everything else.
  const uv = geo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / uvScale, uv.getY(i) / uvScale)
  uv.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}
