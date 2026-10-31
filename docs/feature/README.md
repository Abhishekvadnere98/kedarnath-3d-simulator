# Features

One document per feature. Write the doc **before** the code: it is where the scope gets argued down to something buildable, and it is what survives when a session ends mid-task.

## How we work

**Build it rough, then polish.** A feature lands at low fidelity first — simple geometry, cheap animation, no post-processing — and gets refined in a later pass once it is in the scene and we can see it against everything else. Perfecting one thing before the next exists is how the scene ends up with one beautiful mountain and no town.

Each doc carries a **Fidelity** line saying which pass it is in:

| Pass | Means |
| --- | --- |
| **Rough** | Shape and behaviour correct, deliberately cheap. Ship it, look at it, move on. |
| **Polished** | Materials, animation and detail brought up to the rest of the scene. |

## Doc template

```markdown
# <Feature>
Status · Fidelity · Depends on

## What it is          one paragraph, what the player sees
## Why                 what it adds to the scene
## Scope               Rough pass: ... / Later: ...
## Design              placement, dimensions, behaviour
## Implementation      files, how it hooks into existing systems
## Budget              triangles, draw calls, per-frame cost
## Risks               what could go wrong, what to check
## Verification        how we know it worked
```

## The list

| Feature | Status | Fidelity | Doc |
| --- | --- | --- | --- |
| Mandakini river | **Built** (rough) | Rough | [river.md](river.md) |
| Kedarnath town | **Next**, when the owner picks it | Rough | [town.md](town.md) |
| Pilgrimage trail | **Built** (rough) | Rough | [trail.md](trail.md) |
| Bhim Shila | **Built** (rough) | Rough | [bhim-shila.md](bhim-shila.md) |
| Bridges | Planned | — | [bridges.md](bridges.md) |
| Pilgrim character rework | Planned | — | [character.md](character.md) |
| GLB asset pipeline | Planned | — | [glb-pipeline.md](glb-pipeline.md) |
| Post-processing | Planned | — | [post-processing.md](post-processing.md) |
| Ambient audio | Deferred | — | [audio.md](audio.md) |
| NPC pilgrims | Planned | — | [npc-pilgrims.md](npc-pilgrims.md) |
| Minimap and destinations | Planned | — | [minimap.md](minimap.md) |
| Weather and time of day | Idea | — | [weather.md](weather.md) |

Done features move to `docs/models/` (for 3D models) or `docs/systems/` (for behaviour), with the feature doc kept as the record of why it was built that way.

## Related

- [`../REAL_KEDARNATH.md`](../REAL_KEDARNATH.md) — every real element, what is built, what is active
- [`../STATUS.md`](../STATUS.md) — current project state
- [`../PENDING.md`](../PENDING.md) — where the last session stopped
- [`../ROADMAP.md`](../ROADMAP.md) — ordering across features
- [`../BUGS.md`](../BUGS.md), [`../VIOLATIONS.md`](../VIOLATIONS.md)
