/**
 * The valley terrain mesh.
 *
 * One polar grid centred on the courtyard, running from the paving out to
 * the skyline 8.2 km away. Polar rather than a square heightfield because it
 * lets resolution follow the camera's needs: dense where the player walks,
 * progressively coarser outward, and - because every ring is a closed
 * circle - no edge anywhere for the eye to catch.
 *
 * The grid is built once as a single vertex field and then sliced into two
 * meshes at the meadow boundary, so the near ground can carry the grass
 * texture while the mountains run on vertex colour alone. Both slices copy
 * the *same* boundary vertices, and normals are computed from the shared
 * grid rather than per-mesh, so the join is invisible: splitting after the
 * fact is what avoids the lighting seam that two independently generated
 * meshes would have.
 *
 * Nothing here casts shadows. The sun's shadow camera covers 55 m around the
 * player; a map that reached the massif would give each ridge a fraction of
 * a texel, and the mountains are lit well enough by their own normals.
 */
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { alpineRockMaterial, meadowMaterial } from '@/game/systems/materials'
import type { QualitySettings } from '@/types/game'
import { VALLEY, VALLEY_CENTER, valleyHeightAt } from './valleyHeight'
import { paintValleyTerrain } from './terrainPalette'

/**
 * Radial resolution, as a list of `{ to, step }` bands.
 *
 * Steps grow with distance so triangles stay roughly square against the
 * widening arc. The meadow boundary must fall exactly on a band edge, which
 * is why 460 appears here and in `VALLEY.meadowRadius`.
 */
const BANDS: Array<{ to: number; step: number }> = [
  { to: 60, step: 12 },
  { to: 140, step: 7 },
  { to: VALLEY.meadowRadius, step: 16 },
  { to: 1200, step: 34 },
  { to: 3000, step: 70 },
  { to: 5600, step: 110 },
  { to: VALLEY.outerRadius, step: 180 },
]

/** Angular divisions at full quality. */
const BASE_SEGMENTS = 240

function buildRadii(detail: number): number[] {
  const radii: number[] = [0]
  let current = 0
  for (const band of BANDS) {
    const span = band.to - current
    // Coarser steps at lower quality, but never fewer than two per band.
    const count = Math.max(2, Math.round(span / (band.step / detail)))
    for (let i = 1; i <= count; i++) radii.push(current + (span * i) / count)
    current = band.to
  }
  return radii
}

interface Grid {
  radii: number[]
  segments: number
  /** Flat xyz triples, ring-major: index (ring * segments + column) * 3. */
  positions: Float32Array
  normals: Float32Array
}

/**
 * Sample the height field over the polar grid and derive normals from the
 * grid itself.
 *
 * Normals come from central differences between neighbouring grid points
 * rather than from `computeVertexNormals`, for two reasons: the two mesh
 * slices then agree exactly along their shared ring, and it costs no extra
 * height-field evaluations, which are by far the expensive part.
 */
function buildGrid(detail: number): Grid {
  const radii = buildRadii(detail)
  const segments = Math.max(96, Math.round(BASE_SEGMENTS * detail))
  const rings = radii.length
  const count = rings * segments
  const positions = new Float32Array(count * 3)
  const normals = new Float32Array(count * 3)
  const [cx, cz] = VALLEY_CENTER

  const cos = new Float32Array(segments)
  const sin = new Float32Array(segments)
  for (let a = 0; a < segments; a++) {
    const angle = (a / segments) * Math.PI * 2
    cos[a] = Math.cos(angle)
    sin[a] = Math.sin(angle)
  }

  for (let r = 0; r < rings; r++) {
    const radius = radii[r]
    for (let a = 0; a < segments; a++) {
      const x = cx + cos[a] * radius
      const z = cz + sin[a] * radius
      const i = (r * segments + a) * 3
      positions[i] = x
      positions[i + 1] = valleyHeightAt(x, z)
      positions[i + 2] = z
    }
  }

  // Central differences along both grid axes. Angular neighbours wrap; the
  // outermost ring falls back to a one-sided difference.
  const at = (r: number, a: number) => (r * segments + ((a + segments) % segments)) * 3
  for (let r = 0; r < rings; r++) {
    const rPrev = Math.max(0, r - 1)
    const rNext = Math.min(rings - 1, r + 1)
    for (let a = 0; a < segments; a++) {
      const iPrevR = at(rPrev, a)
      const iNextR = at(rNext, a)
      const iPrevA = at(r, a - 1)
      const iNextA = at(r, a + 1)

      const rx = positions[iNextR] - positions[iPrevR]
      const ry = positions[iNextR + 1] - positions[iPrevR + 1]
      const rz = positions[iNextR + 2] - positions[iPrevR + 2]
      const ax = positions[iNextA] - positions[iPrevA]
      const ay = positions[iNextA + 1] - positions[iPrevA + 1]
      const az = positions[iNextA + 2] - positions[iPrevA + 2]

      let nx = ay * rz - az * ry
      let ny = az * rx - ax * rz
      let nz = ax * ry - ay * rx
      // The centre ring is degenerate (all points coincide), so fall back to
      // straight up rather than dividing by zero.
      let length = Math.hypot(nx, ny, nz)
      if (length < 1e-9) {
        nx = 0
        ny = 1
        nz = 0
        length = 1
      }
      if (ny < 0) {
        nx = -nx
        ny = -ny
        nz = -nz
      }
      const o = (r * segments + a) * 3
      normals[o] = nx / length
      normals[o + 1] = ny / length
      normals[o + 2] = nz / length
    }
  }

  return { radii, segments, positions, normals }
}

/**
 * Slice a ring range out of the grid into its own geometry.
 *
 * `uvScale` is the world size of one texture tile; UVs are world-space so
 * the pattern never stretches as the rings widen.
 */
function sliceGeometry(grid: Grid, ringFrom: number, ringTo: number, uvScale: number): THREE.BufferGeometry {
  const { segments, positions, normals } = grid
  const rings = ringTo - ringFrom + 1
  const count = rings * segments

  const pos = new Float32Array(count * 3)
  const nrm = new Float32Array(count * 3)
  const uv = new Float32Array(count * 2)

  for (let r = 0; r < rings; r++) {
    const source = (ringFrom + r) * segments * 3
    const target = r * segments * 3
    pos.set(positions.subarray(source, source + segments * 3), target)
    nrm.set(normals.subarray(source, source + segments * 3), target)
    for (let a = 0; a < segments; a++) {
      const p = target + a * 3
      const t = (r * segments + a) * 2
      uv[t] = pos[p] / uvScale
      uv[t + 1] = pos[p + 2] / uvScale
    }
  }

  // Two triangles per quad, wrapping the last column back to the first.
  //
  // Winding matters and is easy to get backwards here. With the ring
  // parametrised as (cos a, sin a), the cross product of the angular edge
  // with the radial edge points +Y; taking them the other way round points
  // -Y, and since the material is `FrontSide` the whole landscape then
  // vanishes except for the few crests steep enough to flip over. Order the
  // quad angular-first: i0 -> i1 -> i3 -> i2.
  const quads = (rings - 1) * segments
  const index = count > 65535 ? new Uint32Array(quads * 6) : new Uint16Array(quads * 6)
  let k = 0
  for (let r = 0; r < rings - 1; r++) {
    for (let a = 0; a < segments; a++) {
      const next = (a + 1) % segments
      const i0 = r * segments + a
      const i1 = r * segments + next
      const i2 = (r + 1) * segments + a
      const i3 = (r + 1) * segments + next
      index[k++] = i0
      index[k++] = i1
      index[k++] = i3
      index[k++] = i0
      index[k++] = i3
      index[k++] = i2
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geo.setIndex(new THREE.BufferAttribute(index, 1))
  geo.computeBoundingSphere()
  return geo
}

export function ValleyTerrain({ settings }: { settings: QualitySettings }) {
  const geometries = useMemo(() => {
    const grid = buildGrid(settings.terrainDetail)
    // The band table guarantees a ring sits exactly on the meadow boundary.
    const boundary = grid.radii.findIndex((r) => r >= VALLEY.meadowRadius - 0.001)
    const split = boundary < 0 ? grid.radii.length - 1 : boundary

    const meadow = sliceGeometry(grid, 0, split, 24)
    // Haze is baked only into the far mesh; the near ground is well inside
    // the fog's near range and should stay fully saturated.
    paintValleyTerrain(meadow, { hazeMax: 0 })

    const mountains = sliceGeometry(grid, split, grid.radii.length - 1, 95)
    paintValleyTerrain(mountains)

    return { meadow, mountains }
  }, [settings.terrainDetail])

  useEffect(
    () => () => {
      geometries.meadow.dispose()
      geometries.mountains.dispose()
    },
    [geometries],
  )

  return (
    <group name="valley-terrain">
      <mesh geometry={geometries.meadow} material={meadowMaterial()} receiveShadow />
      <mesh geometry={geometries.mountains} material={alpineRockMaterial()} />
    </group>
  )
}
