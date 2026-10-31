# Bhim Shila

**Status:** Planned, chosen by the owner 2026-10-31, waiting for go-ahead · **Fidelity:** Rough · **Depends on:** nothing

## What it is

The large weathered boulder directly behind the temple, believed to have stopped the 2013 flood from reaching the shrine. Facts and sources are in [`../REAL_KEDARNATH.md`](../REAL_KEDARNATH.md).

## Scope

**Rough pass:** one displaced rock, one collider, nothing else.

**Later:** painted tilak and offerings, a railing, an information hotspot.

## Design

- Size 6 m wide, 3.6 m tall, about 9 m behind the temple.
- The tower rear is near z = -14, so the rock centre sits near **z = -23** on the temple axis.
- The invisible back wall is at z = -18, in front of that spot. It moves north to about **z = -30**, still on the flat shelf (flat to z = -40), so the player can walk around the rock.
- The side colliders end at z = -17.5, which leaves the back corners open. This changes nothing: the player can already leave by the front gap and the west gate.

## Implementation

- New `src/game/models/bhimShila/BhimShila.tsx`: visual only, using `createRockGeometry` and `rockMaterial`.
- Collider and mount in `KedarnathScene.tsx`, inside `<Physics>`.
- `environment/Props.tsx`: move the back collider. No visual change there.
- **The temple is not touched.**

## Budget

Under 2,000 triangles, one draw call, one collider.

## Verification

One screenshot from behind the temple. Scripted walk around the rock to confirm the collider stops the player.
