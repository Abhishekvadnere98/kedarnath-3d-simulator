/**
 * The shikhara: the tower over the sanctum, and the chhatri and kalash that
 * crown it.
 *
 * The body is one procedural mesh, built ring by ring:
 *
 * - **Plan.** A square whose every face is broken into five vertical
 *   projections - a wide central bhadra, a pratiratha either side, and the
 *   corner karna - separated by narrow recesses. Extruded up the tower, those
 *   offsets become the vertical ribs that give the reference tower its
 *   texture from across the courtyard.
 * - **Profile.** `towerScaleAt` keeps the walls nearly upright for the lower
 *   half and draws them in sharply above: the convex, bullet-like rekha
 *   silhouette, not a straight pyramid and not the stepped tiers of the first
 *   draft.
 * - **Bands.** Heavy mouldings at the foot, a projecting string course every
 *   storey, and a neck band under the crown, added as radial offsets so they
 *   follow the curve.
 *
 * Block joints come from the ashlar texture rather than geometry: at ~13k
 * triangles the tower is the single most detailed mesh in the scene, and
 * modelling each block on a curved surface would multiply that tenfold for
 * no gain at viewing distance.
 *
 * The crown follows published descriptions and the reference render: a
 * wooden, copper-clad chhatri on painted pillars under a maroon roof, topped
 * by the gold-polished kalash.
 */
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { createBoxGeometry, disposeAll } from '@/utils/geometry'
import {
  ashlarStoneMaterial,
  carvedStoneMaterial,
  goldMaterial,
  paintGreenMaterial,
  paintMaroonMaterial,
  paintRedMaterial,
  paintYellowMaterial,
  sanctumDarkMaterial,
} from '@/game/systems/materials'
import { PLINTH_TOP, TEMPLE, towerScaleAt } from './templeConfig'
import { makeSeatedFigure } from './TempleHall'

const TOWER = TEMPLE.shikhara
const TOP_Y = PLINTH_TOP + TOWER.height
/** World size of one ashlar texture tile (four 0.55 m courses). */
const ASHLAR_TILE = 2.2

/**
 * One quadrant of the plan, in unit coordinates, from the +X axis round to
 * the +Z axis. Each face reads (centre -> corner): bhadra 1.00, recess 0.93,
 * pratiratha 0.97, recess 0.91, karna 0.955. The other three quadrants are
 * rotations of this one.
 */
const QUADRANT: Array<[number, number]> = [
  [1.0, 0],
  [1.0, 0.3],
  [0.93, 0.3],
  [0.93, 0.38],
  [0.97, 0.38],
  [0.97, 0.66],
  [0.91, 0.66],
  [0.91, 0.73],
  [0.955, 0.73],
  [0.955, 0.955],
  [0.73, 0.955],
  [0.73, 0.91],
  [0.66, 0.91],
  [0.66, 0.97],
  [0.38, 0.97],
  [0.38, 0.93],
  [0.3, 0.93],
  [0.3, 1.0],
  [0, 1.0],
]

/** Projecting bands: [from, to, outward offset in metres]. */
function bandIntervals(): Array<[number, number, number]> {
  const bands: Array<[number, number, number]> = [
    // Moulded base (khura, kumbha, kalasha...), heaviest at the bottom.
    [0, 0.35, 0.32],
    [0.35, 0.6, 0.2],
    [0.6, 0.85, 0.28],
    [0.85, 1.25, 0.1],
    [1.25, 1.45, 0.22],
    [1.45, 1.6, 0.12],
  ]
  // A string course every storey.
  for (let h = 1.6 + 1.85; h < TOWER.height - 0.8; h += 1.85) bands.push([h, h + 0.14, 0.08])
  // Neck band under the crown.
  bands.push([TOWER.height - 0.4, TOWER.height, 0.14])
  return bands
}

/** Closed plan outline, counter-clockwise seen from above, in unit coordinates. */
function planOutline(): Array<[number, number]> {
  const loop: Array<[number, number]> = []
  for (let k = 0; k < 4; k++) {
    QUADRANT.forEach(([x, z], index) => {
      if (k > 0 && index === 0) return
      let px = x
      let pz = z
      // Rotate by k quarter turns: (x, z) -> (-z, x).
      for (let r = 0; r < k; r++) [px, pz] = [-pz, px]
      loop.push([px, pz])
    })
  }
  loop.pop() // The last point closes back onto the first.
  return loop
}

/**
 * Build the tower body.
 *
 * Non-indexed on purpose: every quad gets its own face normal, which keeps
 * the rib edges and band ledges crisp. The curve is sampled finely enough
 * that the faceting between rings is not visible.
 */
function createTowerBodyGeometry(): THREE.BufferGeometry {
  const outline = planOutline()
  const bands = bandIntervals()
  const offsetAt = (h: number) => {
    for (const [from, to, offset] of bands) if (h >= from && h < to) return offset
    return 0
  }

  // Ring heights: every band edge, plus regular samples for the curve.
  const heights = new Set<number>([0, TOWER.height])
  for (const [from, to] of bands) {
    heights.add(from)
    heights.add(Math.min(to, TOWER.height))
  }
  for (let h = 1.6; h < TOWER.height; h += 0.45) heights.add(+h.toFixed(4))
  const sorted = [...heights].sort((a, b) => a - b)

  // At a band edge the offset jumps, so emit two rings at the same height -
  // the quad between them is the ledge.
  const rings: Array<{ h: number; offset: number }> = []
  const epsilon = 1e-4
  for (const h of sorted) {
    const below = h === 0 ? offsetAt(0) : offsetAt(h - epsilon)
    const above = h >= TOWER.height ? 0 : offsetAt(h + epsilon)
    rings.push({ h, offset: below })
    if (Math.abs(above - below) > 1e-6) rings.push({ h, offset: above })
  }
  // A final inset ring closes the top edge inwards under the cornice slab.
  rings.push({ h: TOWER.height, offset: -0.4 })

  const ringPoint = (index: number, ring: { h: number; offset: number }) => {
    const [ux, uz] = outline[index % outline.length]
    const s = towerScaleAt(ring.h)
    return [ux * (TOWER.halfX * s + ring.offset), ring.h, uz * (TOWER.halfZ * s + ring.offset)] as const
  }

  const positions: number[] = []
  const uvs: number[] = []

  for (let r = 0; r < rings.length - 1; r++) {
    const ringA = rings[r]
    const ringB = rings[r + 1]
    let perimeterA = 0
    let perimeterB = 0

    for (let i = 0; i < outline.length; i++) {
      const a0 = ringPoint(i, ringA)
      const a1 = ringPoint(i + 1, ringA)
      const b0 = ringPoint(i, ringB)
      const b1 = ringPoint(i + 1, ringB)
      const lengthA = Math.hypot(a1[0] - a0[0], a1[2] - a0[2])
      const lengthB = Math.hypot(b1[0] - b0[0], b1[2] - b0[2])

      // Wall quad A0 A1 B1 B0, wound so the face points outward.
      const vA0 = [perimeterA / ASHLAR_TILE, ringA.h / ASHLAR_TILE]
      const vA1 = [(perimeterA + lengthA) / ASHLAR_TILE, ringA.h / ASHLAR_TILE]
      const vB0 = [perimeterB / ASHLAR_TILE, ringB.h / ASHLAR_TILE]
      const vB1 = [(perimeterB + lengthB) / ASHLAR_TILE, ringB.h / ASHLAR_TILE]

      positions.push(...a0, ...b1, ...a1, ...a0, ...b0, ...b1)
      uvs.push(...vA0, ...vB1, ...vA1, ...vA0, ...vB0, ...vB1)

      perimeterA += lengthA
      perimeterB += lengthB
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.translate(0, PLINTH_TOP, 0)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

/* ------------------------------------------------------------------ *
 * Crown
 * ------------------------------------------------------------------ */

const CROWN_HALF_X = TOWER.halfX * TOWER.topScale + 0.14
const CROWN_HALF_Z = TOWER.halfZ * TOWER.topScale + 0.14
const PAVILION_HALF_X = CROWN_HALF_X - 0.45
const PAVILION_HALF_Z = CROWN_HALF_Z - 0.45
const PAVILION_BASE_Y = TOP_Y + 0.3
const PAVILION_TOP_Y = PAVILION_BASE_Y + TOWER.pavilion.height
const COLUMN_SEGMENTS: Array<{ height: number; paint: 'red' | 'yellow' | 'green' }> = [
  { height: 0.45, paint: 'red' },
  { height: 0.55, paint: 'yellow' },
  { height: 0.45, paint: 'green' },
]

function columnPositions(): Array<[number, number]> {
  const xs = [-1, -1 / 3, 1 / 3, 1].map((t) => t * PAVILION_HALF_X)
  const zs = [-1, -1 / 3, 1 / 3, 1].map((t) => t * PAVILION_HALF_Z)
  const out: Array<[number, number]> = []
  for (const x of xs) {
    out.push([x, -PAVILION_HALF_Z], [x, PAVILION_HALF_Z])
  }
  for (const z of zs.slice(1, -1)) {
    out.push([-PAVILION_HALF_X, z], [PAVILION_HALF_X, z])
  }
  return out
}

/** The gold kalash: a turned pot with a flared lip and a tapering neck. */
function makeKalashGeometry(): THREE.BufferGeometry {
  const profile: Array<[number, number]> = [
    [0.0, 0.0],
    [0.3, 0.0],
    [0.36, 0.1],
    [0.3, 0.2],
    [0.46, 0.36],
    [0.5, 0.54],
    [0.42, 0.72],
    [0.24, 0.84],
    [0.3, 0.92],
    [0.19, 1.0],
    [0.12, 1.08],
    [0.08, 1.18],
    [0.0, 1.22],
  ]
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    24,
  )
}

/* ------------------------------------------------------------------ *
 * Component
 * ------------------------------------------------------------------ */

/** Height of the sukanasa niche on the tower's front face. */
const NICHE_H = 11.0

export function TempleShikhara() {
  const geo = useMemo(() => {
    const roofHalf = Math.max(PAVILION_HALF_X, PAVILION_HALF_Z) + TOWER.pavilion.overhang
    const pyramid = new THREE.CylinderGeometry(0.32, roofHalf * Math.SQRT2, 0.85, 4, 1)
    pyramid.rotateY(Math.PI / 4)
    return {
      body: createTowerBodyGeometry(),
      crownSlab: createBoxGeometry(CROWN_HALF_X * 2 + 0.5, 0.3, CROWN_HALF_Z * 2 + 0.5, 1, 0.05, 131),
      pavilionCore: createBoxGeometry(PAVILION_HALF_X * 1.7, TOWER.pavilion.height, PAVILION_HALF_Z * 1.7, 1),
      column: new THREE.CylinderGeometry(0.1, 0.1, 1, 10),
      capital: new THREE.BoxGeometry(0.3, 0.12, 0.3),
      friezeX: new THREE.BoxGeometry(PAVILION_HALF_X * 2 + 0.3, 0.16, 0.12),
      friezeZ: new THREE.BoxGeometry(0.12, 0.16, PAVILION_HALF_Z * 2 + 0.3),
      roofSlab: createBoxGeometry(
        (PAVILION_HALF_X + TOWER.pavilion.overhang) * 2,
        0.22,
        (PAVILION_HALF_Z + TOWER.pavilion.overhang) * 2,
        1,
      ),
      pyramid,
      amalaka: new THREE.SphereGeometry(0.46, 18, 10),
      kalash: makeKalashGeometry(),
      spike: new THREE.ConeGeometry(0.07, 0.6, 8),
      // Sukanasa niche.
      nicheFrame: createBoxGeometry(1.6, 2.1, 0.9, 0.8, 0.05, 141),
      nicheInset: new THREE.PlaneGeometry(1.0, 1.4),
      nicheStripe: new THREE.BoxGeometry(1.7, 0.12, 0.95),
      nicheRoof: new THREE.CylinderGeometry(0.2, 1.25, 0.5, 4, 1),
      nicheSpire: new THREE.ConeGeometry(0.1, 0.7, 8),
      figure: makeSeatedFigure(),
    }
  }, [])

  useEffect(() => () => disposeAll(Object.values(geo)), [geo])

  const columns = useMemo(() => columnPositions(), [])
  const paint = { red: paintRedMaterial(), yellow: paintYellowMaterial(), green: paintGreenMaterial() }

  const roofSlabY = PAVILION_TOP_Y + 0.11
  const pyramidY = roofSlabY + 0.11 + 0.425
  const amalakaY = pyramidY + 0.425 + 0.12
  const kalashY = amalakaY + 0.2

  // Front face of the tower at the niche height (centre projection).
  const nicheFaceZ = TOWER.halfZ * towerScaleAt(NICHE_H)
  const nicheY = PLINTH_TOP + NICHE_H

  return (
    <group name="temple-shikhara" position={[0, 0, TOWER.centerZ]}>
      <mesh geometry={geo.body} material={ashlarStoneMaterial()} castShadow receiveShadow />

      {/* ---- Crown ---- */}
      <mesh
        geometry={geo.crownSlab}
        material={carvedStoneMaterial()}
        position={[0, TOP_Y + 0.15, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geo.pavilionCore}
        material={sanctumDarkMaterial()}
        position={[0, PAVILION_BASE_Y + TOWER.pavilion.height / 2, 0]}
      />

      {columns.map(([x, z], index) => {
        let y = PAVILION_BASE_Y
        return (
          <group key={`column-${index}`} position={[x, 0, z]}>
            {COLUMN_SEGMENTS.map((segment, s) => {
              const centre = y + segment.height / 2
              y += segment.height
              return (
                <mesh
                  key={s}
                  geometry={geo.column}
                  material={paint[segment.paint]}
                  position={[0, centre, 0]}
                  scale={[1, segment.height, 1]}
                  castShadow
                />
              )
            })}
            <mesh geometry={geo.capital} material={paint.yellow} position={[0, PAVILION_TOP_Y - 0.06, 0]} castShadow />
          </group>
        )
      })}

      {/* Painted frieze under the chhatri roof. */}
      {[-1, 1].map((side) => (
        <group key={`frieze-${side}`}>
          <mesh
            geometry={geo.friezeX}
            material={paint.yellow}
            position={[0, PAVILION_TOP_Y - 0.08, side * (PAVILION_HALF_Z + 0.08)]}
          />
          <mesh
            geometry={geo.friezeZ}
            material={paint.yellow}
            position={[side * (PAVILION_HALF_X + 0.08), PAVILION_TOP_Y - 0.08, 0]}
          />
        </group>
      ))}

      <mesh geometry={geo.roofSlab} material={paintMaroonMaterial()} position={[0, roofSlabY, 0]} castShadow receiveShadow />
      <mesh geometry={geo.pyramid} material={paintMaroonMaterial()} position={[0, pyramidY, 0]} castShadow />

      <mesh geometry={geo.amalaka} material={goldMaterial()} position={[0, amalakaY, 0]} scale={[1, 0.5, 1]} castShadow />
      <mesh geometry={geo.kalash} material={goldMaterial()} position={[0, kalashY, 0]} castShadow />
      <mesh geometry={geo.spike} material={goldMaterial()} position={[0, kalashY + 1.22 + 0.3, 0]} castShadow />

      {/* ---- Sukanasa niche on the front face, above the hall roof ---- */}
      <group position={[0, nicheY, nicheFaceZ + 0.3]}>
        <mesh geometry={geo.nicheFrame} material={carvedStoneMaterial()} castShadow receiveShadow />
        <mesh geometry={geo.nicheInset} material={sanctumDarkMaterial()} position={[0, 0.05, 0.455]} />
        <mesh geometry={geo.figure} material={goldMaterial()} position={[0, -0.6, 0.5]} scale={1.6} castShadow />
        {/* Painted stripes under the niche, as in the reference. */}
        <mesh geometry={geo.nicheStripe} material={paint.green} position={[0, -1.11, 0]} />
        <mesh geometry={geo.nicheStripe} material={paint.yellow} position={[0, -1.23, 0]} />
        <mesh geometry={geo.nicheStripe} material={paint.red} position={[0, -1.35, 0]} />
        <mesh
          geometry={geo.nicheRoof}
          material={paintMaroonMaterial()}
          position={[0, 1.3, 0]}
          rotation={[0, Math.PI / 4, 0]}
          castShadow
        />
        <mesh geometry={geo.nicheSpire} material={goldMaterial()} position={[0, 1.9, 0]} castShadow />
      </group>
    </group>
  )
}
