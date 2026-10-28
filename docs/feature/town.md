# Kedarnath town

**Status:** Planned (after the river) · **Fidelity:** Rough · **Depends on:** valley terrain (done)

## What it is

The settlement around the shrine: stone lodges, dharamshalas and shop rows lining the approach from the south and framing the courtyard's eastern and western edges. Low pitched roofs, rubble-stone walls, painted timber fronts, narrow paved lanes between them.

## Why

The courtyard currently sits alone in an empty meadow, which is not what Kedarnath looks like from any angle. The town is what makes the approach read as *arriving somewhere* rather than walking up to a building in a field — and it frames the temple, which is the whole composition.

## Scope

**Rough pass first — this is the point of doing it early.** A town of grey boxes with correct massing, placed correctly, tells us more about the composition than one beautifully detailed lodge does. Detail comes after it is all standing.

Rough pass:

- Three or four building generators: lodge, dharamshala, shop row, small shrine.
- Each is a stone box with a pitched or flat roof, a door, a couple of windows, and a painted band. No interiors.
- A layout file placing perhaps 30–45 buildings along the approach and around the courtyard edges.
- Box colliders so the player cannot walk through walls.
- Lanes implied by the gaps between buildings; paving comes later.

Later:

- Painted shopfronts, signage, hanging cloth, stacked goods.
- Roof detail: slate courses, tin sheets, stone weights.
- Proper lane paving, steps between terraces, drainage channels.
- Interiors for one or two buildings the player can enter.
- Smoke from chimneys.

## Design notes

- Buildings sit **south and east/west** of the courtyard, on the gentler ground. Nothing north — that is the massif side and it should stay bare.
- Kedarnath is rebuilt post-2013, so a mix of older rubble stone and newer dressed blocks is correct.
- Keep a clear sightline from the approach to the temple facade. The town frames the view; it must not block it.
- Buildings must sit on the terrain: sample `valleyHeightAt`, and flatten a small pad under each so they do not tilt.

## Implementation sketch

`src/game/models/town/` with `townLayout.ts` (positions, types, rotations), a generator per building type, `TownBuildings.tsx` (visual, instanced where possible) and `TownColliders.tsx` (boxes). Same split as the temple: visual and physics separate, so it can be exported to GLB later.

## Budget

Rough pass: aim for under 40k triangles total across the town, and under 15 draw calls by sharing materials and instancing repeated elements (doors, windows, roof slabs).

## Risks

- **Blocking the temple.** Check the view from the spawn point and the approach early.
- **Scale drift.** A lodge is two storeys, roughly 7 m to the ridge. Against a 20 m temple that is small; it is easy to build them too large and shrink the shrine.
- **Draw-call creep.** Thirty buildings each with its own material is thirty draw calls. Share aggressively.
