# Pending work

Where the mountain rework stopped, and what to pick up next. Read this with [`STATUS.md`](STATUS.md) (overall project state), [`ROADMAP.md`](ROADMAP.md) (longer plan) and [`BUGS.md`](BUGS.md).

_Updated: 2026-10-29. Branch: `abhishek/fix/mountains`._

---

## Latest: the river is in

The Mandakini runs past the temple on the west, the player can walk out
to its bank, and the valley is now genuinely a valley rather than a bowl.
Full write-up and the two design traps it hit in
[`feature/river.md`](feature/river.md).

Three things changed that reach beyond the river and are worth knowing:

- **`models/terrain/valleyProfile.ts`** now owns the smooth valley floor.
  The height field builds on it and the river cuts down to it. The town
  should use it too.
- **The playable radius went from 52 m to 118 m**, so the flat box floor
  was replaced by a real terrain trimesh in
  `models/terrain/TerrainCollision.tsx`.
- **The west balustrade has a gate** at z = 10, otherwise the wider radius
  bought nothing.

**Next feature: the town** - see [`feature/town.md`](feature/town.md).
Rough pass first: correct massing in grey boxes beats one detailed lodge.

## Where the mountains got to

The landscape was rebuilt from scratch and **works**. Verified by screenshot, not assumed: layered ridges, snow peaks, green alpine meadow, boulders, conifers down-valley, and the temple still the focal point.

What was replaced: three disconnected meshes (a 420 m square apron that stopped dead, plus two mountain rings sunk 6 m below it) became **one continuous height field**, `src/game/models/terrain/valleyHeight.ts`, sampled by a single polar mesh out to 8.2 km.

Four real bugs were found and fixed along the way — all documented in `BUGS.md` and commented in the source:

1. `smoothMax` added `k/4` even when both layers contributed nothing, chaining to 155 m of false ground at the courtyard edge and wrapping the terrain over the camera like a ceiling.
2. Polar grid triangle winding was inverted, so every face pointed down and backface culling erased the entire landscape except a few crests.
3. World-space XZ UVs smeared the rock texture into vertical streaks on every steep face. The far mesh now uses vertex colour only.
4. Snow line at 720 m put the whole massif above it, rendering a flat white slab.

## Still to do on the mountains

In priority order. None of these block anything; the scene is in a good state.

1. **More rock showing on the massif.** It is still snow-dominated. Either raise `VALLEY.snowLine` above 1,450 m, or strengthen the slope term in `terrainPalette.ts` so faces go barer sooner. Judge it against `public/reference_images/`, where roughly half the massif is dark rock.
2. **Faceting on the peaks.** The far bands step at 110–180 m, so crests read as flat triangles up close to the skyline. Either tighten those bands (costs vertices) or accept it — at 4 km it is only visible on the silhouette.
3. **The massif may be slightly too tall or too near.** It fills most of the frame from the courtyard. Compare against the reference and consider pushing `distance` from 4200 m out toward 5000 m, which lowers its angle without shrinking it.
4. **Sky is barely visible** from the courtyard because the massif fills the view. Worth checking the sky colour on its own once the massif angle is settled — earlier shots suggested it reads pale rather than deep blue.
5. **Cloud needs a judgement call.** Mist and cumulus are currently dialled right down (opacity 0.13 and 0.5) after an earlier pass greyed out the whole landscape. They may now be too subtle. `scratchpad/harness/cloudab.mjs` A/Bs them.

## Not started

- **Post-processing.** `@react-three/postprocessing` is installed and unused. SMAA, N8AO, a little bloom on the kalash, vignette. Roadmap item 4.
- **Human rework.** Still the original `src/game/character/CharacterModel.tsx`. Requirements are written up in `ROADMAP.md` item 7.
- **GLB asset pipeline.** Roadmap item 6, the largest remaining piece.
- **Kedarnath town.** Roadmap item 5.
- **ESLint + husky.** Roadmap item 10.
- **npm scripts for the harness.** The scripts are now committed under `scripts/` (see `scripts/README.md`), but there are no `npm run` entries for them and `puppeteer` must be installed with `--no-save`. Roadmap item 1.

## How to pick this up

```bash
npm run dev                  # http://localhost:5180 with --port 5180
```

Then (after `npm install --no-save puppeteer`):

- `node scripts/probe.mjs` — samples the height field and prints heights and elevation angles by compass direction. No rendering, a couple of seconds. **Use this before screenshots when retuning**; check the elevation-angle column still climbs with distance and the maximum height stays in the 3,000–4,000 m range.
- `node scripts/shots.mjs ./views low` — six fixed camera views.
- `node scripts/cloudab.mjs ./views` — same view with cloud layers toggled off.
- `node scripts/isolate.mjs ./views` — flat-colours the terrain slices, which is how the winding and "what is actually white" bugs were found.

### Two things that cost real time

- **`readPixels` after a manual `gl.render` returns stale data** in this setup. Toggling object visibility and reading pixels showed no change even when the image obviously differed. Take screenshots instead; the composited page is the ground truth.
- **Environment notes.** Node lives at `C:\Program Files\nodejs` but is not always on the shell PATH — prefix with `export PATH="/c/Program Files/nodejs:$PATH"`. Python is not reliably available either, so patch files with `node -e` rather than python. Source files are CRLF, so multi-line string matches in scripts need newline-agnostic regexes.
