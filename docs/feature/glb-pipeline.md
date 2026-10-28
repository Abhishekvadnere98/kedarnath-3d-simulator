# GLB asset pipeline

**Status:** Planned · **Depends on:** models being stable

Every major model exported to a real `.glb` under `public/models/<category>/<name>.glb`, loaded at runtime with `useGLTF` and falling back to the procedural component when the file is missing or fails.

**Export:** a dev-only page renders each model's physics-free visual component into its own scene; a headless-Chrome script drives it and writes a binary GLB with three's `GLTFExporter`, plus a `preview.png`. No Blender required. `InstancedMesh` must be baked into plain meshes (instance colour folded into vertex colour) so any viewer can open the files.

**Why it is not first:** exporting a model that is still being reshaped means re-exporting it every session. Models stabilise, then they get exported.

**Order:** temple, pilgrim, Nandi, mountain rocks, vegetation, props.

**Rule from the brief:** no fake GLBs, no renamed files, no external asset URLs.
