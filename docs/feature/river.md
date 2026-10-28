# Mandakini river

**Status:** Built (rough pass) · **Fidelity:** Rough · **Depends on:** valley terrain

## What it is

A glacial river coming down out of the massif to the north, running past the temple on its **west** side and continuing south down the valley. Milky grey-blue meltwater moving visibly downstream, in a channel cut below the meadow, with gravel banks and boulders.

The player can walk out of the courtyard through a gate in the west balustrade, down the slope, and stand on the bank a few metres from the water.

## Why

1. **Movement.** Everything else in the scene is static except two flags and some drifting cloud. A river is the one element that is unambiguously alive.
2. **It is the reason the place exists.** Kedarnath sits where it does because of this valley.
3. **Depth cue.** A line crossing the middle distance gives the eye something to measure the meadow against.

## As built

### Where it runs

Flow is **north to south** (−Z toward +Z) at roughly **x = −105 m**, meandering ±25 m, over the stretch z ∈ [−420, +620]. That matches the real Mandakini, which runs down the west side of the shrine.

### The valley had to become a valley first

The terrain was a **bowl**: ground rising with radial distance from the courtyard in every direction. A river cannot run through a bowl — it would have to flow uphill to leave. The first probe showed exactly that, the bed going 47 m, 8 m, 14 m, 58 m, 66 m from north to south.

So `models/terrain/valleyProfile.ts` now defines the floor as rising mainly with **lateral** distance from the valley axis and falling steadily toward the **south**. The height field builds on that baseline and the river cuts down to it, which is also why they cannot disagree about where the floor is. This change was needed for the river but is equally the groundwork for the town.

### Two stages, because of mesh resolution

The terrain mesh samples every 27–57 m where the river runs. A 44 m channel carved into it comes out as a handful of huge angular facets — which is exactly what the first attempt looked like. So the channel is built in two parts:

| Stage | What | Where |
| --- | --- | --- |
| **Broad hollow** | ~110 m wide, 5 m deep, gentle enough for a coarse grid to render smoothly | carved into the terrain height field |
| **Channel** | ~46 m wide, cut a further 3–4 m, finely tessellated | its own mesh, laid inside the hollow |

The terrain under the channel is cut **below** the channel mesh — tapering from 1.8 m clear at the centreline to nothing at the rim. The channel surface is convex, so a coarse terrain triangle spanning it interpolates above the true curve and pokes through; dropping the ground clear underneath keeps the fine mesh the only thing visible.

One shared function, `channelSurfaceY`, defines that surface for the mesh, the terrain carve and the boulder scatter, so stones cannot hover or sink.

### Movement, cheaply

One scrolling normal map. No reflection, no refraction, no depth fade, no vertex animation. The entire per-frame cost is advancing a texture offset. At the distance this is seen from, it reads as moving water.

### Keeping the player out

There is no swimming, so the controller pushes the player back if they come within ~2 m of the water, using the lateral offset from the centreline — which follows the meander for free. The playable radius went from 52 m to 118 m, which also meant the flat box floor had to be replaced with a real terrain trimesh (`models/terrain/TerrainCollision.tsx`) and a gate opened in the west balustrade.

## Files

| File | Role |
| --- | --- |
| `models/river/riverPath.ts` | Centreline, width, depth, fades. One source of truth. |
| `models/river/riverCarve.ts` | The hollow, the channel surface, and the terrain carve. |
| `models/river/RiverWater.tsx` | Water ribbon and its scrolling material. |
| `models/river/RiverBanks.tsx` | Gravel channel mesh and boulder scatter. |
| `models/river/River.tsx` | Composes them. Pure visual — no physics. |
| `models/terrain/valleyProfile.ts` | Shared smooth valley floor. |
| `models/terrain/TerrainCollision.tsx` | Walkable trimesh over the enlarged playable area. |

## Still rough — for the polish pass

- Gravel reads flat grey and its outer edge is a little jagged against the turf.
- No foam where water meets boulders, no depth-based colour, no reflection.
- Bed boulders are sparse; the band could carry more.
- The hollow's grassy slope is smooth and bare — it wants scree and tufts.
- No sound ([audio.md](audio.md) — deferred, no audio work yet).
- No bridge ([bridges.md](bridges.md)).

## Verification

`node scripts/probe-river.mjs` checks, before anything is rendered:

- the courtyard is untouched (must stay at exactly −0.08);
- the ground just outside the kerb dips gently rather than into a trench;
- the water descends monotonically downstream;
- at every cross-section the water sits above the bed and below the meadow.

`node scripts/shots-river.mjs` takes five views plus a two-second-apart pair to confirm the water is actually moving.
