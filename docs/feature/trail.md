# Pilgrimage trail

**Status:** Planned · **Depends on:** town, river

The stone-paved path climbing from the south, the last stretch of the 16 km walk from Gaurikund. Matches `public/reference_images/approach-path-photo.jpg`: irregular flagstones, a low stone edge, boulders and turf either side, switchbacks on the steeper ground.

**Why:** it gives the valley a direction. Right now the player spawns in a courtyard with no sense of how anyone got there.

**Rough pass:** a ribbon of paving following a path curve from roughly z = +600 up to the courtyard, sampling the terrain height, with a kerb line and scattered boulders. Walkable, so the carve must stay gentle enough for the character controller.

**Later:** milestones, railings on the exposed stretches, resting shelters, pony tracks worn beside the paving.

**Risk:** the playable radius is currently 52 m. Letting the player walk the trail means extending it, which touches the controller's soft boundary and the shadow camera's follow logic.
