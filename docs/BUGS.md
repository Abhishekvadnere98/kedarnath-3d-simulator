# Bugs

Known defects in behaviour or rendering. Architecture problems are tracked separately in [`VIOLATIONS.md`](VIOLATIONS.md).

**Status:** Open / Fixed (with date). **Evidence:** *observed* = seen in a screenshot or test run; *code* = confirmed by reading the code, not yet reproduced on screen.

## Open

| ID | Severity | Bug | Evidence | Where | Fix |
| --- | --- | --- | --- | --- | --- |
| B-12 | Low | **The trail ends in a square cut** at z = 650, with nothing beyond it. | observed | `models/trail/` | Extend it toward Base Camp, or finish the end with a gate or a rest stop. |
| B-13 | Low | **Ground past r = 760 is pale, with a visible seam.** The far mesh has vertex colour only, so the same colour renders much brighter than the textured meadow. Seen looking south from the low end. | observed | `terrain/terrainPalette.ts`, `ValleyTerrain.tsx` | Darken low ground in the far mesh to match the meadow. |
| B-09 | Medium | **The massif is snow-dominated.** Raising the snow line to 1,450 m helped, but from the courtyard it still reads mostly white; the reference has roughly half dark rock. | observed | `terrain/valleyHeight.ts`, `terrainPalette.ts` | Raise `snowLine`, or strengthen the slope term so faces go bare sooner. |
| B-10 | Low | **Peak crests are visibly faceted** against the sky. The far radial bands step at 110-180 m. | observed | `terrain/ValleyTerrain.tsx` BANDS | Tighten the far bands, or accept - only shows on the silhouette. |
| B-11 | Low | **The massif may be too tall or too near**, filling most of the frame from the courtyard and leaving little sky. | observed | `valleyHeight.ts` massif layer | Push `distance` from 4200 m toward 5000 m. |
| B-02 | Medium | **The reworked temple has not been inspected close up.** It appears correct in the landscape screenshots - porch, pediment, curvilinear tower, kalash all read properly - but no one has looked at it from a few metres with the carving detail in view. | partly (landscape shots) | `src/game/models/temple/` | Run the screenshot harness first thing next session. |
| B-04 | Medium | **Loading can hang forever.** Each texture build runs inside a `requestAnimationFrame` callback with no `try/catch`. If one throws (for example `getContext('2d')` returns null and `makeCanvas` throws), the loop stops and the loading screen never finishes, with no message. | code | `src/components/LoadingScreen.tsx:53` | Catch the error and route it to `setFatalError`. |
| B-05 | Medium | **WebGL context loss is not handled.** Only a failure at creation is caught (`onError`). If the GPU drops the context mid-session (driver reset, too many tabs), the canvas goes black with no message and no recovery. | code | `src/game/KedarnathScene.tsx` | Listen for `webglcontextlost` / `webglcontextrestored` on the canvas and show the fallback screen. |
| B-06 | Low | **Scripted camera moves slow down at low frame rates.** The camera director clamps each frame's delta to 1/20 s, so the 4.2 s intro flight needs at least 84 frames. On a slow machine it takes much longer than 4.2 s of wall time (minutes under headless SwiftShader). | observed (headless), code | `src/game/systems/CameraDirector.tsx:108` | Drive scripted moves from real elapsed time; keep the clamp only for physics-coupled systems. |
| B-07 | Low | **No interaction prompt without pointer lock.** The "E" prompt only shows while the pointer is locked. A player who walks up with the keyboard before clicking sees no prompt, although pressing E still works. | code | `src/components/GameHUD.tsx:57` | Show the prompt whenever a target is near; keep the "click to look around" hint separate. |

## Fixed

| ID | Bug | Fixed | How |
| --- | --- | --- | --- |
| B-F15 | Player fell through the ground beside the courtyard. | 2026-10-31 | `TerrainCollision` skipped grid cells by their centre, leaving a strip up to half a cell wide with no floor along the edge of the courtyard box. It now skips only cells wholly under the box. The player also respawns below `fallLimitY`. |
| B-F16 | The land rose to the south, so the temple sat in a hollow and a path would have walked down to it. | 2026-10-31 | `trailTroughAt` pulls the ground down to the path's grade. |
| B-F8 | Terrain wrapped over the camera like a ceiling; ground 155 m high at the courtyard edge. | 2026-10-28 | `smoothMax` adds `k/4` when its two inputs are equal - including when both are zero - and that compounded across five layers. Early-returns outside the blend band, and the union width is now a fraction of the smaller feature. |
| B-F9 | The entire landscape invisible except a few ridge crests. | 2026-10-28 | Polar grid triangle winding was inverted, so every face pointed down and was backface culled. Analytic normals kept the surviving slivers correctly lit, which made it look like a missing mesh rather than a winding bug. Quads are now wound angular-first. |
| B-F10 | Vertical streaks over every mountain face. | 2026-10-28 | World-space XZ UVs have no horizontal extent to map across a cliff. The far mesh dropped its texture and runs on vertex colour alone. |
| B-F11 | The massif rendered as one flat white slab. | 2026-10-28 | Snow line was 720 m, below almost the whole massif. Raised to 1,450 m and steep faces now keep only 4% snow. |
| B-F12 | The whole landscape greyed out; mountains looked washed even with clear air. | 2026-10-28 | Valley mist sprites were wide, close and at half opacity, hanging in front of everything. Cut to 9 puffs at 0.13 opacity, pushed out to 1.1-3.4 km. |
| B-F13 | Mountains were black shards floating above a flat green lip. | 2026-10-28 | Three disconnected meshes with incompatible heights, plus rock albedo near 4%. Replaced by one continuous height field and a new palette. |
| B-F14 | Courtyard kerbs used the meadow grass texture. | 2026-10-28 | Switched to `carvedStoneMaterial`. |
| B-F1 | Canvas rendered black while physics and input still ran. | 2026-10-23 | Positive `useFrame` priorities had switched off R3F's automatic render. All priorities are now negative via `FRAME_PRIORITY`. |
| B-F2 | Front gable rendered as a black triangle. | 2026-10-23 | The gable outline was steeper than the roof, exposing the unlit deck underside. Gable now follows the roof pitch, with a solid backing. |
| B-F3 | Courtyard paving hidden under brown ground (z-fighting). | 2026-10-23 | Ground lowered beneath the paving; paving undulation reduced. |
| B-F4 | Terrain bowl rose so steeply it hid the mountains. | 2026-10-23 | Bowl flattened. |
| B-F5 | Every stone surface far too dark (~7% albedo). | 2026-10-23 | Textured materials use near-white colours; textures carry the tone. |
| B-F6 | `PCFSoftShadowMap` warning on three r186. | 2026-10-23 | Canvas uses `shadows="percentage"`. |
| B-F7 | `favicon.ico` 404 on every load. | 2026-10-23 | Added `public/favicon.svg`. |
