// Check the trail and the Bhim Shila: numbers first, then real walks through
// the physics, then fixed screenshots. Needs the dev server on port 5180.
//
//   node scripts/verify-trail.mjs ./trail-views
import puppeteer from 'puppeteer'
import fs from 'node:fs'
import path from 'node:path'

const out = process.argv[2] ?? './trail-views'
fs.mkdirSync(out, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  defaultViewport: { width: 880, height: 495 },
  protocolTimeout: 900000,
})
const page = await browser.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))

await page.goto('http://localhost:5180/', { waitUntil: 'networkidle0', timeout: 120000 })
await page.waitForFunction(() => !!window.__kedarnath?.store, { timeout: 30000 })

// ---- Numbers ---------------------------------------------------------------
const numbers = await page.evaluate(async () => {
  const { valleyHeightAt } = await import('/src/game/models/terrain/valleyHeight.ts')
  const t = await import('/src/game/models/trail/trailPath.ts')
  const rc = await import('/src/game/models/river/riverCarve.ts')
  const rp = await import('/src/game/models/river/riverPath.ts')

  const rows = []
  let climbsTowardTemple = true
  let worstPoke = -Infinity
  let steepest = 0
  let minX = Infinity
  let maxX = -Infinity
  let last = null
  for (let z = t.TRAIL.startZ; z <= t.TRAIL.endZ; z += 3) {
    const y = t.trailSurfaceY(z)
    const x = t.trailCenterX(z)
    minX = Math.min(minX, x)
    maxX = Math.max(maxX, x)
    if (last !== null) {
      if (y > last + 1e-6) climbsTowardTemple = false
      steepest = Math.max(steepest, (last - y) / 3)
    }
    last = y
    for (const o of [-2, 0, 2]) worstPoke = Math.max(worstPoke, valleyHeightAt(x + o, z) - y)
  }
  for (const z of [50, 100, 200, 300, 400, 500, 600, 650]) {
    const x = t.trailCenterX(z)
    const y = t.trailSurfaceY(z)
    const rz = Math.min(z, rp.RIVER.endZ - rp.RIVER.ribbonInset)
    rows.push({
      z,
      pathX: +x.toFixed(1),
      pathY: +y.toFixed(1),
      ground: +valleyHeightAt(x, z).toFixed(1),
      east60: +valleyHeightAt(x + 60, z).toFixed(1),
      east140: +valleyHeightAt(x + 140, z).toFixed(1),
      water: +rc.riverSurfaceY(rz).toFixed(1),
    })
  }

  const courtyard = []
  for (let a = 0; a < 16; a++) {
    const ang = (a / 16) * Math.PI * 2
    for (const r of [0, 20, 40, 52]) courtyard.push(valleyHeightAt(Math.cos(ang) * r, 14 + Math.sin(ang) * r))
  }

  return {
    climbsTowardTemple,
    worstPoke: +worstPoke.toFixed(3),
    steepest: +steepest.toFixed(4),
    xRange: [+minX.toFixed(1), +maxX.toFixed(1)],
    courtyard: [+Math.min(...courtyard).toFixed(3), +Math.max(...courtyard).toFixed(3)],
    rows,
    path: Array.from({ length: 70 }, (_, i) => {
      const z = 47 + i * 10
      return [t.trailCenterX(z), t.trailSurfaceY(z), z]
    }),
  }
})
const { path: pathPts, ...report } = numbers
console.table(report.rows)
delete report.rows
console.log(report)

// ---- Into the game ---------------------------------------------------------
await page.evaluate(() => window.__kedarnath.store.getState().setQuality('low'))
const [btn] = await page.$$('xpath/.//button[contains(., "Enter Temple Grounds")]')
await btn.click()
await page.waitForFunction(() => window.__kedarnath?.store?.getState().phase === 'playing', {
  timeout: 600000, polling: 500,
})
await page.waitForFunction(() => window.__kedarnath?.runtime?.cameraScripted === false, {
  timeout: 300000, polling: 500,
})

// Walks run on a tiny canvas: SwiftShader's cost follows the pixel count, and
// at full size a 16 s walk covered about 6 m.
await page.setViewport({ width: 120, height: 68 })

const place = (x, y, z, yaw) =>
  page.evaluate((x, y, z, yaw) => {
    const k = window.__kedarnath
    k.body.setTranslation({ x, y, z }, true)
    k.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    k.runtime.cameraYaw = yaw
  }, x, y, z, yaw)

const where = () =>
  page.evaluate(() => {
    const p = window.__kedarnath.runtime.position
    return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), grounded: window.__kedarnath.runtime.grounded }
  })

const setYaw = (yaw) => page.evaluate((yaw) => { window.__kedarnath.runtime.cameraYaw = yaw }, yaw)

/** Hold W for a while, optionally steering. Sprinting covers ground faster in a slow renderer. */
async function walk(ms, steer) {
  await page.keyboard.down('KeyW')
  await page.keyboard.down('ShiftLeft')
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (steer) await setYaw(steer(await where()))
    await sleep(400)
  }
  await page.keyboard.up('ShiftLeft')
  await page.keyboard.up('KeyW')
  await sleep(300)
  return where()
}

const yawToward = (from, tx, tz) => Math.atan2(-(tx - from.x), -(tz - from.z))
const nextOnPath = (p) => {
  const ahead = [...pathPts].reverse().find((q) => q[2] < p.z - 5)
  return ahead ?? [0, 0, 20]
}
const followPath = (p) => {
  const q = nextOnPath(p)
  return yawToward(p, q[0], q[2])
}
const startAt = (i) => {
  const [x, y, z] = pathPts[i]
  return [x, y + 1.2, z]
}

const results = {}

// Up the path, three stretches, the last through the gap into the courtyard.
for (const [name, i] of [['low-end', 59], ['middle', 30], ['into-courtyard', 3]]) {
  const [x, y, z] = startAt(i)
  await place(x, y, z, 0)
  await sleep(1500)
  const from = await where()
  const to = await walk(14000, followPath)
  results[name] = { from, to, movedNorth: +(from.z - to.z).toFixed(1), climbed: +(to.y - from.y).toFixed(2) }
}

// Step off the stones and back on: the ramp must let the player climb back.
{
  const [x, y, z] = pathPts[20]
  await place(x + 7, y + 1.2, z, Math.PI / 2)
  await sleep(1500)
  const from = await where()
  const to = await walk(7000)
  results.acrossPath = { from, to, crossed: to.x < x - 3 }
}

// Corridor edge and the low end.
{
  const [x, y, z] = pathPts[35]
  await place(x + 18, y + 1.2, z, -Math.PI / 2)
  await sleep(1500)
  const to = await walk(9000)
  results.corridorEdge = { pathX: +x.toFixed(1), to, offset: +(to.x - x).toFixed(1) }
}
{
  const [x, y] = pathPts[60]
  await place(x, y + 1.2, 642, Math.PI)
  await sleep(1500)
  results.lowEnd = await walk(9000)
}

// Bhim Shila: walking north from behind the temple must stop at the rock.
await place(0, 1.4, -15, 0)
await sleep(1500)
results.bhimShila = await walk(6000)

// Behind the rock: there must be room to walk round it.
await place(8, 1.4, -19, 0)
await sleep(1500)
results.pastBhimShila = await walk(6000)

// Along the outside of the courtyard box, where a strip of floor was missing.
await place(20, 1.4, 53, -Math.PI / 2)
await sleep(1500)
results.frontEdge = await walk(5000)
await place(-34.2, 1.4, 40, 0)
await sleep(1500)
results.westEdge = await walk(9000)
await place(32.5, 1.4, -24, -Math.PI / 2)
await sleep(1500)
results.northEastEdge = await walk(5000)

// West gate to the river bank. Never tested since the area widened.
await place(-20, 1.4, 10, Math.PI / 2)
await sleep(1500)
results.westGateToRiver = await walk(24000)

console.log(JSON.stringify(results, null, 1))

// ---- Screenshots -----------------------------------------------------------
await page.setViewport({ width: 880, height: 495 })
await page.addStyleTag({ content: '.overlay{display:none!important}' })
await page.evaluate(() => { window.__kedarnath.flags.freeCamera = true })

const at = (i, up = 1.7) => [pathPts[i][0], pathPts[i][1] + up, pathPts[i][2]]
const VIEWS = [
  ['1-photo-match', at(16), at(6, 3)],
  ['2-from-low-end', at(59, 2), at(45, 8)],
  ['3-courtyard-junction', [7, 4.5, 72], [0, 1, 30]],
  ['4-bhim-shila', [13, 6, -36], [0, 3, -18]],
  ['5-from-above', [120, 120, 420], [10, -10, 230]],
  ['6-south-past-the-end', at(58, 2), [-40, -30, 900]],
  ['7-east-flank', [20, 10, 90], [500, 30, -120]],
]

const frames = (n) =>
  page.evaluate((n) => new Promise((res) => {
    let c = 0
    const tick = () => (++c >= n ? res() : requestAnimationFrame(tick))
    requestAnimationFrame(tick)
  }), n)

for (const [name, pos, look] of VIEWS) {
  await page.evaluate((pos, look) => {
    const { camera } = window.__kedarnath.three
    const k = window.__kedarnath
    // The shadow rig follows the player, so park the player under the view.
    k.body.setTranslation({ x: pos[0], y: pos[1] + 2, z: pos[2] }, true)
    k.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    camera.position.set(...pos)
    camera.lookAt(...look)
    camera.fov = 55
    camera.updateProjectionMatrix()
  }, pos, look)
  await frames(4)
  await page.screenshot({ path: path.join(out, `${name}.png`) })
  console.log('shot', name)
}

console.log(errors.length ? 'CONSOLE ERRORS:\n' + errors.slice(0, 8).join('\n') : 'no console errors')
await browser.close()
