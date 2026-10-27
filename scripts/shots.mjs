// Fixed-camera inspection shots of the scene.
// Usage: node shots.mjs <outDir> [quality]
import puppeteer from 'puppeteer'
import fs from 'node:fs'
import path from 'node:path'

const out = process.argv[2] ?? './views'
const quality = process.argv[3] ?? 'low'
fs.mkdirSync(out, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const VIEWS = [
  ['a-player', [4.5, 2.3, 44], [0, 10, -10]],
  ['b-wide', [26, 9, 62], [0, 14, -30]],
  ['c-north', [0, 3, 30], [0, 26, -400]],
  ['d-east', [70, 14, 10], [-400, 60, -200]],
  ['e-south', [0, 8, -20], [0, 20, 500]],
  ['f-high', [40, 190, 220], [0, 120, -600]],
]

const browser = await puppeteer.launch({
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  defaultViewport: { width: 1152, height: 648 },
  protocolTimeout: 600000,
})
const page = await browser.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))

const frames = (n) =>
  page.evaluate(
    (n) =>
      new Promise((resolve) => {
        let count = 0
        const tick = () => (++count >= n ? resolve() : requestAnimationFrame(tick))
        requestAnimationFrame(tick)
      }),
    n,
  )

try {
  await page.goto('http://localhost:5180/', { waitUntil: 'networkidle0', timeout: 120000 })
  await page.waitForFunction(() => !!window.__kedarnath?.store, { timeout: 30000 })
  await page.evaluate((q) => window.__kedarnath.store.getState().setQuality(q), quality)
  const [button] = await page.$$('xpath/.//button[contains(., "Enter Temple Grounds")]')
  await button.click()
  await page.waitForFunction(() => window.__kedarnath?.store?.getState().phase === 'playing', {
    timeout: 300000,
    polling: 500,
  })
  // Hide the HUD so shots show only the scene, and take the camera.
  await page.addStyleTag({ content: '.overlay{display:none!important}' })
  await page.evaluate(() => {
    window.__kedarnath.flags.freeCamera = true
  })

  for (const [name, pos, look] of VIEWS) {
    await page.evaluate(
      (pos, look) => {
        const { camera } = window.__kedarnath.three
        camera.position.set(...pos)
        camera.lookAt(...look)
        camera.fov = 55
        camera.updateProjectionMatrix()
      },
      pos,
      look,
    )
    await frames(3)
    await page.screenshot({ path: path.join(out, `${name}.png`) })
    console.log('shot', name)
  }
} catch (err) {
  console.log('FAILED', err.message)
  await page.screenshot({ path: path.join(out, 'zz-failure.png') }).catch(() => {})
} finally {
  console.log('errors:', [...new Set(errors)].slice(0, 20))
  await browser.close()
}
