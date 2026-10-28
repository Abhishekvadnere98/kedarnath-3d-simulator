/**
 * The water surface: a ribbon following the centreline.
 *
 * Flow is one scrolling normal map and nothing else. That is a deliberate
 * choice for this pass - no reflection probe, no refraction, no depth fade,
 * no per-frame vertex work. The entire animation cost is advancing a texture
 * offset once per frame, and at the distance this is seen from it reads as
 * moving water.
 *
 * Surface height comes from `riverSurfaceY`, the same function the channel
 * carve is derived from, so the ribbon cannot float above its bed or sink
 * beneath it. The two were separate curves in the first draft and the water
 * ended up buried for half its length.
 */
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { riverWaterMaterial } from '@/game/systems/materials'
import { riverSurfaceY } from './riverCarve'
import { RIVER, riverCenterX, riverHalfWidth } from './riverPath'

/** World size of one texture tile. */
const TILE = 11
/** How fast the ripple pattern travels downstream, in tiles per second. */
const FLOW_SPEED = 0.08
/** Spacing of ribbon cross-sections along the course. */
const STEP = 8
/** Columns across the ribbon. More than two so the meander does not facet. */
const COLUMNS = 6

function buildRibbon(): THREE.BufferGeometry {
  const from = RIVER.startZ + RIVER.ribbonInset
  const to = RIVER.endZ - RIVER.ribbonInset
  const rows = Math.max(2, Math.round((to - from) / STEP))

  const positions: number[] = []
  const uvs: number[] = []

  for (let r = 0; r <= rows; r++) {
    const z = from + ((to - from) * r) / rows
    const centre = riverCenterX(z)
    // Slightly wider than the water's nominal width, so the edge is buried
    // in the shingle rather than ending in mid-air against the bank.
    const half = riverHalfWidth(z) * 1.06
    const y = riverSurfaceY(z)

    for (let c = 0; c <= COLUMNS; c++) {
      const t = (c / COLUMNS) * 2 - 1
      positions.push(centre + t * half, y, z)
      // v runs along the course, so scrolling it moves the water downstream.
      uvs.push((t * half) / TILE, z / TILE)
    }
  }

  const stride = COLUMNS + 1
  const index: number[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < COLUMNS; c++) {
      const i0 = r * stride + c
      const i1 = i0 + 1
      const i2 = i0 + stride
      const i3 = i2 + 1
      // Wound so the face points +Y, the same trap the terrain grid hit.
      index.push(i0, i2, i1, i1, i2, i3)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

export function RiverWater() {
  const geometry = useMemo(() => buildRibbon(), [])
  const material = riverWaterMaterial()
  const offset = useRef(0)

  useEffect(() => () => geometry.dispose(), [geometry])

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 1 / 20)
    offset.current -= delta * FLOW_SPEED
    // Normal and roughness are separate texture objects on the same material,
    // so both need the offset or the ripples and the sheen slide apart.
    const maps = [material.normalMap, material.roughnessMap, material.map]
    for (const map of maps) {
      if (map) map.offset.y = offset.current
    }
  })

  return <mesh name="river-water" geometry={geometry} material={material} receiveShadow />
}
