# Pilgrim trail

The stone path the player walks up the valley to the temple. Why it was built this way is in [`../feature/trail.md`](../feature/trail.md).

Source: `src/game/models/trail/`

| File | Role |
| --- | --- |
| `trailPath.ts` | Source of truth: line, surface height, width, corridor tests. No dependencies on other models |
| `trailCarve.ts` | `trailTroughAt`, called by the height field. Shapes the valley floor |
| `trailPlacement.ts` | Where boulders and the shelter stand. Plain data, shared by the visuals and the collision |
| `Trail.tsx` | Visual entry point, safe to export to GLB: `TrailSurface` and `TrailScenery` |
| `TrailCollision.tsx` | Corridor trimesh, boulder and shelter colliders. Mounted inside `<Physics>` |

## Numbers

| | |
| --- | --- |
| Length | 603 m, z = 47 to z = 650 |
| Width | 4 m of stone, sloping down 0.75 m either side |
| Height | y = 0.07 at the courtyard, about -22.5 at the low end |
| Grade | About 4%, steepest 5.2% |
| Walkable corridor | 24 m either side of the centreline |
| Triangles | Under 1,000 for the ribbon, up to 3,600 in the collision |

## Things to know before editing

- **The temple is at the top because the terrain was changed to put it there.** The land south of the temple used to rise. `trailTroughAt` pulls it down to the path's grade, out to 150 m either side and fading out by z = 1,300.
- **Change `trailSurfaceY` and the terrain moves with it.** The path must stay above the river, which is at about -23 m at its low end.
- **The path's ground has a bench.** Within 10 m the meadow's bumps are removed, because the terrain mesh is coarser than the 4 m ribbon and any bump would poke through.
- **Collision is ramped at the path's edge.** A square 30 cm step would trap the player off the path, because the capsule cannot climb it.
- **The meadow mesh reaches r = 760** so that the whole path stands on textured ground. The far mesh has vertex colour only and renders much paler.

## Limits

Rough pass. The low end stops in a square cut, and the ground past r = 760 is pale. Both are logged in [`../BUGS.md`](../BUGS.md).
