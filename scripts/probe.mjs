// Sample the height field through the Vite dev server, no rendering.
import puppeteer from 'puppeteer'

const browser = await puppeteer.launch({ headless: true })
const page = await browser.newPage()
await page.goto('http://localhost:5180/', { waitUntil: 'domcontentloaded', timeout: 60000 })

const out = await page.evaluate(async () => {
  const m = await import('/src/game/models/terrain/valleyHeight.ts')
  const { valleyHeightAt } = m
  const cz = 14
  const rows = []
  const radii = [60, 100, 150, 250, 430, 700, 1200, 2050, 3000, 4200, 5600, 7200, 8200]
  for (const r of radii) {
    const row = { r }
    // north = -Z, south = +Z, east = +X
    row.N = +valleyHeightAt(0, cz - r).toFixed(0)
    row.S = +valleyHeightAt(0, cz + r).toFixed(0)
    row.E = +valleyHeightAt(r, cz).toFixed(0)
    row.W = +valleyHeightAt(-r, cz).toFixed(0)
    // Elevation angle from a 2 m eye at the courtyard centre.
    row.angN = +((Math.atan2(row.N - 2, r) * 180) / Math.PI).toFixed(1)
    row.angE = +((Math.atan2(row.E - 2, r) * 180) / Math.PI).toFixed(1)
    rows.push(row)
  }
  // Worst case anywhere, to catch runaway peaks.
  let max = 0
  for (let i = 0; i < 4000; i++) {
    const a = Math.random() * Math.PI * 2
    const rr = 200 + Math.random() * 8000
    max = Math.max(max, valleyHeightAt(Math.cos(a) * rr, cz + Math.sin(a) * rr))
  }
  return { rows, max: Math.round(max) }
})

console.table(out.rows)
console.log('max sampled height:', out.max)
await browser.close()
