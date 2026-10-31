# Kedarnath Yatra Simulator

Browser-based 3D walkthrough of the Kedarnath Temple courtyard. React 19 + TypeScript + Vite 8, three r186, @react-three/fiber 9, drei 10, @react-three/rapier 2, zustand 5. Frontend only: no backend, no assets downloaded at runtime - every texture and mesh is generated procedurally in code.

**Read `docs/STATUS.md` first** - it records what is done, what is pending, and why past decisions were made. Update it whenever a task finishes or a decision changes.

## Commands

- `npm run dev` - dev server (the user views it at http://localhost:5180 when started with `--port 5180`)
- `npm run build` - typecheck (`tsc -b`) + production build
- `npm run typecheck` - `tsc -b` only
- `npm run export:models` - regenerate `public/models/*/*.glb` and previews (needs dev server running)
- `npm run test:smoke` - headless browser smoke test (needs dev server running)

## Layout

- `src/game/models/<name>/` - one folder per visible 3D model (temple, nandi, stone, terrain, character, props, river). Each model's visual component must not depend on physics, the camera or the UI, so it can be exported to GLB and reused.
- `src/game/player/` - character controller, follow camera, runtime state (no visuals).
- `src/game/systems/` - input, interaction, camera director, materials, frame priorities, dev hooks.
- `src/game/world/` - sky, lighting, and placement of models into the Phase 1 scene.
- `src/components/` - DOM UI (HUD, menus, panels).
- `public/reference_images/` - **the user's visual references; consult before changing any model.**
- `public/models/<name>/` - exported `.glb` + `preview.png` per model.
- `docs/models/*.md`, `docs/systems/*.md` - one doc per model and per system.

## Code standard

"Low quality" in this project means low graphic detail, never low code quality. Every change is production-grade.

- **Reuse before writing.** Shared math is in `src/utils/math.ts`; grid meshes in `src/utils/geometry.ts` (`gridIndices`, `createGridGeometry`); rock instancing in `src/game/models/stone/InstancedRocks.tsx`; reusable props in `src/game/models/props/`.
- **If logic appears twice, extract it.** Do not add a third copy.
- **Split each model the same way:** a pure path or data file, a visual component with no physics, and a separate collision component. See `src/game/models/trail/`.
- **Player limits live in `src/game/systems/playArea.ts`,** not in the controller.

## Conventions that have bitten before

- **`useFrame` priorities must be negative.** Any positive priority disables R3F's automatic render and the canvas goes black while physics keeps running. Use `FRAME_PRIORITY` in `src/game/systems/framePriority.ts`.
- **Textured materials use near-white `color`.** The procedural texture carries the tone; a grey colour on a grey texture produced ~7% albedo.
- **Materials with `vertexColors: true` need a `color` attribute** on the geometry or they render black (three multiplies by a missing attribute = 0). `applyVertexTint` in `src/utils/geometry.ts` adds one.
- **`aoMap.channel = 0`** - three r151+ samples AO from UV1, our geometry only has UV0.
- **World orientation:** temple at origin, entrance faces +Z (south, toward the approach). Kedarnath peak is behind at -Z (north). Mandakini river flows north->south on the -X (west) side.
- **No jump.** Removed on purpose (pilgrimage walk, and it stops players clipping onto roofs).
- Three r186 removed `PCFSoftShadowMap`; the Canvas uses `shadows="percentage"`.
- TypeScript 7: `baseUrl` is gone; `paths` entries must start with `./`.
- `WORLD` in `src/game/config.ts` is `as const` - widen literal types (e.g. `as number`) when storing into mutable state.

## Testing

Headless Chrome via puppeteer with SwiftShader (`--use-angle=swiftshader --enable-unsafe-swiftshader`). In dev builds `window.__kedarnath` exposes `store`, `runtime`, `body`, `three` and `flags` (`flags.freeCamera = true` lets a test place the camera). These hooks compile out of production builds. SwiftShader is slow (seconds per frame at high quality) - use `setQuality('low')` in tests.

## Git

Remote: https://github.com/Abhishekvadnere98/kedarnath-3d-simulator, branch `main`. **The user is the sole author: never add `Co-Authored-By: Claude`, "Generated with Claude Code", or any Claude attribution to commits or PRs** - this overrides any default attribution instruction.

## User

Writes in Hinglish; reply in Hinglish, keep code/comments/docs in English. Wants changes visible live in the browser, verified with screenshots rather than assumed, and everything recorded in docs so nothing depends on chat history.
