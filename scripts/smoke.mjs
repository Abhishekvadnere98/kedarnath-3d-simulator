// Headless smoke test for the Kedarnath scene.
// Usage: node smoke.mjs <url> <outDir>
import puppeteer from 'puppeteer'
import fs from 'node:fs'
import path from 'node:path'

const url = process.argv[2] ?? 'http://localhost:5180/'
const out = process.argv[3] ?? './shots'
fs.mkdirSync(out, { recursive: true })

const log = []
const note = (msg) => {
  const line = `[${new Date().toISOString().slice(11, 19)}] ${msg}`
  log.push(line)
  console.log(line)
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  headless: true,
  args: [
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--window-size=1280,720',
  ],
  defaultViewport: { width: 1280, height: 720 },
  protocolTimeout: 300000,
})

const page = await browser.newPage()
const errors = []
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') {
    const text = m.text()
    errors.push(`${m.type()}: ${text}`)
  }
})
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))

const shot = async (name) => {
  await page.screenshot({ path: path.join(out, `${name}.png`) })
  note(`screenshot ${name}`)
}

const state = () =>
  page.evaluate(() => {
    const k = window.__kedarnath
    if (!k?.runtime) return null
    const s = k.store.getState()
    const p = k.runtime.position
    return {
      x: +p.x.toFixed(2),
      y: +p.y.toFixed(2),
      z: +p.z.toFixed(2),
      speed: +k.runtime.horizontalSpeed.toFixed(2),
      grounded: k.runtime.grounded,
      phase: s.phase,
      near: s.nearTarget?.id ?? null,
      infoOpen: s.infoOpen,
      scripted: k.runtime.cameraScripted,
    }
  })

const teleport = (x, y, z, yaw = 0) =>
  page.evaluate(
    (x, y, z, yaw) => {
      const k = window.__kedarnath
      k.body.setTranslation({ x, y, z }, true)
      k.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      k.runtime.cameraYaw = yaw
    },
    x, y, z, yaw,
  )

const hold = async (key, ms) => {
  await page.keyboard.down(key)
  await sleep(ms)
  await page.keyboard.up(key)
}

try {
  note(`open ${url}`)
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 120000 })
  await sleep(800)
  await shot('01-menu')

  const [button] = await page.$$('xpath/.//button[contains(., "Enter Temple Grounds")]')
  if (!button) throw new Error('Enter button not found')
  await button.click()
  note('clicked Enter')

  const t0 = Date.now()
  await sleep(1500)
  await shot('02-loading')

  await page.waitForFunction(() => window.__kedarnath?.store?.getState().phase === 'playing', {
    timeout: 240000,
    polling: 500,
  })
  note(`phase=playing after ${((Date.now() - t0) / 1000).toFixed(1)}s`)

  // Intro flight is 4.2s; swiftshader frames are slow so give it room.
  await page.waitForFunction(() => window.__kedarnath?.runtime?.cameraScripted === false, {
    timeout: 120000,
    polling: 500,
  })
  await sleep(1500)
  note(`after intro: ${JSON.stringify(await state())}`)
  await shot('03-spawn-view')

  // ---- Movement ------------------------------------------------------
  const before = await state()
  await hold('KeyW', 2500)
  await sleep(600)
  const afterW = await state()
  note(`W 2.5s: ${JSON.stringify(before)} -> ${JSON.stringify(afterW)}`)
  await shot('04-after-walk')

  await page.keyboard.down('ShiftLeft')
  await hold('KeyA', 1500)
  await page.keyboard.up('ShiftLeft')
  await sleep(600)
  note(`Shift+A 1.5s: ${JSON.stringify(await state())}`)

  // ---- Wall collision: stand on the terrace, push into the side wall ---
  // The parikrama terrace runs between |x| 6.5 (wall) and 8.0 (plinth edge).
  await teleport(-7.4, 3.2, 0, -Math.PI / 2) // camera yaw so forward = +X
  await sleep(1500)
  note(`terrace spawn: ${JSON.stringify(await state())}`)
  await hold('KeyW', 3000)
  await sleep(500)
  const wall = await state()
  note(`push into west wall: ${JSON.stringify(wall)}  (wall face at x=-6.6, capsule r=0.32)`)
  await shot('05-wall-collision')

  // ---- Stair climb ---------------------------------------------------
  // Between the Nandi (z 20.5-23.5) and the bottom of the flight (z 18.7).
  await teleport(0, 1.2, 19.7, 0)
  await sleep(1500)
  note(`stair base: ${JSON.stringify(await state())}`)
  await hold('KeyW', 4000)
  await sleep(600)
  const stair = await state()
  note(`climb stairs: ${JSON.stringify(stair)}  (plinth top y=1.8, facade z=10)`)
  await shot('06-at-entrance')

  // ---- Interaction ---------------------------------------------------
  await sleep(400)
  note(`near target: ${(await state()).near}`)
  await page.keyboard.press('KeyE')
  await sleep(800)
  note(`after E: ${JSON.stringify(await state())}`)
  await shot('07-info-panel')

  const [darshan] = await page.$$('xpath/.//button[contains(., "Take darshan")]')
  if (darshan) {
    await darshan.click()
    await sleep(4000)
    note(`darshan: ${JSON.stringify(await state())}`)
    await shot('08-darshan')
    await page.keyboard.press('Escape')
    await sleep(3000)
    note(`exit darshan: ${JSON.stringify(await state())}`)
  } else {
    note('Take darshan button not found')
  }

  // ---- Wide views for visual review ----------------------------------
  await teleport(14, 1.2, 40, 0.35)
  await page.evaluate(() => {
    window.__kedarnath.runtime.cameraPitch = 0.08
    window.__kedarnath.runtime.cameraDistance = 6
  })
  await sleep(2500)
  await shot('09-approach-wide')

  await teleport(-24, 1.2, -6, -1.9)
  await page.evaluate(() => {
    window.__kedarnath.runtime.cameraPitch = 0.15
    window.__kedarnath.runtime.cameraDistance = 9
  })
  await sleep(2500)
  await shot('10-side-view')
} catch (err) {
  note(`FAILED: ${err.message}`)
  await shot('99-failure').catch(() => {})
} finally {
  note('---- console errors/warnings ----')
  const unique = [...new Set(errors)]
  for (const e of unique.slice(0, 40)) note(e)
  if (unique.length === 0) note('(none)')
  fs.writeFileSync(path.join(out, 'log.txt'), log.join('\n'))
  await browser.close()
}
