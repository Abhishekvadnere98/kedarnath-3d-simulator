# Weather and time of day

**Status:** Idea · **Depends on:** post-processing

A sun position that can move, with lighting, sky, fog and shadow direction following it: dawn on the peaks, midday, the long gold light the reference photograph was taken in. Possibly light snowfall, and cloud that thickens.

**Why:** among the highest value per line of code in the project, because every surface is already lit from one configurable direction. Most of the work is making `WORLD.lighting` time-driven rather than constant.

**Risk:** the environment map is baked once from a fixed sun position. Moving the sun means regenerating it, which is a visible hitch unless done at a few discrete steps and blended.

**Keep it optional.** A fixed late-morning sun is a perfectly good answer, and it is what the references show.
