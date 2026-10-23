# Bugs

Known defects in behaviour or rendering. Architecture problems are tracked separately in [`VIOLATIONS.md`](VIOLATIONS.md).

**Status:** Open / Fixed (with date). **Evidence:** *observed* = seen in a screenshot or test run; *code* = confirmed by reading the code, not yet reproduced on screen.

## Open

| ID | Severity | Bug | Evidence | Where | Fix |
| --- | --- | --- | --- | --- | --- |
| B-01 | High | **Mountains render as floating dark shards.** With the old ring-shaped terrain, the snow and the lower slopes fade into the pale sky and fog, leaving only the steep rock faces visible, hanging in the air. The fog and camera ranges were changed afterwards (fog 300-11,000 m, far plane 12,000 m) but the mountain rings still end at 1,180 m, so the result is unknown and probably still wrong. | observed (2026-10-23 screenshots), code | `src/game/environment/HimalayanMountains.tsx` | Replace with the valley heightfield (roadmap item 4) and re-shoot. |
| B-02 | High | **The reworked temple has never been seen.** It typechecks and builds, but no screenshot has been taken since the porch/hall/curvilinear-tower rewrite. Proportions, the tower curve, the pediment arch and paint colours may be wrong. | none yet | `src/game/models/temple/` | Run the screenshot harness first thing next session. |
| B-03 | Medium | **Courtyard kerbs use the grass texture.** `CourtyardKerb` renders its stone kerbs with `groundMaterial()`, which is now the alpine meadow texture, so the kerbs will look like strips of grass. | code | `src/game/environment/Ground.tsx:109,118` | Use `carvedStoneMaterial()`. |
| B-04 | Medium | **Loading can hang forever.** Each texture build runs inside a `requestAnimationFrame` callback with no `try/catch`. If one throws (for example `getContext('2d')` returns null and `makeCanvas` throws), the loop stops and the loading screen never finishes, with no message. | code | `src/components/LoadingScreen.tsx:53` | Catch the error and route it to `setFatalError`. |
| B-05 | Medium | **WebGL context loss is not handled.** Only a failure at creation is caught (`onError`). If the GPU drops the context mid-session (driver reset, too many tabs), the canvas goes black with no message and no recovery. | code | `src/game/KedarnathScene.tsx` | Listen for `webglcontextlost` / `webglcontextrestored` on the canvas and show the fallback screen. |
| B-06 | Low | **Scripted camera moves slow down at low frame rates.** The camera director clamps each frame's delta to 1/20 s, so the 4.2 s intro flight needs at least 84 frames. On a slow machine it takes much longer than 4.2 s of wall time (minutes under headless SwiftShader). | observed (headless), code | `src/game/systems/CameraDirector.tsx:108` | Drive scripted moves from real elapsed time; keep the clamp only for physics-coupled systems. |
| B-07 | Low | **No interaction prompt without pointer lock.** The "E" prompt only shows while the pointer is locked. A player who walks up with the keyboard before clicking sees no prompt, although pressing E still works. | code | `src/components/GameHUD.tsx:57` | Show the prompt whenever a target is near; keep the "click to look around" hint separate. |
| B-08 | Low | **The sky was nearly white.** Earlier screenshots showed a washed-out sky instead of the deep blue in the references. Sky and fog settings were retuned but not re-checked. | observed (before retune) | `src/game/environment/SkyDome.tsx`, `src/game/config.ts` | Verify with the next screenshots; raise rayleigh, lower turbidity if still pale. |

## Fixed

| ID | Bug | Fixed | How |
| --- | --- | --- | --- |
| B-F1 | Canvas rendered black while physics and input still ran. | 2026-10-23 | Positive `useFrame` priorities had switched off R3F's automatic render. All priorities are now negative via `FRAME_PRIORITY`. |
| B-F2 | Front gable rendered as a black triangle. | 2026-10-23 | The gable outline was steeper than the roof, exposing the unlit deck underside. Gable now follows the roof pitch, with a solid backing. |
| B-F3 | Courtyard paving hidden under brown ground (z-fighting). | 2026-10-23 | Ground lowered beneath the paving; paving undulation reduced. |
| B-F4 | Terrain bowl rose so steeply it hid the mountains. | 2026-10-23 | Bowl flattened. |
| B-F5 | Every stone surface far too dark (~7% albedo). | 2026-10-23 | Textured materials use near-white colours; textures carry the tone. |
| B-F6 | `PCFSoftShadowMap` warning on three r186. | 2026-10-23 | Canvas uses `shadows="percentage"`. |
| B-F7 | `favicon.ico` 404 on every load. | 2026-10-23 | Added `public/favicon.svg`. |
