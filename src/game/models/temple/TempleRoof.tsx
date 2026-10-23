/**
 * The hall roof and its front pediment.
 *
 * A shallow gable (~18 degrees) of overlapping stone slabs, edged with the
 * dark green painted band seen in the reference render. The front gable is
 * the temple's face: a triangular stone pediment carrying a semicircular
 * carved arch (torana), and inside it a carved human head - the feature
 * published descriptions single out as unusual for the shrine.
 *
 * The slab covering is laid as overlapping courses rather than one plane:
 * the stepped shadow line along each course is most of what tells the eye
 * the roof is stone and not sheet metal.
 */
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { createBoxGeometry, disposeAll } from '@/utils/geometry'
import {
  carvedStoneMaterial,
  goldMaterial,
  templeStoneMaterial,
  trimGreenMaterial,
} from '@/game/systems/materials'
import { createRng, range } from '@/utils/random'
import { TEMPLE, TEMPLE_METRICS } from './templeConfig'
import type { BlockPlacement } from './masonry'
import { StoneInstances } from './StoneInstances'

const VARIANTS = TEMPLE.masonry.variantCount
const { hall, roof } = TEMPLE

const ROOF_BASE_Y = TEMPLE_METRICS.roofBaseY
const HALF_SPAN = hall.halfX + roof.overhang
const PITCH_ANGLE = Math.atan2(roof.rise, HALF_SPAN)
const SLOPE_LENGTH = Math.hypot(HALF_SPAN, roof.rise)
const ROOF_FRONT_Z = hall.frontZ + roof.overhang
/** The roof stops at the tower; no overhang at the back. */
const ROOF_BACK_Z = hall.backZ
const RIDGE_Y = ROOF_BASE_Y + roof.rise

/** Z of each gable's masonry face: the pediment, and the rear end. */
const GABLE_PLANES_Z = [hall.frontZ - 0.4, ROOF_BACK_Z + 0.4]
const GABLE_BACKING_DEPTH = 0.6

/** Torana (carved arch) on the pediment. */
const ARCH_RADIUS = 1.7
const ARCH_BASE_Y = ROOF_BASE_Y - 0.06
const ARCH_Z = hall.frontZ + 0.1

export function TempleRoof() {
  const { slabs, gableBlocks, ridgeBlocks } = useMemo(() => buildRoof(), [])

  const geo = useMemo(() => {
    const deck = createBoxGeometry(SLOPE_LENGTH, 0.3, ROOF_FRONT_Z - ROOF_BACK_Z, 1.4, 0.04, 83)
    const rakeTrim = createBoxGeometry(SLOPE_LENGTH + 0.12, roof.trimHeight, 0.32, 1)
    const eaveTrim = createBoxGeometry(0.4, roof.trimHeight, ROOF_FRONT_Z - ROOF_BACK_Z, 1)
    const backing = createGableBacking(GABLE_BACKING_DEPTH)
    const finial = new THREE.ConeGeometry(0.2, 0.85, 10)
    const bracket = createBoxGeometry(0.85, 0.2, 0.26, 0.8, 0.05, 97)

    // Torana: an outer moulded ring, a scalloped inner edge, a recessed
    // tympanum, and the carved head with a radiating halo.
    const archRing = new THREE.TorusGeometry(ARCH_RADIUS, 0.15, 10, 32, Math.PI)
    const archInner = new THREE.TorusGeometry(ARCH_RADIUS - 0.24, 0.07, 8, 32, Math.PI)
    const tympanum = new THREE.CircleGeometry(ARCH_RADIUS - 0.12, 32, 0, Math.PI)
    const cusp = new THREE.SphereGeometry(0.085, 10, 8)
    const ray = new THREE.BoxGeometry(0.07, 0.5, 0.05)
    const head = new THREE.SphereGeometry(1, 20, 16)
    const crown = new THREE.CylinderGeometry(0.2, 0.27, 0.22, 14, 1, false, -Math.PI / 2, Math.PI)
    return { deck, rakeTrim, eaveTrim, backing, finial, bracket, archRing, archInner, tympanum, cusp, ray, head, crown }
  }, [])

  useEffect(() => () => disposeAll(Object.values(geo)), [geo])

  const deckZ = (ROOF_FRONT_Z + ROOF_BACK_Z) / 2
  const deckDepth = ROOF_FRONT_Z - ROOF_BACK_Z
  const mid = SLOPE_LENGTH / 2

  return (
    <group name="temple-roof">
      {/* Structural deck under each pitch, so no daylight shows through the
          gaps between slabs at grazing angles. */}
      {[-1, 1].map((side) => (
        <mesh
          key={`deck-${side}`}
          geometry={geo.deck}
          material={carvedStoneMaterial()}
          position={[
            side * (HALF_SPAN - Math.cos(PITCH_ANGLE) * mid),
            ROOF_BASE_Y + Math.sin(PITCH_ANGLE) * mid - 0.17,
            deckZ,
          ]}
          rotation={[0, 0, -side * PITCH_ANGLE]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Solid backing behind each gable's masonry, on the interior side. */}
      {GABLE_PLANES_Z.map((z, index) => (
        <mesh
          key={`backing-${index}`}
          geometry={geo.backing}
          material={carvedStoneMaterial()}
          position={[0, ROOF_BASE_Y, z + (index === 0 ? -1 : 1) * (0.425 + GABLE_BACKING_DEPTH / 2)]}
          castShadow
          receiveShadow
        />
      ))}

      <StoneInstances
        placements={slabs}
        material={templeStoneMaterial()}
        variantCount={VARIANTS}
        blockOptions={{ amplitude: 0.02, detail: 2, chamfer: 0.2, seed: 401 }}
      />
      <StoneInstances
        placements={gableBlocks}
        material={templeStoneMaterial()}
        variantCount={VARIANTS}
        blockOptions={{ amplitude: 0.045, detail: 2, chamfer: 0.35, seed: 457 }}
      />
      <StoneInstances
        placements={ridgeBlocks}
        material={templeStoneMaterial()}
        variantCount={VARIANTS}
        blockOptions={{ amplitude: 0.03, detail: 3, chamfer: 0.3, seed: 503 }}
      />

      {/* Painted band along both eaves... */}
      {[-1, 1].map((side) => (
        <mesh
          key={`eave-${side}`}
          geometry={geo.eaveTrim}
          material={trimGreenMaterial()}
          position={[side * (HALF_SPAN + 0.05), ROOF_BASE_Y + 0.08, deckZ]}
          castShadow
        />
      ))}

      {/* ...and following the rake of the front pediment. */}
      {[-1, 1].map((side) => (
        <mesh
          key={`rake-${side}`}
          geometry={geo.rakeTrim}
          material={trimGreenMaterial()}
          position={[
            side * (HALF_SPAN - Math.cos(PITCH_ANGLE) * mid),
            ROOF_BASE_Y + Math.sin(PITCH_ANGLE) * mid + 0.2,
            ROOF_FRONT_Z - 0.05,
          ]}
          rotation={[0, 0, -side * PITCH_ANGLE]}
          castShadow
        />
      ))}

      <mesh
        geometry={geo.finial}
        material={goldMaterial()}
        position={[0, RIDGE_Y + 0.5, ROOF_FRONT_Z - 0.4]}
        castShadow
      />

      {/* ---- Torana on the pediment ---- */}
      <group name="pediment-torana" position={[0, ARCH_BASE_Y, ARCH_Z]}>
        <mesh geometry={geo.tympanum} material={carvedStoneMaterial()} position={[0, 0, -0.06]} receiveShadow />
        <mesh geometry={geo.archRing} material={carvedStoneMaterial()} castShadow receiveShadow />
        <mesh geometry={geo.archInner} material={carvedStoneMaterial()} position={[0, 0, 0.02]} castShadow />
        {/* Scalloped edge just inside the ring. */}
        {Array.from({ length: 15 }, (_, i) => {
          const angle = (Math.PI * (i + 0.5)) / 15
          const r = ARCH_RADIUS - 0.36
          return (
            <mesh
              key={`cusp-${i}`}
              geometry={geo.cusp}
              material={carvedStoneMaterial()}
              position={[Math.cos(angle) * r, Math.sin(angle) * r, 0.02]}
              castShadow
            />
          )
        })}
        {/* Halo of rays behind the head. */}
        {Array.from({ length: 11 }, (_, i) => {
          const angle = (Math.PI * (i + 0.5)) / 11
          const r = 0.82
          return (
            <mesh
              key={`ray-${i}`}
              geometry={geo.ray}
              material={carvedStoneMaterial()}
              position={[Math.cos(angle) * r, 0.62 + Math.sin(angle) * r * 0.62, -0.02]}
              rotation={[0, 0, angle - Math.PI / 2]}
              castShadow
            />
          )
        })}
        {/* The carved head: face, crown and ears in shallow relief. */}
        <group position={[0, 0.66, 0.04]}>
          <mesh geometry={geo.head} material={carvedStoneMaterial()} scale={[0.26, 0.33, 0.14]} castShadow />
          <mesh
            geometry={geo.crown}
            material={carvedStoneMaterial()}
            position={[0, 0.34, -0.02]}
            castShadow
          />
          {[-1, 1].map((side) => (
            <mesh
              key={`ear-${side}`}
              geometry={geo.head}
              material={carvedStoneMaterial()}
              position={[side * 0.25, 0.02, -0.03]}
              scale={[0.06, 0.1, 0.05]}
              castShadow
            />
          ))}
          <mesh
            geometry={geo.head}
            material={carvedStoneMaterial()}
            position={[0, -0.03, 0.12]}
            scale={[0.045, 0.08, 0.05]}
            castShadow
          />
        </group>
      </group>

      <EaveBrackets depth={deckDepth} centerZ={deckZ} geometry={geo.bracket} />
    </group>
  )
}

/** Short stone corbels carrying the overhang, spaced along both eaves. */
function EaveBrackets({
  depth,
  centerZ,
  geometry,
}: {
  depth: number
  centerZ: number
  geometry: THREE.BufferGeometry
}) {
  const count = Math.floor(depth / 1.2)
  const brackets: Array<{ key: string; position: [number, number, number]; side: number }> = []
  for (const side of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      brackets.push({
        key: `${side}-${i}`,
        position: [side * (hall.halfX + 0.4), ROOF_BASE_Y - 0.22, centerZ - depth / 2 + 0.6 + i * (depth / count)],
        side,
      })
    }
  }

  return (
    <>
      {brackets.map((bracket) => (
        <mesh
          key={bracket.key}
          geometry={geometry}
          material={carvedStoneMaterial()}
          position={bracket.position}
          rotation={[0, 0, bracket.side * 0.12]}
          castShadow
          receiveShadow
        />
      ))}
    </>
  )
}

/* ------------------------------------------------------------------ *
 * Layout
 * ------------------------------------------------------------------ */

/**
 * Half-width of the gable at a height above the roof base.
 *
 * The outline follows the roof pitch (which springs from the eave, beyond the
 * wall face), clamped to the wall width. Following the wall corners instead
 * gives a steeper triangle than the roof, and the wedge between the two shows
 * the unlit underside of the roof deck as a black hole.
 */
function gableHalfWidth(height: number): number {
  return Math.min(hall.halfX, HALF_SPAN * (1 - height / roof.rise))
}

/** Solid backing cut to the gable outline, closing slivers between blocks. */
function createGableBacking(depth: number): THREE.BufferGeometry {
  const shoulder = roof.rise * (1 - hall.halfX / HALF_SPAN)
  const shape = new THREE.Shape()
  shape.moveTo(-hall.halfX, 0)
  shape.lineTo(hall.halfX, 0)
  shape.lineTo(hall.halfX, shoulder)
  shape.lineTo(0, roof.rise)
  shape.lineTo(-hall.halfX, shoulder)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 })
  geo.translate(0, 0, -depth / 2)
  geo.computeVertexNormals()
  return geo
}

function buildRoof() {
  const rng = createRng(9001)
  const { masonry } = TEMPLE
  const slabs: BlockPlacement[] = []
  const gableBlocks: BlockPlacement[] = []
  const ridgeBlocks: BlockPlacement[] = []

  const rowLength = SLOPE_LENGTH / roof.courses

  // ---- Slab courses up each pitch --------------------------------------------
  for (const side of [-1, 1]) {
    for (let r = 0; r < roof.courses; r++) {
      const s = (r + 0.5) * rowLength
      const x = side * (HALF_SPAN - Math.cos(PITCH_ANGLE) * s)
      const y = ROOF_BASE_Y + Math.sin(PITCH_ANGLE) * s
      // Each course laps the one below, so the shadow line steps up the roof.
      const lapLift = 0.05 * Math.cos(PITCH_ANGLE)

      let z = ROOF_BACK_Z
      while (z < ROOF_FRONT_Z - 0.01) {
        const remaining = ROOF_FRONT_Z - z
        let length = range(rng, 1.0, 1.9)
        if (remaining - length < 0.8) length = remaining
        length = Math.min(length, remaining)

        slabs.push({
          position: new THREE.Vector3(
            x + side * range(rng, -0.02, 0.02),
            y + lapLift + range(rng, -0.01, 0.01),
            z + length / 2,
          ),
          scale: new THREE.Vector3(rowLength * 1.18, roof.slabThickness, length + masonry.overlap),
          rotation: new THREE.Euler(0, range(rng, -0.012, 0.012), -side * PITCH_ANGLE),
          variant: Math.floor(rng() * masonry.variantCount) % masonry.variantCount,
          shade: range(rng, 0.8, 1.08),
        })
        z += length
      }
    }
  }

  // ---- Ridge capping -----------------------------------------------------------
  let z = ROOF_BACK_Z
  while (z < ROOF_FRONT_Z - 0.01) {
    const remaining = ROOF_FRONT_Z - z
    let length = range(rng, 0.9, 1.5)
    if (remaining - length < 0.7) length = remaining
    length = Math.min(length, remaining)
    ridgeBlocks.push({
      position: new THREE.Vector3(0, RIDGE_Y + 0.12, z + length / 2),
      scale: new THREE.Vector3(0.85, 0.36, length + masonry.overlap),
      rotation: new THREE.Euler(0, range(rng, -0.015, 0.015), 0),
      variant: Math.floor(rng() * masonry.variantCount) % masonry.variantCount,
      shade: range(rng, 0.84, 1.06),
    })
    z += length
  }

  // ---- Gable walls -----------------------------------------------------------
  // Clipped to the outline at mid-course: the half block that pokes past the
  // rake is buried under the roof covering, whereas clipping at the course
  // top would leave a stepped gap open to the sky.
  const gableCourses = Math.max(2, Math.round(roof.rise / masonry.courseHeight))
  const courseH = roof.rise / gableCourses
  for (const gableZ of GABLE_PLANES_Z) {
    for (let c = 0; c < gableCourses; c++) {
      const yBottom = c * courseH
      const halfWidth = gableHalfWidth(yBottom + courseH / 2)
      if (halfWidth < 0.2) continue

      let x = -halfWidth
      const phase = range(rng, 0.2, 0.9)
      let first = true
      while (x < halfWidth - 0.05) {
        const remaining = halfWidth - x
        let length = first ? Math.min(remaining, phase) : range(rng, 0.8, 1.6)
        first = false
        if (remaining - length < 0.5) length = remaining
        length = Math.min(length, remaining)

        gableBlocks.push({
          position: new THREE.Vector3(x + length / 2, ROOF_BASE_Y + yBottom + courseH / 2, gableZ),
          scale: new THREE.Vector3(length + masonry.overlap, courseH + masonry.overlap, 0.85),
          rotation: new THREE.Euler(0, range(rng, -0.02, 0.02), range(rng, -0.008, 0.008)),
          variant: Math.floor(rng() * masonry.variantCount) % masonry.variantCount,
          shade: range(rng, 0.82, 1.1),
        })
        x += length
      }
    }
  }

  return { slabs, gableBlocks, ridgeBlocks }
}
