/**
 * The entrance porch: a projecting stone vestibule on the front of the hall.
 *
 * This is where a visitor stops and looks closely, so it carries more detail
 * per square metre than anything else on the building, following the
 * reference render:
 *
 *   - a lime-washed white band along the foot of the walls;
 *   - a projecting stone jamb-and-lintel frame around the door, inside which
 *     concentric painted bands (green, red, yellow, blue) step back into the
 *     reveal;
 *   - a painted niche on each side of the door, each holding a small gilded
 *     seated figure;
 *   - a flat stone roof on a two-course cornice, edged with the same green
 *     band as the hall roof.
 *
 * The doors stand ajar onto darkness rather than onto a modelled interior.
 * The sanctum is a living place of worship with restricted access, and there
 * is no reference that would justify inventing one.
 */
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { createBoxGeometry, disposeAll } from '@/utils/geometry'
import {
  brassMaterial,
  carvedStoneMaterial,
  goldMaterial,
  ironMaterial,
  paintBlueMaterial,
  paintGreenMaterial,
  paintRedMaterial,
  paintWhiteMaterial,
  paintYellowMaterial,
  sanctumDarkMaterial,
  templeStoneMaterial,
  trimGreenMaterial,
  woodMaterial,
} from '@/game/systems/materials'
import { PLINTH_TOP, TEMPLE, TEMPLE_METRICS } from './templeConfig'
import { buildBoxShell, type BlockPlacement } from './masonry'
import { StoneInstances } from './StoneInstances'
import { makeSeatedFigure } from './TempleHall'

const VARIANTS = TEMPLE.masonry.variantCount
const { porch, doorway, hall } = TEMPLE

const BASE_Y = PLINTH_TOP
const FRONT_Z = TEMPLE_METRICS.porchFrontZ
/**
 * The porch shell is laid out as if it continued back into the hall wall, so
 * its side walls (which tuck between front and back faces) reach all the way
 * to the hall instead of stopping short and leaving a slot.
 */
const SHELL_BACK_Z = hall.frontZ - 0.8
const SHELL_CENTER_Z = (FRONT_Z + SHELL_BACK_Z) / 2
const SHELL_HALF_Z = (FRONT_Z - SHELL_BACK_Z) / 2

const DOOR_HALF = doorway.halfWidth
const JAMB_X = DOOR_HALF + 0.27
const JAMB_WIDTH = 0.48
const FRAME_HEIGHT = doorway.height + 0.25
/** Masonry opening: the door plus its stone frame. */
const OPENING_HALF = JAMB_X + JAMB_WIDTH / 2
const OPENING_TOP = FRAME_HEIGHT + 0.5

const WALL_TOP_Y = BASE_Y + porch.height
const CORNICE_COURSES = [
  { project: 0.16, height: 0.26 },
  { project: 0.32, height: 0.22 },
]
const CORNICE_TOP_Y = WALL_TOP_Y + CORNICE_COURSES.reduce((sum, c) => sum + c.height, 0)

const NICHE_X = 2.45

export function TemplePorch() {
  const { shellBlocks, corniceBlocks } = useMemo(() => buildPorch(), [])

  const geo = useMemo(() => {
    const roofDepth = porch.depth + 0.55
    return {
      jamb: createBoxGeometry(JAMB_WIDTH, FRAME_HEIGHT, 0.62, 0.9, 0.05, 211),
      capital: createBoxGeometry(JAMB_WIDTH + 0.22, 0.3, 0.8, 0.8, 0.05, 223),
      jambBase: createBoxGeometry(JAMB_WIDTH + 0.24, 0.38, 0.84, 0.8, 0.05, 227),
      lintel: createBoxGeometry(JAMB_X * 2 + JAMB_WIDTH + 0.3, 0.46, 0.76, 1, 0.05, 229),
      lintelCap: createBoxGeometry(JAMB_X * 2 + JAMB_WIDTH + 0.7, 0.2, 0.9, 1, 0.05, 233),
      threshold: createBoxGeometry(DOOR_HALF * 2 + 0.8, 0.16, 1.1, 0.9, 0.05, 241),
      bandV: new THREE.BoxGeometry(0.12, doorway.height + 0.04, 0.08),
      bandH: new THREE.BoxGeometry(DOOR_HALF * 2 + 0.24, 0.12, 0.08),
      leaf: createBoxGeometry(DOOR_HALF - 0.04, doorway.height - 0.22, 0.11, 1.1),
      stud: new THREE.SphereGeometry(0.05, 8, 6),
      cavity: createBoxGeometry(porch.halfX * 2 - 1.5, doorway.height + 0.8, FRONT_Z - hall.frontZ - 0.5, 2),
      roofSlab: createBoxGeometry(porch.halfX * 2 + 0.9, 0.22, roofDepth, 1.2, 0.04, 251),
      roofTrimFront: new THREE.BoxGeometry(porch.halfX * 2 + 1.0, 0.2, 0.12),
      roofTrimSide: new THREE.BoxGeometry(0.12, 0.2, roofDepth + 0.04),
      whiteFront: new THREE.BoxGeometry(porch.halfX - OPENING_HALF + 0.12, 0.52, 0.1),
      whiteSide: new THREE.BoxGeometry(0.1, 0.52, porch.depth + 0.04),
      nicheFrame: createBoxGeometry(1.0, 1.7, 0.24, 0.8, 0.05, 261),
      nicheInset: new THREE.PlaneGeometry(0.62, 1.22),
      nicheBandV: new THREE.BoxGeometry(0.08, 1.38, 0.05),
      nicheBandH: new THREE.BoxGeometry(0.78, 0.08, 0.05),
      deity: makeSeatedFigure(),
      emblem: makeTrishulEmblemGeometry(),
      bellBracket: new THREE.BoxGeometry(0.07, 0.07, 0.62),
      bellChain: new THREE.CylinderGeometry(0.015, 0.015, 0.5, 5),
      bell: makeBellGeometry(),
    }
  }, [])

  useEffect(() => () => disposeAll(Object.values(geo)), [geo])

  const frameMidY = BASE_Y + FRAME_HEIGHT / 2
  const lintelY = BASE_Y + FRAME_HEIGHT + 0.23
  const lintelCapY = lintelY + 0.33
  const roofDepth = porch.depth + 0.55
  const roofZ = hall.frontZ + roofDepth / 2

  return (
    <group name="temple-porch">
      {/* Dark interior seen through the door. */}
      <mesh
        geometry={geo.cavity}
        material={sanctumDarkMaterial()}
        position={[0, BASE_Y + (doorway.height + 0.8) / 2, hall.frontZ + (FRONT_Z - hall.frontZ - 0.5) / 2]}
      />

      <StoneInstances
        placements={shellBlocks}
        material={templeStoneMaterial()}
        variantCount={VARIANTS}
        blockOptions={{ amplitude: 0.045, detail: 2, chamfer: 0.4, seed: 701 }}
      />
      <StoneInstances
        placements={corniceBlocks}
        material={templeStoneMaterial()}
        variantCount={VARIANTS}
        blockOptions={{ amplitude: 0.03, detail: 2, chamfer: 0.28, seed: 733 }}
      />

      {/* ---- Flat roof ---- */}
      <mesh
        geometry={geo.roofSlab}
        material={carvedStoneMaterial()}
        position={[0, CORNICE_TOP_Y + 0.11, roofZ]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geo.roofTrimFront}
        material={trimGreenMaterial()}
        position={[0, CORNICE_TOP_Y + 0.11, hall.frontZ + roofDepth + 0.02]}
        castShadow
      />
      {[-1, 1].map((side) => (
        <mesh
          key={`roof-trim-${side}`}
          geometry={geo.roofTrimSide}
          material={trimGreenMaterial()}
          position={[side * (porch.halfX + 0.47), CORNICE_TOP_Y + 0.11, roofZ]}
          castShadow
        />
      ))}

      {/* ---- Lime-washed base band ---- */}
      {[-1, 1].map((side) => (
        <group key={`white-${side}`}>
          <mesh
            geometry={geo.whiteFront}
            material={paintWhiteMaterial()}
            position={[side * (OPENING_HALF + (porch.halfX - OPENING_HALF) / 2), BASE_Y + 0.28, FRONT_Z + 0.04]}
            receiveShadow
          />
          <mesh
            geometry={geo.whiteSide}
            material={paintWhiteMaterial()}
            position={[side * (porch.halfX + 0.04), BASE_Y + 0.28, hall.frontZ + porch.depth / 2]}
            receiveShadow
          />
        </group>
      ))}

      {/* ---- Stone door frame ---- */}
      {[-1, 1].map((side) => (
        <group key={`jamb-${side}`}>
          <mesh
            geometry={geo.jamb}
            material={carvedStoneMaterial()}
            position={[side * JAMB_X, frameMidY, FRONT_Z + 0.06]}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={geo.jambBase}
            material={paintWhiteMaterial()}
            position={[side * JAMB_X, BASE_Y + 0.19, FRONT_Z + 0.1]}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={geo.capital}
            material={carvedStoneMaterial()}
            position={[side * JAMB_X, BASE_Y + doorway.height + 0.05, FRONT_Z + 0.1]}
            castShadow
          />
        </group>
      ))}
      <mesh geometry={geo.lintel} material={carvedStoneMaterial()} position={[0, lintelY, FRONT_Z + 0.1]} castShadow receiveShadow />
      <mesh
        geometry={geo.lintelCap}
        material={carvedStoneMaterial()}
        position={[0, lintelCapY, FRONT_Z + 0.16]}
        castShadow
        receiveShadow
      />
      <mesh geometry={geo.emblem} material={goldMaterial()} position={[0, lintelCapY + 0.15, FRONT_Z + 0.32]} castShadow />

      {/* ---- Painted bands stepping into the reveal ---- */}
      <PaintedRing inset={0.0} depth={0.3} material={paintGreenMaterial()} geo={geo} />
      <PaintedRing inset={0.12} depth={0.2} material={paintRedMaterial()} geo={geo} />
      <PaintedRing inset={0.24} depth={0.1} material={paintYellowMaterial()} geo={geo} />
      <PaintedRing inset={0.36} depth={0.0} material={paintBlueMaterial()} geo={geo} />

      <mesh
        geometry={geo.threshold}
        material={carvedStoneMaterial()}
        position={[0, BASE_Y + 0.08, FRONT_Z - 0.15]}
        castShadow
        receiveShadow
      />

      {/* ---- Door leaves, standing ajar ---- */}
      {[-1, 1].map((side) => (
        <group key={`door-${side}`} position={[side * DOOR_HALF, 0, FRONT_Z - 0.55]} rotation={[0, -side * 0.45, 0]}>
          <mesh
            geometry={geo.leaf}
            material={woodMaterial()}
            position={[(-side * (DOOR_HALF - 0.04)) / 2, BASE_Y + doorway.height / 2 + 0.04, 0]}
            castShadow
            receiveShadow
          />
          {Array.from({ length: 4 }, (_, row) =>
            [0.3, 0.7].map((frac, col) => (
              <mesh
                key={`stud-${row}-${col}`}
                geometry={geo.stud}
                material={brassMaterial()}
                position={[-side * (DOOR_HALF - 0.04) * frac, BASE_Y + 0.6 + row * 0.8, 0.08]}
              />
            )),
          )}
        </group>
      ))}

      {/* ---- Painted niches either side of the door ---- */}
      {[-1, 1].map((side) => (
        <group key={`niche-${side}`} position={[side * NICHE_X, BASE_Y + 1.75, FRONT_Z + 0.08]}>
          <mesh geometry={geo.nicheFrame} material={carvedStoneMaterial()} castShadow receiveShadow />
          <mesh geometry={geo.nicheInset} material={sanctumDarkMaterial()} position={[0, -0.04, 0.125]} />
          {[-1, 1].map((edge) => (
            <mesh
              key={`nv-${edge}`}
              geometry={geo.nicheBandV}
              material={edge < 0 ? paintGreenMaterial() : paintRedMaterial()}
              position={[edge * 0.36, -0.04, 0.14]}
            />
          ))}
          <mesh geometry={geo.nicheBandH} material={paintYellowMaterial()} position={[0, 0.66, 0.14]} />
          <mesh geometry={geo.nicheBandH} material={paintRedMaterial()} position={[0, -0.74, 0.14]} />
          <mesh geometry={geo.deity} material={goldMaterial()} position={[0, -0.62, 0.2]} castShadow />
        </group>
      ))}

      {/* ---- Brass bells at the outer corners ---- */}
      {[-1, 1].map((side) => (
        <group key={`bell-${side}`} position={[side * (porch.halfX + 0.25), BASE_Y + 3.9, FRONT_Z + 0.2]}>
          <mesh geometry={geo.bellBracket} material={ironMaterial()} position={[0, 0, -0.25]} />
          <mesh geometry={geo.bellChain} material={ironMaterial()} position={[0, -0.25, 0.04]} />
          <mesh geometry={geo.bell} material={brassMaterial()} position={[0, -0.5, 0.04]} castShadow />
        </group>
      ))}
    </group>
  )
}

/**
 * One concentric painted moulding around the opening: two jambs and a head.
 * `depth` is how far it stands proud of the porch face, so successive rings
 * step back into the reveal.
 */
function PaintedRing({
  inset,
  depth,
  material,
  geo,
}: {
  inset: number
  depth: number
  material: THREE.Material
  geo: { bandV: THREE.BufferGeometry; bandH: THREE.BufferGeometry }
}) {
  const x = DOOR_HALF + 0.07 - inset
  const scaleX = (DOOR_HALF - inset) / DOOR_HALF
  const top = doorway.height + 0.02 - inset * 0.6
  return (
    <group position={[0, 0, FRONT_Z + depth]}>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          geometry={geo.bandV}
          material={material}
          position={[side * x, BASE_Y + top / 2, 0]}
          scale={[1, top / (doorway.height + 0.04), 1]}
          castShadow
        />
      ))}
      <mesh geometry={geo.bandH} material={material} position={[0, BASE_Y + top, 0]} scale={[scaleX, 1, 1]} castShadow />
    </group>
  )
}

function buildPorch() {
  const { masonry } = TEMPLE

  const shellBlocks: BlockPlacement[] = buildBoxShell({
    halfX: porch.halfX,
    halfZ: SHELL_HALF_Z,
    height: porch.height,
    thickness: 0.8,
    courseHeight: masonry.courseHeight,
    minBlockLength: masonry.minBlockLength,
    maxBlockLength: masonry.maxBlockLength,
    overlap: masonry.overlap,
    variantCount: masonry.variantCount,
    seed: 7700,
    bonderChance: 0.18,
    faces: ['front', 'left', 'right'],
    openings: {
      front: [{ x0: -OPENING_HALF, x1: OPENING_HALF, y0: 0, y1: OPENING_TOP }],
    },
  }).map((p) => {
    p.position.y += BASE_Y
    p.position.z += SHELL_CENTER_Z
    return p
  })

  const corniceBlocks: BlockPlacement[] = []
  let y = WALL_TOP_Y
  CORNICE_COURSES.forEach((course, index) => {
    corniceBlocks.push(
      ...buildBoxShell({
        halfX: porch.halfX + course.project,
        halfZ: SHELL_HALF_Z + course.project,
        height: course.height,
        thickness: 0.7,
        courseHeight: course.height,
        minBlockLength: 0.9,
        maxBlockLength: 2.0,
        overlap: masonry.overlap,
        variantCount: masonry.variantCount,
        seed: 7900 + index * 37,
        bonderChance: 0.3,
        faces: ['front', 'left', 'right'],
      }).map((p) => {
        p.position.y += y
        p.position.z += SHELL_CENTER_Z
        return p
      }),
    )
    y += course.height
  })

  // Corner pilasters on the porch front.
  const pilasterHeight = porch.height - 0.55
  const courses = Math.round(pilasterHeight / 0.58)
  const h = pilasterHeight / courses
  for (const side of [-1, 1]) {
    for (let c = 0; c < courses; c++) {
      corniceBlocks.push({
        position: new THREE.Vector3(side * (porch.halfX - 0.25), BASE_Y + 0.55 + c * h + h / 2, FRONT_Z - 0.25 + 0.1),
        scale: new THREE.Vector3(0.75, h + masonry.overlap, 0.7),
        rotation: new THREE.Euler(0, 0, 0),
        variant: (c + (side > 0 ? 1 : 3)) % masonry.variantCount,
        shade: 0.9 + (c % 4) * 0.04,
      })
    }
  }

  return { shellBlocks, corniceBlocks }
}

/* ------------------------------------------------------------------ *
 * Small geometry
 * ------------------------------------------------------------------ */

/** Lathe profile for a temple bell. */
function makeBellGeometry(): THREE.BufferGeometry {
  const profile: Array<[number, number]> = [
    [0.0, 0.0],
    [0.24, 0.02],
    [0.25, 0.08],
    [0.2, 0.17],
    [0.16, 0.32],
    [0.14, 0.44],
    [0.06, 0.5],
    [0.05, 0.58],
    [0.08, 0.64],
    [0.0, 0.66],
  ]
  const geo = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    16,
  )
  geo.translate(0, -0.33, 0)
  return geo
}

/**
 * A gilded trishul plaque over the lintel: shaft, crossbar and three prongs
 * merged into one geometry so it draws in a single call.
 */
function makeTrishulEmblemGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []

  const shaft = new THREE.BoxGeometry(0.07, 0.5, 0.06)
  shaft.translate(0, 0.25, 0)
  parts.push(shaft)

  const bar = new THREE.BoxGeometry(0.62, 0.07, 0.06)
  bar.translate(0, 0.52, 0)
  parts.push(bar)

  for (const offset of [-0.27, 0, 0.27]) {
    const prong = new THREE.ConeGeometry(0.055, offset === 0 ? 0.42 : 0.3, 6)
    prong.translate(offset, 0.55 + (offset === 0 ? 0.21 : 0.15), 0)
    parts.push(prong)
  }

  const merged = mergeSimple(parts)
  for (const part of parts) part.dispose()
  return merged
}

/** Minimal merge for primitives with matching attribute layouts. */
function mergeSimple(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []

  for (const geo of geometries) {
    const source = geo.index ? geo.toNonIndexed() : geo
    const p = source.attributes.position as THREE.BufferAttribute
    const n = source.attributes.normal as THREE.BufferAttribute
    const u = source.attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i))
      normals.push(n.getX(i), n.getY(i), n.getZ(i))
      uvs.push(u.getX(i), u.getY(i))
    }
    if (source !== geo) source.dispose()
  }

  const merged = new THREE.BufferGeometry()
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  merged.computeBoundingSphere()
  return merged
}
