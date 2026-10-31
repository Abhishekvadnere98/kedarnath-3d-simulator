# Bhim Shila

The boulder behind the temple. Facts and sources are in [`../REAL_KEDARNATH.md`](../REAL_KEDARNATH.md); the plan is in [`../feature/bhim-shila.md`](../feature/bhim-shila.md).

Source: `src/game/models/bhimShila/BhimShila.tsx`

- `BhimShilaModel` is visual only, for GLB export. `BhimShila` adds a convex hull collider.
- 6 m wide, 3.6 m tall, 4.8 m deep, on the temple axis at z = -22.5.
- Sized from the geometry's measured bounds, because displacement moves the surface by up to a third of the radius.
- The courtyard's invisible back wall moved from z = -18 to z = -30 in `environment/Props.tsx`, so the player can walk round the rock. The temple was not touched.
