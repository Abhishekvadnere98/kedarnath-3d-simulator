/**
 * The stepped stone platform and the approach stair.
 *
 * The platform is four masonry courses, each stepping back from the one
 * below; the ledge each step-back exposes is capped with flat slabs. That is
 * both how the real base is built and what gives the building its grounded
 * stance - the silhouette widens toward the ground instead of meeting it with
 * a hard line.
 *
 * The top of the platform is paved edge to edge. Hall, porch and tower all
 * stand on that paving, and the strip left around them is the parikrama path.
 */
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { createBoxGeometry, disposeAll } from '@/utils/geometry'
import { carvedStoneMaterial, plinthStoneMaterial } from '@/game/systems/materials'
import { PLINTH_COURSES, PLINTH_TOP, TEMPLE } from './templeConfig'
import { buildBoxShell, buildFlatRun, buildLedgeRing, type BlockPlacement } from './masonry'
import { StoneInstances } from './StoneInstances'

const VARIANTS = TEMPLE.masonry.variantCount
const TOP_COURSE = PLINTH_COURSES[PLINTH_COURSES.length - 1]
/** The stair's solid core runs back under the platform edge to here. */
const STAIR_BACK_Z = TOP_COURSE.halfZ - 0.15

export function TempleBase() {
  const { shellBlocks, capBlocks, stairBlocks } = useMemo(() => buildBase(), [])

  const cores = useMemo(() => {
    const riser = PLINTH_TOP / TEMPLE.steps.count
    const list: Array<{ geo: THREE.BufferGeometry; position: [number, number, number] }> = [
      {
        // Fills the platform so no daylight shows through the block shells.
        geo: createBoxGeometry(TOP_COURSE.halfX * 1.98, PLINTH_TOP, TOP_COURSE.halfZ * 1.98, 1.2, 0.05, 41),
        position: [0, PLINTH_TOP / 2, 0],
      },
    ]
    for (let i = 0; i < TEMPLE.steps.count; i++) {
      const top = (i + 1) * riser
      const front = TEMPLE.steps.startZ - i * TEMPLE.steps.tread
      const depth = front - STAIR_BACK_Z
      list.push({
        geo: createBoxGeometry(TEMPLE.steps.halfWidth * 2, top, depth, 1.2, 0.05, 50 + i),
        position: [0, top / 2, STAIR_BACK_Z + depth / 2],
      })
    }
    return list
  }, [])

  useEffect(() => () => disposeAll(cores.map((entry) => entry.geo)), [cores])

  return (
    <group name="temple-base">
      {cores.map((entry, index) => (
        <mesh
          key={index}
          geometry={entry.geo}
          material={carvedStoneMaterial()}
          position={entry.position}
          castShadow
          receiveShadow
        />
      ))}

      <StoneInstances
        placements={shellBlocks}
        material={plinthStoneMaterial()}
        variantCount={VARIANTS}
        blockOptions={{ amplitude: 0.055, detail: 2, chamfer: 0.45, seed: 17 }}
      />
      <StoneInstances
        placements={capBlocks}
        material={plinthStoneMaterial()}
        variantCount={VARIANTS}
        blockOptions={{ amplitude: 0.025, detail: 2, chamfer: 0.3, seed: 29 }}
      />
      <StoneInstances
        placements={stairBlocks}
        material={plinthStoneMaterial()}
        variantCount={VARIANTS}
        blockOptions={{ amplitude: 0.035, detail: 2, chamfer: 0.35, seed: 61 }}
      />
    </group>
  )
}

function buildBase() {
  const { masonry, steps } = TEMPLE
  const shellBlocks: BlockPlacement[] = []
  const capBlocks: BlockPlacement[] = []
  const stairBlocks: BlockPlacement[] = []

  // ---- Platform courses ---------------------------------------------------
  let y = 0
  PLINTH_COURSES.forEach((course, index) => {
    shellBlocks.push(
      ...buildBoxShell({
        halfX: course.halfX,
        halfZ: course.halfZ,
        height: course.height,
        thickness: 0.75,
        courseHeight: course.height,
        minBlockLength: 0.9,
        maxBlockLength: 2.1,
        overlap: masonry.overlap,
        variantCount: masonry.variantCount,
        seed: 1000 + index * 31,
        bonderChance: 0.3,
      }).map((p) => {
        p.position.y += y
        return p
      }),
    )

    const next = PLINTH_COURSES[index + 1]
    if (next) {
      capBlocks.push(
        ...buildLedgeRing({
          outerHalfX: course.halfX,
          outerHalfZ: course.halfZ,
          innerHalfX: next.halfX,
          innerHalfZ: next.halfZ,
          y: y + course.height,
          thickness: 0.16,
          overlap: masonry.overlap,
          variantCount: masonry.variantCount,
          seed: 2000 + index * 47,
        }),
      )
    }
    y += course.height
  })

  // ---- Paved top ----------------------------------------------------------
  // Rows of slabs across the whole platform. The building covers most of
  // them; what is left showing is the walkway round the shrine.
  const rowWidth = 1.15
  const rows = Math.ceil((TOP_COURSE.halfZ * 2) / rowWidth)
  const actualRow = (TOP_COURSE.halfZ * 2) / rows
  for (let r = 0; r < rows; r++) {
    capBlocks.push(
      ...buildFlatRun({
        axis: 'x',
        from: -TOP_COURSE.halfX,
        to: TOP_COURSE.halfX,
        across: -TOP_COURSE.halfZ + actualRow * (r + 0.5),
        width: actualRow,
        y: PLINTH_TOP + 0.04,
        thickness: 0.14,
        minLength: 1.0,
        maxLength: 2.1,
        overlap: masonry.overlap,
        variantCount: masonry.variantCount,
        seed: 2600 + r * 23,
      }),
    )
  }

  // ---- Approach stair -------------------------------------------------------
  const riser = PLINTH_TOP / steps.count
  for (let i = 0; i < steps.count; i++) {
    const top = (i + 1) * riser
    const front = steps.startZ - i * steps.tread

    // Riser face: one course of blocks across the front of the step.
    stairBlocks.push(
      ...buildBoxShell({
        halfX: steps.halfWidth,
        halfZ: 0.3,
        height: riser,
        thickness: 0.4,
        courseHeight: riser,
        minBlockLength: 0.8,
        maxBlockLength: 1.9,
        overlap: masonry.overlap,
        variantCount: masonry.variantCount,
        seed: 3000 + i * 53,
        faces: ['front'],
        bonderChance: 0.2,
      }).map((p) => {
        p.position.y += top - riser
        p.position.z += front - 0.3
        return p
      }),
    )

    // Tread: the strip of slab exposed between this riser and the next.
    stairBlocks.push(
      ...buildFlatRun({
        axis: 'x',
        from: -steps.halfWidth,
        to: steps.halfWidth,
        across: front - steps.tread / 2,
        width: steps.tread,
        y: top,
        thickness: 0.14,
        minLength: 0.9,
        maxLength: 1.8,
        overlap: masonry.overlap,
        variantCount: masonry.variantCount,
        seed: 4000 + i * 59,
      }),
    )
  }

  // ---- Stair cheek walls ---------------------------------------------------
  // Low parapets flanking the flight. They frame the approach and funnel the
  // eye - and the player - toward the doorway.
  const cheekTop = PLINTH_TOP + 0.55
  const runStart = STAIR_BACK_Z
  const runEnd = steps.startZ + 0.3
  const slope = PLINTH_TOP / (steps.startZ - runStart)
  for (const side of [-1, 1]) {
    const cheekX = side * (steps.halfWidth + 0.35)
    stairBlocks.push(
      ...buildFlatRun({
        axis: 'z',
        from: runStart,
        to: runEnd,
        across: cheekX,
        width: 0.7,
        y: cheekTop,
        thickness: 0.22,
        minLength: 0.9,
        maxLength: 1.8,
        overlap: masonry.overlap,
        variantCount: masonry.variantCount,
        seed: 5000 + side * 13,
      }),
    )

    const segments = 14
    for (let s = 0; s < segments; s++) {
      const t = s / segments
      const z = runEnd - (runEnd - runStart) * t
      const topY = Math.min(cheekTop, 0.55 + (steps.startZ - z) * slope + 0.1)
      const segLength = (runEnd - runStart) / segments + masonry.overlap
      stairBlocks.push({
        position: new THREE.Vector3(cheekX, topY / 2, z - segLength / 2),
        scale: new THREE.Vector3(0.7, Math.max(0.25, topY), segLength),
        rotation: new THREE.Euler(0, 0, 0),
        variant: (s + (side > 0 ? 2 : 4)) % masonry.variantCount,
        shade: 0.86 + (s % 3) * 0.06,
      })
    }
  }

  return { shellBlocks, capBlocks, stairBlocks }
}
