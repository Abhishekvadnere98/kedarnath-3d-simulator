// Views of the river: from the courtyard, from the bank, and from above.
import puppeteer from 'puppeteer'
import fs from 'node:fs'
import path from 'node:path'

const out = process.argv[2] ?? './river-views'
fs.mkdirSync(out, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const VIEWS = [
  ['1-from-courtyard', [-20, 3, 30], [-110, -4, 10]],
  ['2-bank-close', [-78, 2, 40], [-100, -6, 20]],
  ['3-along-course', [-96, 14, 260], [-100, -12, -60]],
  ['4-above', [-40, 150, 320], [-100, -10, -100]],
  ['5-temple-with-river', [-150, 24, 150], [-20, 4, 0]],
]

const browser = await puppeteer.launch({
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  defaultViewport: { width: 1024, height: 576 },
  protocolTimeout: 900000,
})
const page = await browser.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))

await page.goto('http://localhost:5180/', { waitUntil: 'networkidle0', timeout: 120000 })
await page.waitForFunction(() => !!window.__kedarnath?.store, { timeout: 30000 })
await page.evaluate(() => window.__kedarnath.store.getState().setQuality('low'))
const [btn] = await page.$$('xpath/.//button[contains(., "Enter Temple Grounds")]')
await btn.click()
await page.waitForFunction(() => window.__kedarnath?.store?.getState().phase === 'playing', {
  timeout: 600000, polling: 500,
})
await page.addStyleTag({ content: '.overlay{display:none!important}' })
await page.evaluate(() => { window.__kedarnath.flags.freeCamera = true })

const frames = (n) =>
  page.evaluate((n) => new Promise((res) => {
    let c = 0
    const tick = () => (++c >= n ? res() : requestAnimationFrame(tick))
    requestAnimationFrame(tick)
  }), n)

for (const [name, pos, look] of VIEWS) {
  await page.evaluate((pos, look) => {
    const { camera } = window.__kedarnath.three
    camera.position.set(...pos)
    camera.lookAt(...look)
    camera.fov = 55
    camera.updateProjectionMatrix()
  }, pos, look)
  await frames(4)
  await page.screenshot({ path: path.join(out, `${name}.png`) })
  console.log('shot', name)
}

// Does the water actually move? Two shots of the same view, a moment apart.
await page.evaluate(() => {
  const { camera } = window.__kedarnath.three
  camera.position.set(-85, 4, 60)
  camera.lookAt(-100, -5, 10)
  camera.updateProjectionMatrix()
})
await frames(4)
await page.screenshot({ path: path.join(out, '6-flow-a.png') })
await sleep(2500)
await frames(2)
await page.screenshot({ path: path.join(out, '6-flow-b.png') })
console.log('shot flow pair')

console.log('errors:', [...new Set(errors)].slice(0, 10))
await browser.close()
