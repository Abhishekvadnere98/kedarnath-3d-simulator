// Check the river channel before rendering anything.
//
// Two things must hold, and both have been broken at least once:
//   1. The carve must not reach the courtyard, or it trenches the paving.
//   2. The water surface must descend monotonically downstream and sit
//      *below* the surrounding meadow but *above* the carved bed.
import puppeteer from 'puppeteer'

const browser = await puppeteer.launch({ headless: true })
const page = await browser.newPage()
await page.goto('http://localhost:5180/', { waitUntil: 'domcontentloaded', timeout: 60000 })

const out = await page.evaluate(async () => {
  const h = await import('/src/game/models/terrain/valleyHeight.ts')
  const rp = await import('/src/game/models/river/riverPath.ts')
  const rc = await import('/src/game/models/river/riverCarve.ts')
  const { valleyHeightAt } = h
  const { riverCenterX, riverHalfWidth, RIVER } = rp
  const { riverCarveAt, riverBedY, riverHollowY, riverSurfaceY } = rc

  // 1. The courtyard must be untouched.
  const courtyard = []
  for (let a = 0; a < 16; a++) {
    const ang = (a / 16) * Math.PI * 2
    for (const r of [0, 20, 40, 52]) {
      courtyard.push(valleyHeightAt(Math.cos(ang) * r, 14 + Math.sin(ang) * r))
    }
  }

  // How far the ground outside the kerb has been pulled down. Measured from
  // the terrain itself rather than from `riverCarveAt` with an invented
  // height, which overstates it wildly.
  let deepestJustOutside = Infinity
  let deepestAt = null
  for (let x = -140; x <= 140; x += 2) {
    for (let z = -120; z <= 150; z += 2) {
      const r = Math.hypot(x, z - 14)
      if (r < 54 || r > 85) continue
      const y = valleyHeightAt(x, z)
      if (y < deepestJustOutside) {
        deepestJustOutside = y
        deepestAt = [x, z]
      }
    }
  }

  // 2. Cross-sections along the stretch the ribbon actually covers.
  const from = RIVER.startZ + RIVER.ribbonInset
  const to = RIVER.endZ - RIVER.ribbonInset
  const sections = []
  for (let i = 0; i <= 6; i++) {
    const z = from + ((to - from) * i) / 6
    const cx = riverCenterX(z)
    const half = riverHalfWidth(z)
    // The channel is its own mesh inside a broad hollow carved into the
    // terrain, so the bed to compare against is the channel's, not the
    // terrain's. The terrain at the centreline should sit at the hollow floor.
    const hollowActual = valleyHeightAt(cx, z)
    const surface = riverSurfaceY(z)
    const meadow = valleyHeightAt(cx + half + RIVER.bankWidth * 3 + 30, z)
    sections.push({
      z: Math.round(z),
      centerX: +cx.toFixed(1),
      bed: +riverBedY(z).toFixed(1),
      hollowTarget: +riverHollowY(z).toFixed(1),
      hollowActual: +hollowActual.toFixed(1),
      water: +surface.toFixed(1),
      meadow: +meadow.toFixed(1),
      waterAboveBed: +(surface - riverBedY(z)).toFixed(1),
      waterBelowMeadow: +(meadow - surface).toFixed(1),
    })
  }

  const waters = sections.map((s) => s.water)
  const descends = waters.every((w, i) => i === 0 || w < waters[i - 1])

  return {
    courtyard: { min: +Math.min(...courtyard).toFixed(3), max: +Math.max(...courtyard).toFixed(3) },
    deepestJustOutsideKerb: { y: +deepestJustOutside.toFixed(2), at: deepestAt },
    waterDescendsMonotonically: descends,
    sections,
  }
})

console.log('courtyard height range:', out.courtyard, '(must stay at -0.08)')
console.log('lowest ground in the 54-85 m ring:', out.deepestJustOutsideKerb, '(a gentle dip is fine, a trench is not)')
console.log('water descends downstream:', out.waterDescendsMonotonically, '(must be true)')
console.table(out.sections)

const bad = out.sections.filter((s) => s.waterAboveBed <= 0.2 || s.waterBelowMeadow <= 0.5)
if (bad.length) {
  console.log('\nPROBLEM sections (water must sit above the bed and below the meadow):')
  console.table(bad)
}
await browser.close()
