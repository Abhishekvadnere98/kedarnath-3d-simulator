# Pilgrimage trail

**Status:** Built (rough), 2026-10-31 · **Fidelity:** Rough · **Depends on:** valley terrain, river

## What it is

The stone path the player walks from low in the valley up to the temple. Matches `public/reference_images/approach-path-photo.jpg`: irregular flat stones laid edge to edge, a low stone edge, turf and grey boulders on both sides, gentle curves, a small red-roofed shelter along the way. Facts and sources are in [`../REAL_KEDARNATH.md`](../REAL_KEDARNATH.md).

## Scope

**Rough pass:** about 600 m of walkable path from z = 47 to z = 650, climbing about 23 m to the courtyard's front gap.

**Later:** bridges, milestones, utility poles, pony tracks, the rest of the walk to Base Camp (1 km). The town attaches to this path afterwards.

## Design

- **Line:** x as a function of z, like the river. Stays between x = -5 and x = +35, because the river hollow can reach x = -24.
- **Width:** 4 m. The first version had a raised dark kerb that looked like a hose, and the photo has none, so the stone now just slopes down into the turf.
- **Height:** a smooth grade of about 4% that joins the paving. **It does not follow the old terrain.** The first probe showed the land south of the temple rising, from 3 m at z = 100 to 32 m at z = 650, so a path laid on it would have walked down to the shrine. The ground around the path is pulled down to the grade instead, which is also what the real valley does.
- **Ground fit:** the terrain mesh is 16 m coarse out here, so a ribbon alone would sink into it. The height field sits 30 cm under the stones near the path, the same approach that fixed the river.
- **Walkable corridor:** 24 m either side of the path. The soft boundary becomes the 118 m circle **plus** this corridor, and the south end is closed.
- **Collision:** a thin trimesh that follows the corridor only. Extending the square grid would cost about 275,000 triangles; the corridor costs about 4,000.
- **Stone:** a new procedural crazy-paving texture. The courtyard's rectangular flagstones are wrong for this path.

## Implementation

Files and editing notes are in [`../models/trail.md`](../models/trail.md).

## Budget

Under 10,000 triangles, under 5 draw calls, no per-frame work.

## Risks

- **Height field edit reaches everything.** The courtyard must stay at -0.08 and the river must not change. Re-run `scripts/probe-river.mjs` after the change.
- **Coarse terrain poking through the path.** Check from a low camera at the far end.
- **Shadows far from the origin.** The sun rig holds y = 0 while the player drops 24 m. It may need to follow the player's height.

## Verification

`node scripts/verify-trail.mjs <outDir>`, last run 2026-10-31 at low quality:

- Ground stays under the stones along the whole path, by at least 15 cm, and the path never turns back uphill on the way to the temple.
- Courtyard unchanged at -0.08. `probe-river.mjs` reports the water still descends with no problem sections.
- Walked uphill at the low end, in the middle and through the gap into the courtyard.
- Stepped off the stones and back on. Stopped by the corridor edge at 25 m and the low end at z = 650.
- Walked through the west gate to the river bank, the first time that was ever tested.

The walks found a real hole in the terrain collision, see B-F15 in [`../BUGS.md`](../BUGS.md).
