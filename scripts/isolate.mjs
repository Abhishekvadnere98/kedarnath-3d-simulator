// Flat-colour the terrain so it is unambiguous which pixels are mountain
// and which are sky.
import puppeteer from 'puppeteer'
import fs from 'node:fs'
import path from 'node:path'

const out = process.argv[2] ?? './isolate'
fs.mkdirSync(out, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  defaultViewport: { width: 1024, height: 576 },
  protocolTimeout: 600000,
})
const page = await browser.newPage()
await page.goto('http://localhost:5180/', { waitUntil: 'networkidle0', timeout: 120000 })
await page.waitForFunction(() => !!window.__kedarnath?.store, { timeout: 30000 })
await page.evaluate(() => window.__kedarnath.store.getState().setQuality('low'))
const [btn] = await page.$$('xpath/.//button[contains(., "Enter Temple Grounds")]')
await btn.click()
await page.waitForFunction(() => window.__kedarnath?.store?.getState().phase === 'playing', {
  timeout: 300000, polling: 500,
})
await page.addStyleTag({ content: '.overlay{display:none!important}' })
await page.evaluate(() => { window.__kedarnath.flags.freeCamera = true })

const frames = (n) =>
  page.evaluate((n) => new Promise((res) => {
    let c = 0
    const tick = () => (++c >= n ? res() : requestAnimationFrame(tick))
    requestAnimationFrame(tick)
  }), n)

const setCamera = (pos, look) =>
  page.evaluate((pos, look) => {
    const { camera } = window.__kedarnath.three
    camera.position.set(...pos)
    camera.lookAt(...look)
    camera.fov = 55
    camera.updateProjectionMatrix()
  }, pos, look)

const shot = async (name) => {
  await frames(4)
  await page.screenshot({ path: path.join(out, `${name}.png`) })
  console.log('shot', name)
}

await setCamera([4.5, 2.3, 44], [0, 12, -60])
await sleep(400)

await page.evaluate(() => {
  const { scene } = window.__kedarnath.three
  const g = scene.getObjectByName('valley-terrain')
  const [meadow, mountains] = g.children
  meadow.material.color.set('#20c020')
  meadow.material.map = null
  meadow.material.vertexColors = false
  meadow.material.envMapIntensity = 0
  meadow.material.needsUpdate = true
  mountains.material.color.set('#ff2020')
  mountains.material.vertexColors = false
  mountains.material.envMapIntensity = 0
  mountains.material.needsUpdate = true
  for (const n of ['valley-mist', 'cumulus']) {
    const o = scene.getObjectByName(n)
    if (o) o.visible = false
  }
})
await shot('A-flat-nocloud')

await page.evaluate(() => {
  window.__kedarnath.three.scene.getObjectByName('valley-terrain').visible = false
})
await shot('B-sky-only')

// How much of the massif actually exists in front of the camera?
const stats = await page.evaluate(() => {
  const g = window.__kedarnath.three.scene.getObjectByName('valley-terrain')
  const m = g.children[1]
  const pos = m.geometry.attributes.position
  let maxY = -Infinity
  let maxYNorth = -Infinity
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    if (y > maxY) maxY = y
    // Due north of the courtyard, within a 40 degree wedge.
    const dx = pos.getX(i)
    const dz = pos.getZ(i) - 14
    const r = Math.hypot(dx, dz)
    if (r > 500 && -dz / r > 0.76 && y > maxYNorth) maxYNorth = y
  }
  return {
    mountainVerts: pos.count,
    maxHeightAnywhere: Math.round(maxY),
    maxHeightNorthWedge: Math.round(maxYNorth),
    fog: window.__kedarnath.three.scene.fog
      ? { density: window.__kedarnath.three.scene.fog.density, color: '#' + window.__kedarnath.three.scene.fog.color.getHexString() }
      : null,
  }
})
console.log(JSON.stringify(stats))

await browser.close()
