# Bhim Shila

**Status:** Built (rough), 2026-10-31 · **Fidelity:** Rough · **Depends on:** nothing

## What it is

The large weathered boulder directly behind the temple, believed to have stopped the 2013 flood from reaching the shrine. Facts and sources are in [`../REAL_KEDARNATH.md`](../REAL_KEDARNATH.md).

## Scope

**Rough pass:** one displaced rock, one collider, nothing else.

**Later:** painted tilak and offerings, a railing, an information hotspot.

## Design

- Size 6 m wide, 3.6 m tall, about 9 m behind the temple.
- The tower rear is at z = -11.4, so the rock centre sits at **z = -22.5** on the temple axis.
- The invisible back wall is at z = -18, in front of that spot. It moves north to about **z = -30**, still on the flat shelf (flat to z = -40), so the player can walk around the rock.
- The side colliders end at z = -17.5, which leaves the back corners open. This changes nothing: the player can already leave by the front gap and the west gate.

## Implementation

- New `src/game/models/bhimShila/BhimShila.tsx`: visual only, using `createRockGeometry` and `rockMaterial`.
- Hull collider in the same file, mounted in `KedarnathScene.tsx` inside `<Physics>`.
- `environment/Props.tsx`: move the back collider. No visual change there.
- **The temple is not touched.**

## Budget

Under 2,000 triangles, one draw call, one collider.

## Verification

Done 2026-10-31 with `scripts/verify-trail.mjs`: a walk into the rock stops at z = -19.7, a walk beside it continues to the back wall at z = -29.2, and a screenshot from behind the temple confirms the placement.
