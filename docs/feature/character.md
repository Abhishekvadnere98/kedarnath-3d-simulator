# Pilgrim character rework

**Status:** Planned · **Depends on:** nothing

The playable figure is still the first-pass model: capsule limbs, a sphere head, a box backpack, a sine-driven gait. At third-person distance it reads as a toy.

**Target:** ~1.75 m, real proportions, a face, a down jacket with hood and quilting, cargo trousers, trekking boots, a saffron scarf, a backpack with a rolled mat.

**Animation:** keep it driven purely by `CharacterRuntime` (`horizontalSpeed`, `grounded`, `airTime`, `modelYaw`). Smooth idle/walk/run blending, foot roll, hip sway, shoulder counter-rotation, lean into turns. No jump — removed on purpose.

**Structure:** named joint nodes (`pelvis`, `spine`, `chest`, `hip_l`, `knee_l`, … `wrist_r`) and the gait factored into a pure `poseAt()` function, so an exporter can bake idle/walk/run clips into a GLB. Rigid node rig; no skinning needed.

**Budget:** under ~15k triangles.

**Risk:** it is easy to spend a whole session here on something the player sees from behind at six metres. Rough pass first.
