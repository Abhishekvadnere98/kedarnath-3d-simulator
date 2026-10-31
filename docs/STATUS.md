# Project status

Living record of progress and decisions. Newest entries at the top of each section. Update this file whenever a task finishes or a decision changes - it exists so that nothing depends on chat history.

_Last updated: 2026-10-31_

> **Real-world checklist:** [`REAL_KEDARNATH.md`](REAL_KEDARNATH.md) lists every real Kedarnath element, split into Completed and Active.
>
> **Stopping point:** see [`PENDING.md`](PENDING.md) for exactly where the mountain rework left off and what to pick up next.

## Current phase

**Phase 1: temple + courtyard + playable character.** No town, trails or wider region yet (by the original brief).

## Working practice (owner, 2026-10-29)

Build rough, then polish. A feature lands cheap and gets refined once it
is in the scene next to everything else; perfecting one thing before the
next exists is how the scene ends up with one beautiful mountain and no
town. Every feature gets a doc in [`feature/`](feature/) **before** code.
Sound is deferred until later.

## State at 2026-10-29

- **River: built (rough).** See [`feature/river.md`](feature/river.md).
- **Playable area widened to 118 m** with real terrain collision.
- **Next: the town**, rough pass, when the owner picks it.

## State at 2026-10-31

- **Trail: built (rough).** About 600 m of walkable stone path climbing to the courtyard. See [`models/trail.md`](models/trail.md).
- **Bhim Shila: built (rough).** See [`models/bhim-shila.md`](models/bhim-shila.md).
- **The land south of the temple now falls away from it.** It used to rise, which left the temple in a hollow. Mountains and ridges are unchanged.
- **Shared code consolidated:** `utils/math.ts`, `gridIndices` and `createGridGeometry` in `utils/geometry.ts`, `models/stone/InstancedRocks.tsx`, `models/props/Shelter.tsx`, `systems/playArea.ts`.
- **Owner rule (2026-10-31):** low quality means low graphic detail, never low code quality. Every change is production-grade: structure, reuse, shared helpers.
- **Not pushed.** Branch `abhishek/feat/trail-bhim-shila` is local: the first push is waiting on a GitHub sign-in on the owner's PC.

## State at end of session (2026-10-28)

1. **Temple rework: code complete, NOT yet visually verified.** New massing per the references: porch -> hall with low gable and stone pediment (torana arch + carved head) -> tall curvilinear shikhara with sukanasa niche, pillared chhatri and gold kalash. Files: `src/game/models/temple/` (`TempleBase`, `TemplePorch`, `TempleHall`, `TempleRoof`, `TempleShikhara`, `TempleDetails`, `TempleColliders`). `tsc -b` and `vite build` pass. **First thing next session:** run the dev server and the screenshot harness, then fix proportions/lighting from what the shots show.
2. **Module restructure: started.** `src/game/temple` moved to `src/game/models/temple`. `environment/` and `character/` have not been moved yet.
3. **Human rework: not started in code.** A background agent was briefed (requirements are in `docs/ROADMAP.md`) but was stopped at session end before writing files. `src/game/character/CharacterModel.tsx` is still the original model.
4. **Environment: rebuilt and verified by screenshot.** One continuous valley height field out to 8.2 km, layered ridges, snow massif to the north, valley opening south, alpine meadow, conifers down-valley, exponential fog for aerial perspective, two thinned cloud layers. Four bugs found and fixed - see `BUGS.md` B-F8 to B-F14. Remaining polish is in `PENDING.md`.
5. **Libraries installed but not yet used:** @react-three/uikit, @react-three/postprocessing, postprocessing, motion, leva.
6. Reference images renamed to `public/reference_images/temple-3d-render.jpg` and `approach-path-photo.jpg` (original names exceeded the Windows path limit for git).

## User direction (2026-10-23, latest wins)

- **Main focus: temple(s) and the 3D city (Kedarnath town)**, not the human. The human rework continues in a background agent because the user's asset brief lists it.
- **Asset brief:** every major object becomes a separate reusable model exported as a real `.glb` under `public/models/<category>/<lowercase-name>.glb`, loaded at runtime via `useGLTF` with the procedural component as fallback when a file is missing or fails. No fake GLBs, no external URLs. Export runs three's GLTFExporter in headless Chrome (no Blender needed); instanced meshes are baked to plain meshes. Order: temple -> human -> Nandi -> mountains -> trees/vegetation -> courtyard props; city added by the user. Work incrementally, validating each in the scene.
- **Trees:** Kedarnath (3,583 m) is above the treeline and the reference photo has no trees, so pines go down-valley (south slopes); only alpine grass, shrubs and flowers near the temple.
- **Docs:** `docs/models/<name>.md` per model, `docs/systems/*.md`, `docs/MODULES.md` index, `docs/VALIDATION.md` (asset/validation report), **`docs/VIOLATIONS.md` (architecture issues)** and **`docs/BUGS.md` (defects)**, kept separate at the owner's request. Future plans: `docs/ROADMAP.md`.
- **Libraries added:** @react-three/uikit (in-world 3D UI), @react-three/postprocessing + postprocessing (SMAA, N8AO, bloom, vignette), motion (DOM UI animation), leva (dev-only tuning).

## Pending (in order)

1. Finish temple components for the new massing; add carved head in the pediment and the Bhim Shila boulder behind the temple.
2. Environment: rebuild mountains as one valley heightfield (snow massif at -Z, valley walls east/west); blue sky; green alpine meadow ground (done in texture, needs placement check); brighter lighting.
3. Character ("human") rework: better proportions, face, clothing detail (down jacket, cargo trousers, boots, saffron scarf, backpack with mat), better gait.
4. Per-model GLB export (`public/models/<name>/<name>.glb` + `preview.png`), with instanced meshes baked to plain meshes so every viewer can open them. Export script in `scripts/`.
5. Docs: `docs/models/<name>.md` for every model, `docs/systems/*.md` for every system.
6. Mandakini river on the west (-X) side, flowing north to south (user asked; was originally a Phase 2 item).
7. Re-run smoke test (movement, wall collision, stairs, interaction, darshan) and capture fresh screenshots.

## Done

- 2026-10-23 - Jump (Space) removed at user request.
- 2026-10-23 - Materials brightened (near-white colours on textured materials); new ashlar texture for the tower; meadow ground texture; rectangular flagstone paving; paint palette from the reference render.
- 2026-10-23 - Fixed black canvas: positive `useFrame` priorities had disabled R3F's auto-render. Now negative via `FRAME_PRIORITY`.
- 2026-10-23 - Fixed paving z-fighting with terrain; flattened terrain bowl that hid the mountains.
- 2026-10-23 - Dev-only test hooks (`window.__kedarnath`), favicon, `shadows="percentage"` for three r186.
- 2026-10-20 - Initial build: procedural temple, courtyard, mountains, sky, rocks, props, character, follow camera, Rapier physics, interaction, darshan mode, UI. Typecheck and production build pass.

## Decisions and why

- **Reference source:** `public/reference_images/` is the primary design source (user instruction). Web research (sources listed in `docs/models/temple.md`) confirmed: grey interlocking slabs, plain exterior walls, triangular pediment with a carved human head, copper-clad wooden chhatri on pillars under a gold-polished kalash, ~80-85 ft tall, Bhim Shila boulder ~9 m behind, Kedarnath peak directly behind, Mandakini west of the temple.
- **Stair collision is a ramp**, not step colliders: a dynamic capsule jitters on 26 cm risers.
- **Dynamic capsule with locked rotation**, horizontal velocity set each frame: tight control with real collision response.
- **Everything procedural, nothing downloaded:** works offline; the environment map is painted on a canvas and run through PMREM instead of fetching an HDRI.
- **Scene stays mounted after first entry:** returning to the title shows the live scene and avoids rebuilding geometry.
- **No StrictMode:** double-invoked effects doubled the procedural build cost.

## Known issues

- Production bundle is ~3.5 MB (1.2 MB gzip), mostly Rapier's inlined WASM. Acceptable for now; code-split if it matters.
- Audio button is present but disabled - no audio implemented.
- SwiftShader (headless) renders far slower than a real GPU; frame-time numbers from tests are not representative.
