# Alpine vegetation

Conifers and scrub on the valley slopes.

Source: `src/game/models/vegetation/AlpineVegetation.tsx`

## The botanical compromise, stated plainly

Kedarnath sits at 3,583 m, **above the local treeline**. The owner's photograph of the approach path has no trees in it at all — just turf, boulders and scree. The owner's target render does have conifers on the lower slopes.

Both can be true at once if the trees are kept well down-valley, so that is what the placement rules do:

- conifers only **below 165 m** above the valley floor,
- only **beyond 200 m** from the temple,
- **thinned toward the north** (85% rejection), where the ground is rock and snow.

Near the shrine there is nothing but grass, juniper scrub and stone. Anyone comparing the courtyard with a photograph will find it treeless, which is correct; the forest is a down-valley silhouette.

## Placement

Rules are declarative, so they stay correct if the height field is retuned. Each species declares an altitude band, a maximum steepness, a distance range and a density, and candidates that fail any test are rejected rather than nudged.

| Species | Distance | Altitude | Max slope | Size | Count (attempts) |
| --- | --- | --- | --- | --- | --- |
| conifer | 200–1500 m | 12–165 m | normal.y ≥ 0.62 | 9–17 m | 900 |
| scrub | 70–520 m | 0.2–110 m | normal.y ≥ 0.55 | 0.8–2.1 m | 700 |

`count` is an **upper bound**, not a guarantee: candidates are drawn uniformly over the annulus and then filtered, which is what makes the distribution follow the terrain instead of fighting it. Expect roughly a third to survive.

Three things stop the result looking machine-placed:

- **The treeline wanders.** The altitude limit is jittered by a low-frequency noise field (±45 m), so the forest edge meanders instead of ringing the valley at a constant height.
- **Trees clump.** A mid-frequency field rejects anything below 0.42, so they gather in stands with clearings between.
- **They lean.** Each instance tilts partly downslope (from the terrain normal) and partly at random, so a hillside is not a field of flagpoles.

Ground height and slope come from `valleyHeightAt` / `valleyNormalAt`, the same functions the terrain mesh uses, so nothing floats or sinks.

## Geometry

Each species is a **single merged geometry**, so one tree is one instance rather than four, and each is drawn with one `InstancedMesh` per variant.

- **Conifer**: a bare lower trunk and three stacked, slightly irregular cones, built at unit height so the instance scale *is* the tree's height in metres. Three seeded variants.
- **Scrub**: a cluster of 3–4 squashed icosahedra. Two variants.

Placements are split round-robin across the variants, so a hillside is not one silhouette repeated.

Per-instance tint goes through `instanceColor`, which three applies without the geometry needing a `color` attribute — unlike the `vertexColors` path used by the terrain and the masonry, which renders black without one.

## Shadows

Conifers do not cast. They start 200 m out and the sun's shadow camera covers 55 m around the player, so a shadow-caster flag would cost a pass and produce nothing. Scrub casts only at high quality (`settings.detailShadows`), where some of it is inside the shadow camera.

## Known limitations

- Flat-shaded cones read as trees in silhouette and at distance, which is all they are asked to do. Anything closer than ~150 m would want a billboarded needle texture; nothing is planted that close.
- No seasonal variation, no deciduous species, no ground-cover flowers.
- Not yet exported to GLB. When the asset pipeline lands (`docs/ROADMAP.md`, item 6), the merged geometries can be baked directly; the instancing would move into the placement layer.
