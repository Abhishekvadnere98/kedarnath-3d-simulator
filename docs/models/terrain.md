# Valley terrain

The landscape the temple stands in: the meadow around the courtyard, the ridges beyond it, and the snow massif that closes the skyline.

Source: `src/game/models/terrain/`
Reference: `public/reference_images/approach-path-photo.jpg` (near ground, boulders, alpine turf) and the owner's target render (layered ridges, snow peaks, valley mist).

| File | Role |
| --- | --- |
| `valleyHeight.ts` | The height field. One function everything else samples. |
| `terrainPalette.ts` | Vertex colouring by altitude, slope, snow and haze. |
| `ValleyTerrain.tsx` | The mesh: a polar grid, sliced into two materials. |

---

## Why it was rebuilt

The first version had three separate meshes with three different ideas of where the ground was: a 420 m square apron that stopped dead at its edge, and two mountain rings sunk 6 m below it whose inner edges were at zero height. The step between them is why the peaks read as black shards hovering behind a green lip. On top of that the rock colour bottomed out near 4% albedo and steep faces were denied snow, so the mountains were nearly black.

Everything below is one continuous surface instead.

## The height field

`valleyHeightAt(x, z)` is the single source of truth. The terrain mesh, the rock scatter, the tree scatter and anything else that needs to sit on the ground all call it, so nothing can drift out of agreement.

Structure:

1. **Flat shelf** out to `VALLEY.flatRadius` (54 m), at `baseY` = −0.08 m. The courtyard's far corner is at 47 m and the player is fenced in at 52 m, so the player can never stand on sloped ground — which is why a flat box collider is still correct.
2. **Feather** from 54 m to 100 m, smoothstepped, so there is no crease at the join.
3. **Meadow apron**: a gentle rise plus rolling hummocks and fine grain.
4. **Five ridge layers**, smooth-unioned on top.

### Ridge layers

Each layer has a crest distance, a radial spread, a height, a compass bias and a noise frequency. Crest shape comes from ridged multifractal noise — the `1 − |n|` fold gives sharp crests and smooth valleys, which is the difference between the Himalaya and a field of dunes.

| Layer | Crest | Spread | Height | Freq | Kind | North bias | South bias |
| --- | --- | --- | --- | --- | --- | --- | --- |
| shoulders | 520 m | 320 | 52 m | 0.0045 | ridge | 0.42 | 0.50 |
| lower-ridges | 1150 m | 620 | 210 m | 0.0019 | ridge | 0.62 | 0.45 |
| mid-ridges | 2300 m | 1100 | 620 m | 0.0017 | ridge | 0.88 | 0.50 |
| massif | 4200 m | 2200 | 3100 m | 0.0012 | wall | 1.25 | 0.46 |
| far-wall | 7200 m | 2600 | 2600 m | 0.00065 | wall | 1.00 | 0.66 |

**Frequency is as important as height.** The massif first shipped at 0.00042, which is a feature size of ~2.4 km - roughly one noise lobe across the whole visible wedge, so it rendered as a smooth dome no matter how much mesh resolution it was given. Raising it to 0.0012 puts three or four peaks in view. Each layer also gets a second ridged octave at 3.4x its frequency for buttresses and gullies.

`ridge` falls away past its crest, leaving a valley before the next one. `wall` rises and holds, which is what closes the horizon with no visible mesh edge.

**The heights are not arbitrary.** What makes the ridges read as layered depth rather than one slab is that the elevation angle from the courtyard *increases* with every layer, so each ridge occludes only the feet of the one behind it. Measured from a 2 m eye at the courtyard centre, looking north:

| Distance | Height | Angle |
| --- | --- | --- |
| 100 m | 6 m | 2.3° |
| 430 m | 51 m | 6.5° |
| 1200 m | 141 m | 6.6° |
| 2050 m | 525 m | 14.3° |
| 3000 m | 1651 m | 28.8° |
| 4200 m | 2291 m | 28.6° |

If you retune a layer, re-run the probe (see **Tuning** below) and check this column still climbs.

### Compass bias

Every layer is scaled by direction, interpolated smoothly around the circle from four compass values. The valley **opens to the south** (+Z, the approach from Gaurikund) and the **massif rises to the north** (−Z, Kedarnath peak behind the temple), matching both the real site and the reference. At 1200 m the ground is 141 m high to the north and 69 m to the south.

The northern shoulders are deliberately the *lowest* of the four (bias 0.42): if the near ground rose as much to the north as it does east and west, it would hide the massif from anyone standing in the courtyard.

### Two traps in this file

Both of these produced spectacular failures and both are commented in the source:

- **`smoothMax` inflation.** The quadratic blend term `k·h·(1−h)` peaks at `k/4` when the two inputs are *equal* — including when both are zero. With union widths up to 380 m, chained across five layers, that lifted the ground to 155 m at the edge of the courtyard and wrapped the terrain over the camera like a ceiling. Fixed by returning early outside the blend band and by narrowing the union to a fraction of the smaller feature.
- **Unclamped ridge noise.** Ridged noise occasionally stacks near 1 across every octave; unclamped, that turned the massif into a 5 km spike. `shape` is now clamped to [0.15, 1.35].

## The mesh

A single polar grid centred on the courtyard, running from the paving to the 8.2 km skyline. Polar rather than a square heightfield so that resolution can follow the camera's needs and — because every ring is a closed circle — there is no edge anywhere for the eye to catch.

Radial resolution comes from a band table, with steps growing with distance so triangles stay roughly square against the widening arc:

| Out to | Step |
| --- | --- |
| 60 m | 12 m |
| 140 m | 7 m |
| 760 m | 16 m |
| 1200 m | 34 m |
| 3000 m | 70 m |
| 5600 m | 110 m |
| 8200 m | 180 m |

At high quality: 123 rings x 240 segments = **29,520 vertices, 58,560 triangles**, in two draw calls. At low quality (`terrainDetail` 0.6) roughly a third of that.

### Splitting without a seam

The grid is built once as one vertex field and then **sliced** into two meshes at the meadow boundary (760 m, moved out from 460 m so the whole trail stands on textured ground), so the near ground can carry the grass texture while the mountains run on vertex colour alone. Both slices copy the *same* boundary vertices, and normals are computed from the shared grid by central difference rather than per-mesh with `computeVertexNormals` — building two meshes independently would give each a different normal along the join and leave a visible lighting seam.

### Winding

With the ring parametrised as `(cos a, sin a)`, the cross product of the **angular** edge with the **radial** edge points +Y. Taking them the other way round points −Y, and since the material is `FrontSide` the entire landscape then vanishes except for the few crests steep enough to flip over — which is exactly what happened on the first run, and is easy to misdiagnose as a missing mesh because the analytic normals keep the surviving slivers correctly lit. Quads are wound angular-first: `i0 → i1 → i3 → i2`.

## Colour

`paintValleyTerrain` writes a `color` attribute from four terms, in the order the eye notices them:

1. **Altitude band** — turf, dried grass and soil below ~120 m; scree to ~420 m; rock to ~1100 m; cooler high rock above. Every boundary is jittered by a broad noise field so it wanders by tens of metres instead of ringing the valley at a constant height.
2. **Slope** — steep ground sheds soil and reads darker and greyer.
3. **Snow** — above `snowLine` (720 m), weighted by slope and broken up with noise so the line is ragged and gullies stay bare. Steep faces keep only 4% weight: carving dark buttresses out of the white is what stops the massif reading as a flat wall. The line is set against the massif crest (~3,900 m), not the valley floor - at 720 m the entire massif sat above it and rendered as one white slab.
4. **Aerial perspective** — a slight lift toward the haze colour with distance, capped at 38% and applied only to the far slice. The scene fog does most of this work; the baked part stops the furthest ridges reading as flat silhouettes against a bright sky.

All values are albedo multipliers on a white material.

## Atmosphere

Not in this module, but tuned with it:

- **Fog** (`WORLD.fog`, applied in `KedarnathScene`) is `FogExp2` at density 0.00016. Linear fog could not do this job: tuned to haze the 4 km massif it also fogged the courtyard, and tuned to keep the courtyard clear it left the furthest ridge as saturated as the nearest. Roughly 0.2% haze at 100 m, 2% at 700 m, 36% at the massif, 82% at the skyline.
- **Cloud** (`environment/SkyDome.tsx`) is two sprite layers: thin valley mist between the near ridges, and cumulus above the massif's crest. Both are deliberately few and faint — an earlier pass had the mist wide, close and at half opacity, and it quietly greyed out the whole landscape. If the mountains ever look washed out, hide `valley-mist` before blaming the fog.

## Deviations from the real place

- The massif crest subtends about 29° from the courtyard. The real Kedarnath peak is 3,350 m above the shrine at roughly 6 km, which is also about 29° — so this is close, but the ridge *spacing* is compressed: the whole valley is 8.2 km across rather than tens of kilometres.
- Heights are an artist's composition from photographs, not survey data.
- Conifers appear on the lower slopes. Kedarnath is above the local treeline and the approach photograph has none; see `vegetation.md` for why they are there and how they are kept away from the shrine.

## Tuning

`scratchpad/harness/probe.mjs` samples the height field through the dev server and prints heights and elevation angles by compass direction, plus the maximum height anywhere. It needs no rendering and takes a couple of seconds, which makes it far faster than a screenshot round-trip for checking a retune. Always check:

- the elevation-angle column climbs with distance;
- the maximum height is in the 3,000–4,000 m range, not tens of thousands;
- the height near `flatRadius` is still ~0, or the ground is rearing up at the fence.
