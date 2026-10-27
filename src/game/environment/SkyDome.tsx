/**
 * Sky, image-based lighting and cloud.
 *
 * Three jobs, all deliberately dependency-free:
 *
 * 1. **Visible sky** - drei's atmospheric `Sky`, which is a shader, not an
 *    asset, so nothing is fetched at runtime. Tuned low-turbidity and
 *    high-rayleigh for the deep blue of thin air at 3,500 m.
 * 2. **Environment lighting** - a procedurally painted equirectangular
 *    gradient run through `PMREMGenerator` and assigned to
 *    `scene.environment`. Without it, PBR metals (the kalash, the bells)
 *    render nearly black however bright the sun is. The usual fix is to
 *    download an HDRI; generating one locally keeps the build offline and
 *    costs a few milliseconds once.
 * 3. **Cloud** - two sprite layers. Low banks of valley mist that settle
 *    between the near ridges, and cumulus riding at the height of the
 *    massif. Both matter for scale: bare mountain geometry with clear air
 *    above it reads as a model, and the mist is what tells the eye the
 *    ridges are kilometres apart rather than metres.
 *
 * The sky box is smaller than the terrain on purpose. It is drawn with
 * `depthWrite: false`, so the mountains occlude it wherever they stand and
 * it fills whatever is left - which means its size only has to keep it
 * inside the camera's far plane, not outside the world.
 */
import { useEffect, useMemo, useRef } from 'react'
import { Sky } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { createRng, range } from '@/utils/random'
import { WORLD } from '@/game/config'

const SUN = new THREE.Vector3(...WORLD.lighting.sunPosition).normalize()

export function SkyDome() {
  return (
    <>
      <Sky
        distance={9000}
        sunPosition={[SUN.x, SUN.y, SUN.z]}
        turbidity={2.2}
        rayleigh={2.4}
        mieCoefficient={0.0032}
        mieDirectionalG={0.8}
      />
      <EnvironmentLighting />
      <ValleyMist />
      <Cumulus />
    </>
  )
}

/* ------------------------------------------------------------------ *
 * Image-based lighting
 * ------------------------------------------------------------------ */

function EnvironmentLighting() {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)

  useEffect(() => {
    const source = createSkyEquirectTexture()
    const pmrem = new THREE.PMREMGenerator(gl)
    pmrem.compileEquirectangularShader()
    const target = pmrem.fromEquirectangular(source)
    scene.environment = target.texture

    source.dispose()
    pmrem.dispose()

    return () => {
      scene.environment = null
      target.dispose()
    }
  }, [gl, scene])

  return null
}

/**
 * Paint an equirectangular sky: deep zenith blue fading to a pale, slightly
 * warm horizon, a dim ground half, and a soft solar disc placed to match the
 * directional light so highlights on metal line up with the cast shadows.
 */
function createSkyEquirectTexture(): THREE.Texture {
  const width = 256
  const height = 128
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return new THREE.Texture()

  const image = ctx.createImageData(width, height)

  const sunU = (Math.atan2(SUN.z, SUN.x) / (Math.PI * 2) + 0.5) % 1
  const sunV = Math.acos(THREE.MathUtils.clamp(SUN.y, -1, 1)) / Math.PI

  const zenith = new THREE.Color('#2a63bd')
  const horizon = new THREE.Color('#d8e7f4')
  // The ground half is mostly snow and pale rock here, so it bounces more
  // light back up than a lowland environment would.
  const groundNear = new THREE.Color('#9e9c93')
  const groundFar = new THREE.Color('#5d5a53')
  const color = new THREE.Color()

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1)
    for (let x = 0; x < width; x++) {
      const u = x / width

      if (v < 0.5) {
        const t = Math.pow(1 - v / 0.5, 0.65)
        color.copy(horizon).lerp(zenith, t)
      } else {
        const t = Math.min(1, (v - 0.5) / 0.35)
        color.copy(groundNear).lerp(groundFar, t)
      }

      let du = Math.abs(u - sunU)
      if (du > 0.5) du = 1 - du
      const dv = v - sunV
      const dist = Math.hypot(du * 2.2, dv)
      const glow = Math.exp(-dist * 9) * 2.4 + Math.exp(-dist * 48) * 9
      if (glow > 0.001) color.addScalar(glow)

      const o = (y * width + x) * 4
      image.data[o] = Math.min(255, color.r * 255)
      image.data[o + 1] = Math.min(255, color.g * 255)
      image.data[o + 2] = Math.min(255, color.b * 255)
      image.data[o + 3] = 255
    }
  }

  ctx.putImageData(image, 0, 0)
  const texture = new THREE.CanvasTexture(canvas)
  texture.mapping = THREE.EquirectangularReflectionMapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

/* ------------------------------------------------------------------ *
 * Cloud
 * ------------------------------------------------------------------ */

interface Puff {
  position: THREE.Vector3
  width: number
  height: number
  drift: number
}

interface CloudLayerSpec {
  name: string
  count: number
  radiusMin: number
  radiusMax: number
  heightMin: number
  heightMax: number
  widthMin: number
  widthMax: number
  /** Vertical squash: low banks are far flatter than cumulus. */
  flatten: number
  opacity: number
  tint: string
  driftSpeed: number
  /** Puffs past this distance from the centre wrap round to the far side. */
  wrap: number
  seed: number
  softness: number
}

/**
 * Billboarded puffs. Sprites rather than volumetrics: at these distances the
 * player cannot tell the difference, and each puff costs one transparent
 * quad instead of a raymarch.
 */
function CloudLayer({ spec }: { spec: CloudLayerSpec }) {
  const texture = useMemo(() => createPuffTexture(spec.seed, spec.softness), [spec.seed, spec.softness])
  const material = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        opacity: spec.opacity,
        fog: true,
        color: spec.tint,
      }),
    [texture, spec.opacity, spec.tint],
  )

  const puffs = useMemo<Puff[]>(() => {
    const rng = createRng(spec.seed)
    const list: Puff[] = []
    for (let i = 0; i < spec.count; i++) {
      const angle = rng() * Math.PI * 2
      // sqrt keeps the areal density even instead of crowding the centre.
      const radius = Math.sqrt(range(rng, (spec.radiusMin / spec.radiusMax) ** 2, 1)) * spec.radiusMax
      const width = range(rng, spec.widthMin, spec.widthMax)
      list.push({
        position: new THREE.Vector3(
          Math.cos(angle) * radius,
          range(rng, spec.heightMin, spec.heightMax),
          Math.sin(angle) * radius,
        ),
        width,
        height: width * spec.flatten * range(rng, 0.8, 1.25),
        drift: range(rng, 0.5, 1.5) * spec.driftSpeed * (rng() > 0.5 ? 1 : -1),
      })
    }
    return list
  }, [spec])

  const group = useRef<THREE.Group>(null)

  useEffect(
    () => () => {
      material.dispose()
      texture.dispose()
    },
    [material, texture],
  )

  useFrame((_, delta) => {
    const container = group.current
    if (!container) return
    const step = Math.min(delta, 1 / 20)
    for (let i = 0; i < container.children.length; i++) {
      const child = container.children[i]
      // Slow lateral drift keeps the skyline from feeling frozen.
      child.position.x += puffs[i].drift * step
      if (child.position.x > spec.wrap) child.position.x = -spec.wrap
      if (child.position.x < -spec.wrap) child.position.x = spec.wrap
    }
  })

  const [cx, , cz] = WORLD.courtyard.center

  return (
    <group ref={group} position={[cx, 0, cz]} name={spec.name}>
      {puffs.map((puff, index) => (
        <sprite
          key={index}
          position={puff.position}
          scale={[puff.width, puff.height, 1]}
          material={material}
          renderOrder={-10 + index * 0.01}
        />
      ))}
    </group>
  )
}

/**
 * Mist lying in the folds between the near and mid ridges. Wide, very flat
 * and faint - it should look like air, not like cotton wool.
 */
function ValleyMist() {
  const spec = useMemo<CloudLayerSpec>(
    () => ({
      name: 'valley-mist',
      // Few, faint and far. An earlier pass had these wide, close and at
      // half opacity, and they quietly greyed out the entire landscape -
      // the mountains looked washed out when the real cause was a wall of
      // sprites hanging in front of them.
      count: 9,
      radiusMin: 1100,
      radiusMax: 3400,
      heightMin: 60,
      heightMax: 280,
      widthMin: 700,
      widthMax: 1900,
      flatten: 0.09,
      opacity: 0.13,
      tint: '#eef4fb',
      driftSpeed: 2.2,
      wrap: 3000,
      seed: 4242,
      softness: 0.85,
    }),
    [],
  )
  return <CloudLayer spec={spec} />
}

/** Cumulus riding at the height of the massif's shoulders. */
function Cumulus() {
  const spec = useMemo<CloudLayerSpec>(
    () => ({
      name: 'cumulus',
      count: 14,
      radiusMin: 2000,
      radiusMax: 5600,
      // Above the massif's crest, so they read as sky rather than as a haze
      // layer sitting on the rock.
      heightMin: 1700,
      heightMax: 3200,
      widthMin: 700,
      widthMax: 1700,
      flatten: 0.4,
      opacity: 0.5,
      tint: '#ffffff',
      driftSpeed: 5,
      wrap: 6000,
      seed: 991,
      softness: 0.5,
    }),
    [],
  )
  return <CloudLayer spec={spec} />
}

/**
 * A soft, lumpy alpha blob.
 *
 * Several overlapping radial gradients rather than one, because a single
 * gradient reads as a smoke ring; the cluster gives a cumulus-like edge.
 * `softness` raises the falloff for mist and sharpens it for cumulus.
 */
function createPuffTexture(seed: number, softness: number): THREE.Texture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return new THREE.Texture()

  ctx.clearRect(0, 0, size, size)
  const rng = createRng(seed)
  const core = 0.5 * (1 - softness * 0.45)
  for (let i = 0; i < 10; i++) {
    const cx = range(rng, size * 0.26, size * 0.74)
    const cy = range(rng, size * 0.38, size * 0.64)
    const r = range(rng, size * 0.15, size * 0.32)
    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    gradient.addColorStop(0, `rgba(255,255,255,${core.toFixed(3)})`)
    gradient.addColorStop(0.55, `rgba(255,255,255,${(core * 0.45).toFixed(3)})`)
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}
