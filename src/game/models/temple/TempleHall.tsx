/**
 * The mandapa: the pilgrims' hall between the porch and the sanctum tower.
 *
 * Plain, heavy ashlar walls. Published descriptions stress that the exterior
 * is unadorned - the carving is inside - so the hall carries only structural
 * articulation: a projecting moulded base, corner pilasters, a two-course
 * cornice, and one painted niche on each flank (as in the reference render).
 *
 * Two small things do most of the work. The walls are **battered**, leaning
 * in by about 1% of their height, as every old high-altitude stone building
 * does; a dead-vertical wall reads as modern even when the eye cannot say
 * why. And the cornice projects past the wall face, so the roof line throws a
 * hard shadow band across the stonework instead of meeting it flush.
 */
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { createBoxGeometry, disposeAll } from '@/utils/geometry'
import {
  carvedStoneMaterial,
  goldMaterial,
  paintRedMaterial,
  paintYellowMaterial,
  sanctumDarkMaterial,
  templeStoneMaterial,
} from '@/game/systems/materials'
import { PLINTH_TOP, TEMPLE } from './templeConfig'
import { buildBoxShell, type BlockPlacement } from './masonry'
import { StoneInstances } from './StoneInstances'

const VARIANTS = TEMPLE.masonry.variantCount
/** Inward lean of the wall faces, as a fraction of height. */
const BATTER = 0.012

const HALL = TEMPLE.hall
export const HALL_CENTER_Z = (HALL.frontZ + HALL.backZ) / 2
export const HALL_HALF_Z = (HALL.frontZ - HALL.backZ) / 2
const WALL_THICKNESS = 0.95

export function TempleHall() {
  const { wallBlocks, trimBlocks } = useMemo(() => buildHall(), [])

  const geo = useMemo(
    () => ({
      core: createBoxGeometry(
        (HALL.halfX - WALL_THICKNESS * 0.6) * 2,
        HALL.height,
        (HALL_HALF_Z - WALL_THICKNESS * 0.6) * 2,
        1.3,
        0.04,
        71,
      ),
      nicheFrame: createBoxGeometry(1.5, 2.3, 0.3, 0.8, 0.05, 73),
      nicheInset: new THREE.PlaneGeometry(0.9, 1.7),
      nicheBand: new THREE.BoxGeometry(1.14, 0.1, 0.06),
      nicheBandV: new THREE.BoxGeometry(0.1, 1.86, 0.06),
      deity: makeSeatedFigure(),
    }),
    [],
  )

  useEffect(() => () => disposeAll(Object.values(geo)), [geo])

  return (
    <group name="temple-hall">
      <mesh
        geometry={geo.core}
        material={carvedStoneMaterial()}
        position={[0, PLINTH_TOP + HALL.height / 2, HALL_CENTER_Z]}
        castShadow
        receiveShadow
      />

      <StoneInstances
        placements={wallBlocks}
        material={templeStoneMaterial()}
        variantCount={VARIANTS}
        blockOptions={{ amplitude: 0.05, detail: 2, chamfer: 0.4, seed: 101 }}
      />
      <StoneInstances
        placements={trimBlocks}
        material={templeStoneMaterial()}
        variantCount={VARIANTS}
        blockOptions={{ amplitude: 0.032, detail: 2, chamfer: 0.28, seed: 211 }}
      />

      {/* One painted niche on each flank. */}
      {[-1, 1].map((side) => {
        const y = PLINTH_TOP + 2.0
        const lean = 1 - ((y - PLINTH_TOP) / HALL.height) * BATTER
        const x = side * (HALL.halfX * lean + 0.12)
        return (
          <group key={side} position={[x, y, HALL_CENTER_Z + 0.4]} rotation={[0, side * (Math.PI / 2), 0]}>
            <mesh geometry={geo.nicheFrame} material={carvedStoneMaterial()} castShadow receiveShadow />
            <mesh geometry={geo.nicheInset} material={sanctumDarkMaterial()} position={[0, -0.05, 0.155]} />
            {[-1, 1].map((edge) => (
              <mesh
                key={`v-${edge}`}
                geometry={geo.nicheBandV}
                material={edge < 0 ? paintRedMaterial() : paintYellowMaterial()}
                position={[edge * 0.52, -0.05, 0.17]}
              />
            ))}
            <mesh geometry={geo.nicheBand} material={paintRedMaterial()} position={[0, 0.88, 0.17]} />
            <mesh geometry={geo.nicheBand} material={paintYellowMaterial()} position={[0, -0.98, 0.17]} />
            <mesh geometry={geo.deity} material={goldMaterial()} position={[0, -0.85, 0.24]} castShadow />
          </group>
        )
      })}
    </group>
  )
}

function buildHall() {
  const { masonry } = TEMPLE
  const base = PLINTH_TOP

  // ---- Walls --------------------------------------------------------------
  const wallBlocks = buildBoxShell({
    halfX: HALL.halfX,
    halfZ: HALL_HALF_Z,
    height: HALL.height,
    thickness: WALL_THICKNESS,
    courseHeight: masonry.courseHeight,
    minBlockLength: masonry.minBlockLength,
    maxBlockLength: masonry.maxBlockLength,
    overlap: masonry.overlap,
    variantCount: masonry.variantCount,
    seed: 6100,
    bonderChance: 0.16,
  })

  for (const block of wallBlocks) {
    const lean = 1 - (block.position.y / HALL.height) * BATTER
    block.position.x *= lean
    block.position.z = block.position.z * lean + HALL_CENTER_Z
    block.position.y += base
  }

  const trimBlocks: BlockPlacement[] = []

  // ---- Moulded base --------------------------------------------------------
  // Two projecting courses at the foot of the wall.
  const baseCourses = [
    { project: 0.24, height: 0.36 },
    { project: 0.12, height: 0.28 },
  ]
  let baseY = base
  baseCourses.forEach((course, index) => {
    trimBlocks.push(
      ...buildBoxShell({
        halfX: HALL.halfX + course.project,
        halfZ: HALL_HALF_Z + course.project,
        height: course.height,
        thickness: 0.7,
        courseHeight: course.height,
        minBlockLength: 1.0,
        maxBlockLength: 2.2,
        overlap: masonry.overlap,
        variantCount: masonry.variantCount,
        seed: 6300 + index * 41,
        bonderChance: 0.3,
      }).map((p) => {
        p.position.y += baseY
        p.position.z += HALL_CENTER_Z
        return p
      }),
    )
    baseY += course.height
  })

  // ---- Cornice --------------------------------------------------------------
  const wallTopLean = 1 - BATTER
  let corniceY = base + HALL.height
  TEMPLE.cornice.courses.forEach((course, index) => {
    trimBlocks.push(
      ...buildBoxShell({
        halfX: HALL.halfX * wallTopLean + course.project,
        halfZ: HALL_HALF_Z * wallTopLean + course.project,
        height: course.height,
        thickness: 0.8,
        courseHeight: course.height,
        minBlockLength: 1.0,
        maxBlockLength: 2.2,
        overlap: masonry.overlap,
        variantCount: masonry.variantCount,
        seed: 6500 + index * 73,
        bonderChance: 0.35,
      }).map((p) => {
        p.position.y += corniceY
        p.position.z += HALL_CENTER_Z
        return p
      }),
    )
    corniceY += course.height
  })

  // ---- Corner pilasters ----------------------------------------------------
  // Vertical strips standing proud of the wall, from the base moulding to the
  // underside of the cornice.
  const pilasterHeight = HALL.height - 0.64
  const courses = Math.round(pilasterHeight / 0.58)
  const h = pilasterHeight / courses
  const corners: Array<[number, number]> = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ]
  corners.forEach(([sx, sz], index) => {
    for (let c = 0; c < courses; c++) {
      const y = base + 0.64 + c * h + h / 2
      const lean = 1 - ((y - base) / HALL.height) * BATTER
      trimBlocks.push({
        position: new THREE.Vector3(
          sx * (HALL.halfX * lean + 0.08),
          y,
          HALL_CENTER_Z + sz * (HALL_HALF_Z * lean + 0.08),
        ),
        scale: new THREE.Vector3(1.2, h + masonry.overlap, 1.2),
        rotation: new THREE.Euler(0, 0, 0),
        variant: (c + index) % masonry.variantCount,
        shade: 0.9 + ((c * 7 + index) % 5) * 0.04,
      })
    }
  })

  return { wallBlocks, trimBlocks }
}

/**
 * A small seated deity silhouette for the niches - a lathe-turned body on a
 * pedestal with a head and halo. Read at niche scale it is a figure; up close
 * it is deliberately undetailed rather than an invented likeness.
 */
export function makeSeatedFigure(): THREE.BufferGeometry {
  const profile: Array<[number, number]> = [
    [0.0, 0.0],
    [0.2, 0.0],
    [0.2, 0.08],
    [0.15, 0.1],
    [0.19, 0.22],
    [0.15, 0.36],
    [0.1, 0.44],
    [0.06, 0.47],
    [0.09, 0.52],
    [0.09, 0.6],
    [0.05, 0.66],
    [0.0, 0.67],
  ]
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    14,
  )
}
