# Roadmap

Planned work after the 2026-10-23 session, in order. Each item lists what "done" means. Current state is in [`STATUS.md`](STATUS.md); conventions are in [`../CLAUDE.md`](../CLAUDE.md).

**Priority set by the owner:** the temple(s) and the 3D city first; the human character after.

---

## 1. Verify the reworked temple

The new temple massing compiles and builds, but nobody has looked at it yet.

- Bring the test harness into the repo: `scripts/smoke-test.mjs` (movement, wall collision, stair climb, interaction, darshan) and `scripts/capture-views.mjs` (fixed-camera shots). Add `puppeteer` as a dev dependency and `npm run test:smoke` / `npm run capture`.
- Run both against `npm run dev`; compare the shots with `public/reference_images/temple-3d-render.jpg`.
- Fix what the shots show: proportions, the tower curve, pediment arch placement, paint colours, overall brightness.

**Done when:** hero, front, side and rear shots read as the reference temple, and the smoke test passes.

## 2. Temple polish

- **Bhim Shila**: the boulder (~6 m x 3.6 m) that lodged ~9 m behind the temple in the 2013 flood, with a collider. Lives in `src/game/models/stone/`.
- Check the carved head in the pediment reads at courtyard distance.
- Optional small shrines nearby (e.g. the Shankaracharya Samadhi area behind the temple) only if a reference is available.

## 3. Game-style project structure

Finish the move started in this session:

```
src/game/
  models/<name>/   one folder per visible model: temple, nandi, stone, terrain,
                   town, vegetation, props, character, river
  player/          controller, follow camera, runtime state (from character/)
  world/           sky, lighting, model placement for the Phase 1 scene (from environment/)
  systems/         input, interaction, camera director, materials, frame priority
```

Each model folder exports a physics-free visual component (for GLB export) and, separately, its colliders.

**Done when:** `environment/` and `character/` no longer exist, imports updated, typecheck and build pass.

## 4. Environment

- Rebuild the mountains as one valley heightfield: snow massif (Kedarnath peak) behind the temple at -Z, valley walls east and west, the valley opening down to the south. Vertex colours: meadow -> golden slope -> rock -> snow by altitude and slope.
- Blue sky, light haze only at distance (config already updated, needs checking).
- Green alpine meadow around the courtyard with pale granite boulders (texture done, needs checking).
- Post-processing with `@react-three/postprocessing`: SMAA, N8AO ambient occlusion, subtle bloom on the kalash and lamps, vignette, ACES tone mapping in the composer.

## 5. The 3D city: Kedarnath town

Owner's request. Stone houses, dharamshalas and shops along the approach path south of the temple and around the courtyard edge: rubble-stone walls, slate or tin pitched roofs, painted wooden fronts, narrow paved lanes. New module `src/game/models/town/` with a small set of building generators (house, dharamshala, shop row) placed by a layout file, plus simple box colliders.

**Done when:** the approach from the south reads as arriving through a town, and the courtyard is framed by buildings as in the original concept slide.

## 6. GLB asset pipeline

The owner's asset brief: every major object is a separate, reusable model saved as a real `.glb`.

- **Export:** `scripts/export-models.mjs` opens a dev-only exporter page in headless Chrome, renders each model's visual component into its own scene, bakes `InstancedMesh` into plain meshes (instance colour -> vertex colour) so any viewer opens them, and writes a binary GLB with three's `GLTFExporter`. Also writes a `preview.png`. No Blender needed; no fake or renamed files.
- **Layout:** `public/models/<category>/<lowercase-name>.glb`, e.g. `buildings/kedarnath-temple.glb`, `characters/pilgrim.glb`, `statues/nandi.glb`, `terrain/himalayan-valley.glb`, `vegetation/himalayan-pine.glb`, `props/lamp-post.glb`.
- **Runtime:** a `ModelAsset` component loads the GLB with `useGLTF` inside an error boundary and Suspense, and falls back to the procedural component when the file is missing or fails. Colliders stay in code.
- **Validate:** a script loads every GLB in the browser and reports meshes, triangles, materials and file size into `docs/VALIDATION.md`.

Order: temple -> pilgrim -> Nandi -> mountain assets -> trees and vegetation -> courtyard props, validating each in the scene before the next.

## 7. Models from the asset brief

- **Pilgrim (character):** ~1.75 m, real proportions; face, hair, puffer jacket with hood and quilting, cargo trousers, trekking boots, saffron scarf, backpack with rolled mat. Named joint nodes (`pelvis`, `spine`, `chest`, `neck`, `head`, `hip_l`, `knee_l`, `ankle_l`, ... `wrist_r`). Gait as a pure `poseAt()` function so `idle`, `walk` and `run` clips can be baked into the GLB (rigid node rig, no skinning). Runtime maps `horizontalSpeed` to clip weights. Smooth blends, foot roll, hip sway, shoulder counter-rotation, lean into turns, no jump. Under ~15k triangles.
- **Nandi:** seated bull with a pronounced hump, facing the sanctum, on its pedestal. Move out of `Props.tsx` into `models/nandi/`.
- **Mountain assets:** reusable rock formations and cliff pieces in addition to the valley terrain.
- **Trees and vegetation:** Kedarnath (3,583 m) is above the treeline, so Himalayan pines and deodars go down-valley on the southern slopes only; near the temple use alpine grass tufts, juniper scrub and wildflowers.
- **Courtyard props:** prayer flags, lamp posts, stone benches, rocks, balustrade.

## 8. Mandakini river

On the west (-X) side, flowing north to south. Carved channel in the terrain, a water shader with flow (scrolling normals), milky glacial colour, foam around rocks, a footbridge. New module `models/river/`.

## 9. 3D and DOM UI

- `@react-three/uikit`: in-world interaction cards above the entrance and the Nandi, a stone name plaque in the courtyard.
- `motion` for the menu and panel transitions.
- `leva` dev-only panel for tuning lighting and temple parameters live.

## 10. Tooling

- ESLint (flat config: TypeScript, React hooks, React refresh), husky pre-commit hook and lint-staged. Check `typescript-eslint` against TypeScript 7 first; if its parser needs the TypeScript 5 API, pin `typescript@5.9` for the project.
- `npm run lint`, and lint-staged running ESLint on staged files.

## 11. Documentation

- `docs/MODULES.md`: one table row per 3D module (path, GLB, preview, triangles, status).
- `docs/models/<name>.md` for every model: reference, dimensions, parts, how it looks in 3D (preview image), known deviations.
- `docs/systems/*.md`: camera, controls, physics, interaction, rendering, UI.
- `docs/VALIDATION.md`: GLB checks, typecheck/build/smoke results, assets that need manual work, and deviations from the real temple.
- Keep [`VIOLATIONS.md`](VIOLATIONS.md) (architecture issues) and [`BUGS.md`](BUGS.md) (defects) current: add entries as they are found, remove or move to "Fixed" when resolved. Most early items above (V-01..V-05, B-01..B-03) are fixed by roadmap items 1-6.

---

## Owner decisions to keep

- The owner is the sole git author. No Claude co-author or attribution lines in commits or PRs.
- `public/reference_images/` is the primary design source.
- No jump.
- Replies in Hinglish; code, comments and docs in English.
