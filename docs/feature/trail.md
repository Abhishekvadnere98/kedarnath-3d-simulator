# Pilgrimage trail

**Status:** Planned, chosen by the owner 2026-10-31, waiting for go-ahead · **Fidelity:** Rough · **Depends on:** valley terrain, river

## What it is

The stone path the player walks from low in the valley up to the temple. Matches `public/reference_images/approach-path-photo.jpg`: irregular flat stones laid edge to edge, a low stone edge, turf and grey boulders on both sides, gentle curves, a small red-roofed shelter along the way. Facts and sources are in [`../REAL_KEDARNATH.md`](../REAL_KEDARNATH.md).

## Scope

**Rough pass:** about 600 m of walkable path from z = 49 to z = 650, climbing about 24 m to the courtyard's front gap.

**Later:** bridges, milestones, utility poles, pony tracks, the rest of the walk to Base Camp (1 km). The town attaches to this path afterwards.

## Design

- **Line:** x as a function of z, like the river. Stays between x = -5 and x = +35, because the river hollow can reach x = -24.
- **Width:** 4 m, with a low stone edge.
- **Height:** a smooth grade that follows the terrain and joins the paving at y = 0.05.
- **Ground fit:** the terrain mesh is 16 to 34 m coarse out here, so a ribbon alone would sink into it. The height field blends down to just under the grade near the path, the same approach that fixed the river.
- **Walkable corridor:** 24 m either side of the path. The soft boundary becomes the 118 m circle **plus** this corridor, and the south end is closed.
- **Collision:** a thin trimesh that follows the corridor only. Extending the square grid would cost about 275,000 triangles; the corridor costs about 4,000.
- **Stone:** a new procedural crazy-paving texture. The courtyard's rectangular flagstones are wrong for this path.

## Implementation

| File | Change |
| --- | --- |
| `models/trail/trailPath.ts` | New. Line, grade, width, corridor tests |
| `models/trail/TrailSurface.tsx` | New. Stone ribbon and edge strips |
| `models/trail/TrailScenery.tsx` | New. Boulders and one red-roofed shelter |
| `models/trail/TrailCollision.tsx` | New. Corridor trimesh |
| `models/terrain/valleyHeight.ts` | Blend to the grade near the path |
| `character/CharacterController.tsx` | Boundary allows the corridor |
| `environment/Ground.tsx` | Gap in the front kerb, so the path enters cleanly |
| `environment/Rocks.tsx`, `models/vegetation/AlpineVegetation.tsx` | Keep scatter off the path |
| `utils/textures.ts`, `systems/materials.ts` | Crazy-paving texture and material |
| `KedarnathScene.tsx` | Mount the new components |

## Budget

Under 10,000 triangles, under 5 draw calls, no per-frame work.

## Risks

- **Height field edit reaches everything.** The courtyard must stay at -0.08 and the river must not change. Re-run `scripts/probe-river.mjs` after the change.
- **Coarse terrain poking through the path.** Check from a low camera at the far end.
- **Shadows far from the origin.** The sun rig holds y = 0 while the player drops 24 m. It may need to follow the player's height.

## Verification

1. Probe: grade is smooth, slope stays walkable, courtyard and river unchanged.
2. Scripted walk from the south end to the courtyard, through the gap.
3. Scripted walk through the west gate to the river bank. This was never tested after the area widened.
4. Three screenshots: the view matching the photo, the far end, and the courtyard junction.
