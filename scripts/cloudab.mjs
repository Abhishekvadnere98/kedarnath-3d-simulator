// A/B the cloud layers from the player's view.
import puppeteer from 'puppeteer'
import fs from 'node:fs'
import path from 'node:path'

const out = process.argv[2] ?? './cloudab'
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
await page.evaluate(() => {
  const { camera } = window.__kedarnath.three
  camera.position.set(4.5, 2.3, 44)
  camera.lookAt(0, 12, -60)
  camera.fov = 55
  camera.updateProjectionMatrix()
})
await sleep(600)

const frames = (n) =>
  page.evaluate((n) => new Promise((res) => {
    let c = 0
    const tick = () => (++c >= n ? res() : requestAnimationFrame(tick))
    requestAnimationFrame(tick)
  }), n)

const show = (name, visible) =>
  page.evaluate((name, visible) => {
    const o = window.__kedarnath.three.scene.getObjectByName(name)
    if (o) o.visible = visible
  }, name, visible)

const shot = async (name) => {
  await frames(4)
  await page.screenshot({ path: path.join(out, `${name}.png`) })
  console.log('shot', name)
}

await shot('1-all')
await show('valley-mist', false)
await shot('2-no-mist')
await show('cumulus', false)
await shot('3-no-cloud')

await browser.close()
