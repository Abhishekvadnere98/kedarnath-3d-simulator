# Visual test harness

Headless-Chrome scripts for looking at the scene without opening a browser. They exist because "it compiles" says nothing about whether a landscape looks right, and several of this project's worst bugs were invisible to the type checker — an inverted triangle winding, a height field that wrapped over the camera, sprites quietly greying out the whole view.

## Setup

These need `puppeteer`, which is **not** a project dependency (it pulls a ~200 MB Chromium and nothing in the app uses it):

```bash
npm install --no-save puppeteer
```

Then start the dev server on the port the scripts expect:

```bash
npm run dev -- --port 5180 --strictPort
```

## The scripts

| Script | What it does |
| --- | --- |
| `probe.mjs` | Samples the terrain height field through the dev server and prints heights and elevation angles by compass direction, plus the maximum height anywhere. No rendering; a couple of seconds. |
| `shots.mjs <outDir> [quality]` | Six fixed camera views of the scene, HUD hidden. |
| `cloudab.mjs <outDir>` | One view, shot three times: all layers, no mist, no cloud at all. |
| `isolate.mjs <outDir>` | Flat-colours the terrain slices so it is unambiguous which pixels are mountain, which are meadow and which are sky. |
| `verify-trail.mjs <outDir>` | Checks the trail and the Bhim Shila: height numbers, real walks through the physics (uphill, off and on the path, every boundary, the west gate to the river), then fixed screenshots. |
| `smoke.mjs <url> <outDir>` | Walks the game: enter, move, push into a wall, climb the stair, interact, darshan. Prints player state at each step. |

```bash
node scripts/probe.mjs
node scripts/shots.mjs ./shots low
node scripts/cloudab.mjs ./shots
```

**Reach for `probe.mjs` before screenshots when retuning terrain.** It is seconds rather than minutes, and it catches the two failure modes that matter: elevation angles that stop climbing with distance (nearer ridges then hide everything behind them) and runaway peak heights.

## Things these scripts taught us the hard way

- **`readPixels` after a manual `gl.render` returns stale data here.** Toggling object visibility and reading pixels reported identical colours even when the rendered image obviously differed, which sent one debugging session badly off course. Take screenshots instead — the composited page is the ground truth.
- **SwiftShader is slow**, seconds per frame at high quality. Always pass `low`. Wall-clock timings from these runs mean nothing about real performance.
- **Render a few frames before capturing.** R3F draws on `requestAnimationFrame`, so a screenshot taken immediately after changing something shows the previous state. Every script waits several frames.

## Dev hooks

In `vite dev` only, `window.__kedarnath` exposes `store`, `runtime`, `body`, `three` (`gl`, `scene`, `camera`) and `flags`. Setting `flags.freeCamera = true` makes both the follow camera and the cinematic director stand down so a test can place the camera exactly. The guard is `import.meta.env.DEV`, a compile-time constant, so none of this reaches a production build.
