# Post-processing

**Status:** Planned · **Depends on:** nothing (libraries already installed)

`@react-three/postprocessing` and `postprocessing` are installed and unused.

**Wanted:** SMAA (edges — the peak silhouettes currently alias badly), N8AO (contact shadows in the courtyard and under the temple cornice), a restrained bloom on the kalash and the lamps, and a slight vignette. Tone mapping moves into the composer.

**Why it is cheap to do well:** one component and a handful of parameters, and it lifts every shot at once.

**Risk:** bloom is the easiest thing in the scene to overdo, and the brief explicitly warns against it. Snowfields are large and bright, so a bloom tuned on the gold kalash will smear the whole massif. Tune it against a snow shot, not a gold one.

**Budget:** one extra full-screen pass per effect. Must switch off at low quality.
