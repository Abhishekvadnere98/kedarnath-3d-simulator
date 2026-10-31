/**
 * The scene's material library.
 *
 * Materials are created once and shared by every mesh that needs them, which
 * keeps shader-program count (and therefore compile hitches) low. Each entry
 * is memoised behind a getter so nothing is built until the loading screen
 * asks for it.
 *
 * Two conventions worth knowing:
 *
 * - **Textured materials use a near-white `color`.** The procedural texture
 *   already carries the tone; the material colour only multiplies it *down*.
 *   The first pass of this file used mid-grey colours on top of mid-grey
 *   textures, and the product came out at under 10% albedo - every stone in
 *   the scene read as wet slate.
 * - **`aoMap` is pinned to UV channel 0.** Since three r151 the AO map samples
 *   channel 1 by default, and all of our geometry carries a single UV set.
 */
import * as THREE from 'three'
import {
  getAshlarTextures,
  getWaterTextures,
  getClothTextures,
  getGroundTextures,
  getPavingTextures,
  getRockTextures,
  getTempleStoneTextures,
  getTrailStoneTextures,
  getWoodTextures,
  tiled,
  type PbrTextureSet,
} from '@/utils/textures'

const registry: THREE.Material[] = []
const resetters: Array<() => void> = []

function track<T extends THREE.Material>(material: T): T {
  registry.push(material)
  return material
}

/**
 * Memoise a factory and register a reset hook, so `disposeMaterials` can both
 * free the GPU resources and clear the cache. Without the reset, a later
 * rebuild would hand out already-disposed materials.
 */
function memo<T>(factory: () => T): () => T {
  let value: T | undefined
  resetters.push(() => {
    value = undefined
  })
  return () => {
    if (value === undefined) value = factory()
    return value
  }
}

/** Apply a texture set to a standard material, fixing the AO channel. */
function applySet(material: THREE.MeshStandardMaterial, set: PbrTextureSet) {
  material.map = set.map
  material.normalMap = set.normalMap
  material.roughnessMap = set.roughnessMap
  material.aoMap = set.aoMap
  material.aoMap.channel = 0
  material.aoMapIntensity = 0.85
  return material
}

/** Flat painted surface - pigment on plaster or timber. */
function paint(color: string, roughness = 0.66) {
  return track(new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, envMapIntensity: 0.6 }))
}

/* ------------------------------------------------------------------ *
 * Stone
 * ------------------------------------------------------------------ */

/**
 * Temple masonry for instanced blocks. `vertexColors` is on because each
 * block instance carries its own tint; without it a wall of instances reads
 * as one flat grey mass.
 */
export const templeStoneMaterial = memo(() =>
  track(
    applySet(
      new THREE.MeshStandardMaterial({
        color: '#ebe6dc',
        roughness: 1,
        metalness: 0,
        vertexColors: true,
        normalScale: new THREE.Vector2(1.2, 1.2),
        envMapIntensity: 0.6,
      }),
      getTempleStoneTextures(),
    ),
  ),
)

/** Same stone without per-instance tint, for one-off carved pieces. */
export const carvedStoneMaterial = memo(() =>
  track(
    applySet(
      new THREE.MeshStandardMaterial({
        color: '#e3ded4',
        roughness: 0.95,
        metalness: 0,
        normalScale: new THREE.Vector2(1.1, 1.1),
        envMapIntensity: 0.55,
      }),
      getTempleStoneTextures(),
    ),
  ),
)

/**
 * Coursed ashlar for the tower: one continuous surface whose block joints
 * live in the texture rather than in geometry.
 */
export const ashlarStoneMaterial = memo(() =>
  track(
    applySet(
      new THREE.MeshStandardMaterial({
        color: '#ece7de',
        roughness: 1,
        metalness: 0,
        normalScale: new THREE.Vector2(1.35, 1.35),
        envMapIntensity: 0.6,
      }),
      getAshlarTextures(),
    ),
  ),
)

/** Slightly darker stone for the platform and steps that take foot traffic. */
export const plinthStoneMaterial = memo(() =>
  track(
    applySet(
      new THREE.MeshStandardMaterial({
        color: '#d4cfc5',
        roughness: 0.92,
        metalness: 0,
        vertexColors: true,
        normalScale: new THREE.Vector2(1.1, 1.1),
        envMapIntensity: 0.5,
      }),
      tiled(getTempleStoneTextures(), 1.6),
    ),
  ),
)

export const pavingMaterial = memo(() =>
  track(
    applySet(
      new THREE.MeshStandardMaterial({
        color: '#e6e1d8',
        roughness: 1,
        metalness: 0,
        envMapIntensity: 0.45,
      }),
      tiled(getPavingTextures(), 13),
    ),
  ),
)

/** The pilgrim path. Its UVs are in tiles of ground, so the texture needs no `repeat`. */
export const trailStoneMaterial = memo(() =>
  track(
    applySet(
      new THREE.MeshStandardMaterial({
        color: '#efeae0',
        roughness: 1,
        metalness: 0,
        envMapIntensity: 0.45,
      }),
      getTrailStoneTextures(),
    ),
  ),
)

export const rockMaterial = memo(() =>
  track(
    applySet(
      new THREE.MeshStandardMaterial({
        color: '#ebe8e2',
        roughness: 1,
        metalness: 0,
        vertexColors: true,
        normalScale: new THREE.Vector2(1.3, 1.3),
        envMapIntensity: 0.45,
      }),
      getRockTextures(),
    ),
  ),
)

/**
 * The alpine meadow the courtyard sits in.
 *
 * Tiling is driven by the terrain's world-space UVs rather than by a texture
 * `repeat`, so one tile is a fixed number of metres however the mesh is
 * shaped. `vertexColors` carries the turf-to-scree-to-soil variation painted
 * by `terrainPalette`; anything else drawn with this material therefore
 * needs a colour attribute of its own.
 */
export const meadowMaterial = memo(() =>
  track(
    applySet(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 1,
        metalness: 0,
        vertexColors: true,
        normalScale: new THREE.Vector2(0.45, 0.45),
        envMapIntensity: 0.45,
      }),
      tiled(getGroundTextures(), 1),
    ),
  ),
)

/**
 * The mountains beyond the meadow.
 *
 * Vertex colour only - no texture map. An earlier version tiled the rock
 * texture using the terrain's world-space XZ UVs, which is fine on gentle
 * ground but smears into vertical streaks on anything steep, because a
 * planar projection has no horizontal extent to map across a cliff. Since
 * the nearest of these surfaces is 460 m away and most are kilometres out,
 * the texture was contributing nothing but that artefact. The altitude and
 * snow ramp in `terrainPalette` does all the visible work.
 */
export const alpineRockMaterial = memo(() =>
  track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.97,
      metalness: 0,
      vertexColors: true,
      envMapIntensity: 0.55,
    }),
  ),
)

/* ------------------------------------------------------------------ *
 * Paint
 *
 * Colours sampled from the reference render: the dark green along the hall
 * roof edges, the maroon chhatri roof, and the red / yellow / green / blue
 * bands of the doorway and niche surrounds.
 * ------------------------------------------------------------------ */

/** Dark green band along the hall's eaves and gable rake. */
export const trimGreenMaterial = memo(() => paint('#2c5443', 0.6))
/** Maroon roof of the chhatri crowning the tower. */
export const paintMaroonMaterial = memo(() => paint('#6a1f1b', 0.6))
export const paintRedMaterial = memo(() => paint('#a4292a'))
export const paintYellowMaterial = memo(() => paint('#d6a12c', 0.58))
export const paintGreenMaterial = memo(() => paint('#2f7a4c'))
export const paintBlueMaterial = memo(() => paint('#2a5ea6'))
/** Lime-washed base band around the porch. */
export const paintWhiteMaterial = memo(() => paint('#ece8df', 0.82))

/* ------------------------------------------------------------------ *
 * Metal, timber, cloth
 * ------------------------------------------------------------------ */

/** Gold-polished copper - the kalash and finials. */
export const goldMaterial = memo(() =>
  track(
    new THREE.MeshStandardMaterial({
      color: '#e0ad3a',
      roughness: 0.24,
      metalness: 1,
      envMapIntensity: 1.35,
    }),
  ),
)

export const brassMaterial = memo(() =>
  track(
    new THREE.MeshStandardMaterial({
      color: '#bf9445',
      roughness: 0.32,
      metalness: 0.95,
      envMapIntensity: 1.15,
    }),
  ),
)

/**
 * River shingle: the washed gravel bed and banks.
 *
 * A material of its own rather than a tint on the terrain, because the
 * terrain mesh cannot carry it. Its polar grid steps 16-27 m out at the
 * river, and the shingle band is only about 20 m wide, so a vertex colour
 * there is interpolated away to nothing.
 */
export const riverShingleMaterial = memo(() =>
  track(
    applySet(
      new THREE.MeshStandardMaterial({
        color: "#8f887c",
        roughness: 1,
        metalness: 0,
        normalScale: new THREE.Vector2(0.9, 0.9),
        envMapIntensity: 0.4,
      }),
      tiled(getRockTextures(), 1),
    ),
  ),
)

/**
 * River water.
 *
 * Low roughness and a strong environment response, because almost everything
 * a river looks like is the sky reflected in it. The normal map is scrolled
 * by `RiverWater`; the texture clone belongs to this material, so nothing
 * else in the scene is dragged along with it.
 */
export const riverWaterMaterial = memo(() =>
  track(
    applySet(
      new THREE.MeshStandardMaterial({
        color: "#7f98a6",
        roughness: 0.18,
        metalness: 0.04,
        normalScale: new THREE.Vector2(1.6, 1.6),
        envMapIntensity: 1.25,
      }),
      tiled(getWaterTextures(), 1),
    ),
  ),
)

/** Dark, close-grained stone - the Nandi and other sculpture. */
export const darkStoneMaterial = memo(() =>
  track(
    applySet(
      new THREE.MeshStandardMaterial({
        color: '#5a5d60',
        roughness: 0.55,
        metalness: 0.04,
        normalScale: new THREE.Vector2(0.7, 0.7),
        envMapIntensity: 0.95,
      }),
      tiled(getTempleStoneTextures(), 3),
    ),
  ),
)

/** Warm lamp glass, lit from within. */
export const lampGlassMaterial = memo(() =>
  track(
    new THREE.MeshStandardMaterial({
      color: '#ffd9a0',
      emissive: new THREE.Color('#ffb347'),
      emissiveIntensity: 1.2,
      roughness: 0.25,
      metalness: 0,
    }),
  ),
)

export const ironMaterial = memo(() =>
  track(new THREE.MeshStandardMaterial({ color: '#2b2d31', roughness: 0.55, metalness: 0.75 })),
)

export const woodMaterial = memo(() =>
  track(
    applySet(
      new THREE.MeshStandardMaterial({ color: '#c49a68', roughness: 0.72, metalness: 0 }),
      getWoodTextures(),
    ),
  ),
)

/** Saffron flags - double sided. */
export const clothMaterial = memo(() =>
  track(
    applySet(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.95,
        metalness: 0,
        side: THREE.DoubleSide,
      }),
      getClothTextures(),
    ),
  ),
)

/** Near-black interior seen through openings, so they read as deep. */
export const sanctumDarkMaterial = memo(() =>
  track(
    new THREE.MeshStandardMaterial({
      color: '#0b0a09',
      roughness: 1,
      metalness: 0,
      side: THREE.DoubleSide,
    }),
  ),
)

/* ------------------------------------------------------------------ *
 * Character
 * ------------------------------------------------------------------ */

/**
 * The pilgrim's outfit: a down jacket, cargo trousers and trekking boots,
 * with a saffron scarf - the one splash of colour that marks a yatri.
 */
export const characterMaterials = memo(() => {
  const fabric = (color: string, roughness = 0.86) =>
    track(new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, envMapIntensity: 0.5 }))
  return {
    skin: track(
      new THREE.MeshStandardMaterial({ color: '#b97f58', roughness: 0.62, metalness: 0, envMapIntensity: 0.5 }),
    ),
    lips: fabric('#8e4f41', 0.55),
    eyes: track(new THREE.MeshStandardMaterial({ color: '#1a1410', roughness: 0.25, metalness: 0 })),
    hair: fabric('#17110d', 0.8),
    jacket: fabric('#263547', 0.78),
    jacketPanel: fabric('#1b2633', 0.8),
    zip: track(new THREE.MeshStandardMaterial({ color: '#9aa1a8', roughness: 0.35, metalness: 0.8 })),
    shirt: fabric('#8a8f86'),
    trousers: fabric('#6c624c', 0.9),
    pocket: fabric('#5e5541', 0.9),
    boots: fabric('#3b2d23', 0.72),
    soles: fabric('#1d1b19', 0.9),
    pack: fabric('#4b4a3a', 0.84),
    packAccent: fabric('#c8642a', 0.8),
    strap: fabric('#26282a', 0.8),
    buckle: track(new THREE.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.45, metalness: 0.3 })),
    scarf: fabric('#e3802a', 0.92),
    mat: fabric('#7a2f2a', 0.88),
  }
})

/**
 * Release every material built this session and clear the caches, so a
 * later rebuild starts clean.
 */
export function disposeMaterials() {
  for (const material of registry) material.dispose()
  registry.length = 0
  for (const reset of resetters) reset()
}
