/**
 * Sky, image-based lighting and high cloud.
 *
 * Three jobs, all deliberately dependency-free:
 *
 * 1. **Visible sky** - drei's atmospheric `Sky`, which is a shader, not an
 *    asset, so nothing is fetched at runtime.
 * 2. **Environment lighting** - a procedurally painted equirectangular
 *    gradient run through `PMREMGenerator` and assigned to `scene.environment`.
 *    Without an environment map, PBR metals (the kalash, the bells) render
 *    nearly black no matter how bright the sun is. The usual fix is to
 *    download an HDRI; generating one locally keeps the build offline and
 *    costs a few milliseconds once.
 * 3. **Cloud banks** - soft billboards drifting below the peaks, which give
 *    the mountains a sense of scale that bare geometry cannot.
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
        distance={4500}
        sunPosition={[SUN.x, SUN.y, SUN.z]}
        turbidity={3.4}
        rayleigh={1.1}
        mieCoefficient={0.004}
        mieDirectionalG={0.82}
      />
      <EnvironmentLighting />
      <CloudBank />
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

  // Direction of the sun in equirect coordinates.
  const sunU = (Math.atan2(SUN.z, SUN.x) / (Math.PI * 2) + 0.5) % 1
  const sunV = Math.acos(THREE.MathUtils.clamp(SUN.y, -1, 1)) / Math.PI

  const zenith = new THREE.Color('#2f6cc4')
  const horizon = new THREE.Color('#dce9f3')
  const groundNear = new THREE.Color('#8e8778')
  const groundFar = new THREE.Color('#4a4740')
  const color = new THREE.Color()

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1)
    // v = 0 at the zenith, 1 at the nadir.
    for (let x = 0; x < width; x++) {
      const u = x / width

      if (v < 0.5) {
        const t = Math.pow(1 - v / 0.5, 0.65)
        color.copy(horizon).lerp(zenith, t)
      } else {
        const t = Math.min(1, (v - 0.5) / 0.35)
        color.copy(groundNear).lerp(groundFar, t)
      }

      // Soft solar disc and surrounding glow.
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
 * Clouds
 * ------------------------------------------------------------------ */

interface Puff {
  position: THREE.Vector3
  scale: number
  opacity: number
  drift: number
}

/**
 * Billboarded cloud puffs banked against the mountains. Sprites rather than
 * volumetrics: at this distance the player cannot tell, and the cost is a
 * single transparent draw per puff.
 */
function CloudBank() {
  const texture = useMemo(() => createPuffTexture(), [])
  const material = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        opacity: 0.8,
        fog: true,
        color: '#ffffff',
      }),
    [texture],
  )

  const puffs = useMemo<Puff[]>(() => {
    const rng = createRng(4242)
    const list: Puff[] = []
    for (let i = 0; i < 26; i++) {
      const angle = rng() * Math.PI * 2
      const radius = range(rng, 260, 760)
      list.push({
        position: new THREE.Vector3(
          Math.cos(angle) * radius,
          range(rng, 95, 290),
          Math.sin(angle) * radius,
        ),
        scale: range(rng, 150, 420),
        opacity: range(rng, 0.3, 0.72),
        drift: range(rng, 0.4, 1.4) * (rng() > 0.5 ? 1 : -1),
      })
    }
    return list
  }, [])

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
    for (let i = 0; i < container.children.length; i++) {
      const child = container.children[i]
      // Slow lateral drift keeps the skyline from feeling frozen.
      child.position.x += puffs[i].drift * delta * 0.9
      if (child.position.x > 900) child.position.x = -900
      if (child.position.x < -900) child.position.x = 900
    }
  })

  const [cx, , cz] = WORLD.courtyard.center

  return (
    <group ref={group} position={[cx, 0, cz]} name="clouds">
      {puffs.map((puff, index) => (
        <sprite
          key={index}
          position={puff.position}
          scale={[puff.scale, puff.scale * 0.42, 1]}
          material={material}
          // Sprites share one material, so per-puff opacity is faked through
          // scale and overlap rather than material state.
          renderOrder={-10 + index * 0.01}
        />
      ))}
    </group>
  )
}

/** A soft, lumpy alpha blob - one cloud puff. */
function createPuffTexture(): THREE.Texture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return new THREE.Texture()

  ctx.clearRect(0, 0, size, size)
  const rng = createRng(77)
  // Several overlapping radial gradients read as a cumulus edge; a single
  // gradient looks like a smoke ring.
  for (let i = 0; i < 9; i++) {
    const cx = range(rng, size * 0.28, size * 0.72)
    const cy = range(rng, size * 0.4, size * 0.62)
    const r = range(rng, size * 0.16, size * 0.3)
    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    gradient.addColorStop(0, 'rgba(255,255,255,0.5)')
    gradient.addColorStop(0.55, 'rgba(255,255,255,0.22)')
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
