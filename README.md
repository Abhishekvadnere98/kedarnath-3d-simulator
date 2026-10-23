# kedarnath-3d-simulator

A real-time 3D walkthrough of the Kedarnath Temple courtyard in the Garhwal Himalaya, running entirely in the browser.

Walk a pilgrim around the temple platform, look up at the shikhara against the snow peaks, and stop at the entrance for darshan. Every stone, texture and mountain is generated procedurally in code; the build downloads nothing at runtime and works offline.

> **Status:** Phase 1 in progress - temple, courtyard and playable character. See [`docs/STATUS.md`](docs/STATUS.md) for what is done and what is next.

## Stack

React 19, TypeScript, Vite 8, three.js r186, React Three Fiber 9, drei 10, Rapier physics (`@react-three/rapier`), zustand, `@react-three/postprocessing`, `@react-three/uikit`.

## Getting started

Requires Node 20+.

```bash
npm install
npm run dev        # http://localhost:5173
```

Other scripts:

| Command | What it does |
| --- | --- |
| `npm run build` | Typecheck and production build into `dist/` |
| `npm run typecheck` | TypeScript only |
| `npm run preview` | Serve the production build |

## Controls

| Input | Action |
| --- | --- |
| W A S D / arrow keys | Walk |
| Shift | Run |
| Mouse (click to capture) | Look around |
| Mouse wheel | Zoom |
| E | Interact (temple entrance, Nandi) |
| Esc | Pause / release cursor |

There is no jump, on purpose: this is a pilgrimage walk.

## Project layout

```
src/
  App.tsx, main.tsx          app shell, phase machine, input wiring
  components/                DOM UI: start screen, loading, HUD, panels, menus
  game/
    KedarnathScene.tsx       canvas, renderer settings, scene assembly
    config.ts                world constants (origin, courtyard, player, camera, light)
    models/                  one folder per 3D model - temple, nandi, stone, terrain, character, props
    character/               player controller, follow camera, runtime state
    environment/             sky, lighting, ground, mountains, scatter (being moved into models/)
    systems/                 input, interaction, camera director, materials, frame order
  store/                     zustand store for UI-facing state
  utils/                     noise, seeded random, procedural geometry and textures
public/
  reference_images/          visual references the models are built from
docs/                        status, per-model and per-system documentation
```

World orientation: the temple stands on the origin with its entrance facing +Z (south). Kedarnath peak is behind it at -Z.

## Accuracy

The temple is an artist's interpretation built from reference photographs and published descriptions, not a measured survey. Massing, silhouette and the sequence of elements follow the real shrine; carving detail is invented. The sanctum interior is not modelled.
