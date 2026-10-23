/**
 * Masonry layout generator.
 *
 * The temple is not a textured box: it is roughly a thousand individually
 * placed stone blocks. This module produces the placement list - position,
 * scale, slight rotation, block variant and a per-block tint - and
 * `StoneInstances` turns that list into a handful of InstancedMeshes.
 *
 * Why go to the trouble: a flat wall with a stone texture reads as modern
 * cladding under raking light, because the silhouette stays perfectly
 * straight. Real ashlar at Kedarnath has blocks that project and recede by a
 * few centimetres, courses that are not quite level, and joints that break
 * bond irregularly. Modelling that is what makes the building look quarried
 * and ancient rather than extruded.
 */
import * as THREE from 'three'
import { createRng, range } from '@/utils/random'

export interface BlockPlacement {
  position: THREE.Vector3
  scale: THREE.Vector3
  rotation: THREE.Euler
  /** Index into the geometry variant array. */
  variant: number
  /** Multiplier applied to the material colour, around 1.0. */
  shade: number
}

/** A rectangular hole punched through a wall face, in face-local coordinates. */
export interface Opening {
  /** Horizontal extent, measured from the face centre. */
  x0: number
  x1: number
  /** Vertical extent, measured from the base of the wall. */
  y0: number
  y1: number
}

export interface WallOptions {
  /** Extent along the face's local X. */
  length: number
  /** Total height of the wall. */
  height: number
  /** Block depth (the wall's thickness at the surface). */
  thickness: number
  courseHeight: number
  minBlockLength: number
  maxBlockLength: number
  /** How far adjacent blocks overlap, hiding displacement gaps. */
  overlap: number
  variantCount: number
  seed: number
  openings?: Opening[]
  /**
   * Chance per course of inserting a noticeably larger "bonder" block. Real
   * rubble-and-ashlar walls are not uniformly coursed.
   */
  bonderChance?: number
}

/** Subtract a set of intervals from one span, returning the surviving pieces. */
function subtractRanges(span: [number, number], holes: Array<[number, number]>): Array<[number, number]> {
  let pieces: Array<[number, number]> = [span]
  for (const [h0, h1] of holes) {
    const next: Array<[number, number]> = []
    for (const [p0, p1] of pieces) {
      if (h1 <= p0 || h0 >= p1) {
        next.push([p0, p1])
        continue
      }
      if (h0 > p0) next.push([p0, h0])
      if (h1 < p1) next.push([h1, p1])
    }
    pieces = next
  }
  return pieces.filter(([a, b]) => b - a > 0.08)
}

/**
 * Lay up one flat wall in face-local space: X along the length (centred on 0),
 * Y from 0 at the base, Z through the thickness (centred on 0).
 */
export function buildWallFace(options: WallOptions): BlockPlacement[] {
  const {
    length,
    height,
    thickness,
    courseHeight,
    minBlockLength,
    maxBlockLength,
    overlap,
    variantCount,
    seed,
    openings = [],
    bonderChance = 0.12,
  } = options

  const rng = createRng(seed)
  const placements: BlockPlacement[] = []
  const courseCount = Math.max(1, Math.round(height / courseHeight))
  const actualCourse = height / courseCount

  for (let c = 0; c < courseCount; c++) {
    const y0 = c * actualCourse
    const y1 = y0 + actualCourse

    const holes = openings
      .filter((o) => y1 > o.y0 + 0.001 && y0 < o.y1 - 0.001)
      .map((o) => [o.x0, o.x1] as [number, number])

    const segments = subtractRanges([-length / 2, length / 2], holes)
    // Courses are never perfectly level in rubble-cored ashlar.
    const courseTilt = range(rng, -0.004, 0.004)
    const isBonderCourse = rng() < bonderChance

    for (const [segStart, segEnd] of segments) {
      let x = segStart
      // Break bond: start each course at a different phase.
      const phase = range(rng, 0, maxBlockLength * 0.8)
      let first = true

      while (x < segEnd - 0.01) {
        const remaining = segEnd - x
        let blockLength = first
          ? Math.min(remaining, Math.max(minBlockLength * 0.6, phase))
          : range(rng, minBlockLength, isBonderCourse ? maxBlockLength * 1.3 : maxBlockLength)
        first = false

        // Absorb a stub that is too small to be a believable block.
        if (remaining - blockLength < minBlockLength * 0.75) blockLength = remaining
        blockLength = Math.min(blockLength, remaining)

        const cx = x + blockLength / 2
        const cy = y0 + actualCourse / 2

        placements.push({
          position: new THREE.Vector3(
            cx,
            cy + courseTilt * cx,
            // Random in/out relief is what catches the sunlight.
            range(rng, -0.035, 0.03),
          ),
          scale: new THREE.Vector3(
            blockLength + overlap,
            actualCourse + overlap,
            thickness * range(rng, 0.94, 1.06),
          ),
          rotation: new THREE.Euler(range(rng, -0.012, 0.012), range(rng, -0.02, 0.02), range(rng, -0.014, 0.014)),
          variant: Math.floor(rng() * variantCount) % variantCount,
          shade: range(rng, 0.8, 1.12),
        })

        x += blockLength
      }
    }
  }

  return placements
}

export interface BoxShellOptions extends Omit<WallOptions, 'length' | 'openings'> {
  halfX: number
  halfZ: number
  /** Openings per face, keyed by the face they are cut into. */
  openings?: Partial<Record<'front' | 'back' | 'left' | 'right', Opening[]>>
  /** Skip faces that will never be seen (e.g. a tier buried inside another). */
  faces?: Array<'front' | 'back' | 'left' | 'right'>
}

const FACE_ORDER = ['front', 'back', 'left', 'right'] as const
type Face = (typeof FACE_ORDER)[number]

/**
 * Lay up a closed rectangular shell of masonry.
 *
 * Front/back faces run the full width and the side faces tuck inside them, so
 * the corners interlock the way quoined stonework does instead of showing a
 * mitred seam.
 */
export function buildBoxShell(options: BoxShellOptions): BlockPlacement[] {
  const { halfX, halfZ, thickness, openings = {}, faces = FACE_ORDER, seed } = options
  const out: BlockPlacement[] = []
  const transform = new THREE.Object3D()

  const faceSpec: Record<Face, { length: number; position: THREE.Vector3; yaw: number }> = {
    front: { length: halfX * 2, position: new THREE.Vector3(0, 0, halfZ - thickness / 2), yaw: 0 },
    back: { length: halfX * 2, position: new THREE.Vector3(0, 0, -halfZ + thickness / 2), yaw: Math.PI },
    left: {
      length: (halfZ - thickness) * 2,
      position: new THREE.Vector3(-halfX + thickness / 2, 0, 0),
      yaw: -Math.PI / 2,
    },
    right: {
      length: (halfZ - thickness) * 2,
      position: new THREE.Vector3(halfX - thickness / 2, 0, 0),
      yaw: Math.PI / 2,
    },
  }

  faces.forEach((face, index) => {
    const spec = faceSpec[face]
    if (spec.length <= 0.2) return

    const local = buildWallFace({
      ...options,
      length: spec.length,
      openings: openings[face],
      seed: seed + index * 977,
    })

    transform.position.copy(spec.position)
    transform.rotation.set(0, spec.yaw, 0)
    transform.updateMatrix()

    for (const placement of local) {
      placement.position.applyMatrix4(transform.matrix)
      placement.rotation.y += spec.yaw
      out.push(placement)
    }
  })

  return out
}

/**
 * Convert a placement list into instance matrices, grouped by block variant.
 *
 * Returned as plain arrays so the React component can hand them straight to
 * `InstancedMesh.setMatrixAt` without further allocation per frame.
 */
export function groupByVariant(
  placements: BlockPlacement[],
  variantCount: number,
): Array<{ matrices: THREE.Matrix4[]; shades: number[] }> {
  const groups = Array.from({ length: variantCount }, () => ({
    matrices: [] as THREE.Matrix4[],
    shades: [] as number[],
  }))
  const quaternion = new THREE.Quaternion()

  for (const p of placements) {
    const matrix = new THREE.Matrix4()
    quaternion.setFromEuler(p.rotation)
    matrix.compose(p.position, quaternion, p.scale)
    const group = groups[p.variant % variantCount]
    group.matrices.push(matrix)
    group.shades.push(p.shade)
  }

  return groups
}

/* ------------------------------------------------------------------ *
 * Horizontal stonework
 * ------------------------------------------------------------------ */

export interface FlatRunOptions {
  /** Start and end of the run along its axis. */
  from: number
  to: number
  /** Fixed cross-axis centre and width. */
  across: number
  width: number
  /** Top surface height; slabs are built downwards from here. */
  y: number
  thickness: number
  minLength: number
  maxLength: number
  /** 'x' lays slabs along world X, 'z' along world Z. */
  axis: 'x' | 'z'
  overlap: number
  variantCount: number
  seed: number
}

/**
 * A line of flat paving slabs - used for plinth ledges, step treads and the
 * capping course along the top of a wall.
 */
export function buildFlatRun(options: FlatRunOptions): BlockPlacement[] {
  const {
    from,
    to,
    across,
    width,
    y,
    thickness,
    minLength,
    maxLength,
    axis,
    overlap,
    variantCount,
    seed,
  } = options

  const rng = createRng(seed)
  const out: BlockPlacement[] = []
  let cursor = from

  while (cursor < to - 0.01) {
    const remaining = to - cursor
    let length = range(rng, minLength, maxLength)
    if (remaining - length < minLength * 0.75) length = remaining
    length = Math.min(length, remaining)
    const center = cursor + length / 2

    const position =
      axis === 'x'
        ? new THREE.Vector3(center, y - thickness / 2, across)
        : new THREE.Vector3(across, y - thickness / 2, center)
    const scale =
      axis === 'x'
        ? new THREE.Vector3(length + overlap, thickness, width + overlap)
        : new THREE.Vector3(width + overlap, thickness, length + overlap)

    out.push({
      position,
      scale,
      rotation: new THREE.Euler(range(rng, -0.006, 0.006), range(rng, -0.02, 0.02), range(rng, -0.006, 0.006)),
      variant: Math.floor(rng() * variantCount) % variantCount,
      shade: range(rng, 0.82, 1.1),
    })

    cursor += length
  }

  return out
}

/**
 * The exposed ledge where one plinth course steps back from the one below it:
 * four flat runs forming a rectangular ring.
 */
export function buildLedgeRing(options: {
  outerHalfX: number
  outerHalfZ: number
  innerHalfX: number
  innerHalfZ: number
  y: number
  thickness: number
  overlap: number
  variantCount: number
  seed: number
}): BlockPlacement[] {
  const { outerHalfX, outerHalfZ, innerHalfX, innerHalfZ, y, thickness, overlap, variantCount, seed } = options
  const widthX = outerHalfX - innerHalfX
  const widthZ = outerHalfZ - innerHalfZ
  if (widthX <= 0.02 && widthZ <= 0.02) return []

  const common = { y, thickness, overlap, variantCount, minLength: 0.8, maxLength: 1.7 }
  const out: BlockPlacement[] = []

  // Front and back runs span the full width; side runs tuck between them.
  if (widthZ > 0.02) {
    out.push(
      ...buildFlatRun({
        ...common,
        axis: 'x',
        from: -outerHalfX,
        to: outerHalfX,
        across: innerHalfZ + widthZ / 2,
        width: widthZ,
        seed: seed + 1,
      }),
      ...buildFlatRun({
        ...common,
        axis: 'x',
        from: -outerHalfX,
        to: outerHalfX,
        across: -(innerHalfZ + widthZ / 2),
        width: widthZ,
        seed: seed + 2,
      }),
    )
  }
  if (widthX > 0.02) {
    out.push(
      ...buildFlatRun({
        ...common,
        axis: 'z',
        from: -innerHalfZ,
        to: innerHalfZ,
        across: innerHalfX + widthX / 2,
        width: widthX,
        seed: seed + 3,
      }),
      ...buildFlatRun({
        ...common,
        axis: 'z',
        from: -innerHalfZ,
        to: innerHalfZ,
        across: -(innerHalfX + widthX / 2),
        width: widthX,
        seed: seed + 4,
      }),
    )
  }

  return out
}
