# Padmanabhanagar rendering investigation — 15 October 2026

## Supabase recheck: source mismatch

The user-linked Supabase project `wvprwgvccxuwuwrgwwis` reports `ACTIVE_HEALTHY`.
Exact SQL counts confirm 17,320 buildings, 1,795 roads, 4 vegetation records,
0 places, 0 elevation samples, 162 traffic infrastructure records, 203 land-use
features, 25 map tiles, and 28 texture-library records. `npc_spawns` and
`admin_config` do not exist in its public schema.

The game's configured connection points to a Neon host, despite using an
environment variable named `SUPABASE_CONNECTION_URL` (or its legacy spelling).
The current local `/api/map` returned HTTP 200 in 7.77 seconds with the richer
Neon dataset described below. Supabase availability does not change which
database the game reads. The connection was not switched during this recheck.
Switching directly would lose the current places, elevation, and most vegetation
from the rendered dataset until the projects are reconciled.

## What the real data request showed

Local `/api/map`, with network access enabled, returned HTTP 200 with 21,006,058
characters of JSON (about 21 MB for its predominantly ASCII/base64 content).
Repeated local request times were approximately 17.6–20.6 seconds. These are
end-to-end fetch timings, not isolated database execution times or mobile results.

The response contained 17,341 buildings, 1,798 roads, 950 vegetation records,
599 places, 600 elevation samples, 162 traffic infrastructure records, 223 land-use
features, 25 map images, and 646 NPC spawns. The map data exists and reaches the app.
It does not follow that all geometry, elevations, or appearances are faithfully used.

The 21 root-level supplied GLB files total 539,071,500 bytes (514 MiB). Examples:
loader 77.9 MB, nano 49.0 MB, safari 45.8 MB, alto 41.9 MB, bicycle 41.7 MB.
Network size alone does not establish triangle counts or GPU memory consumption.

## Confirmed defects addressed in this pass

1. **Different geographic origins.** `Space`, traffic, building collision, and
   physics used west=77.5458 while the shared geo module, player, NPCs, vehicles,
   and world landmarks used west=77.5340. The origin difference is approximately
   293.3 world units along X. Those systems now call the shared geo projection.
   The existing game scale (51,000 units/degree) remains unchanged; it is a
   compressed game world, not a literal one-unit-per-geographic-metre model.
2. **Infinite React update loop.** `InteractionSystem` selected a newly filtered
   array on every Zustand snapshot. It now selects the stable source array and
   memoizes filtering. This is significant with Zustand 5 / React 19.
3. **Missing model crashes.** The stall existence probe accepted HTTP 200 HTML
   returned by Vite for absent GLBs. Both stall loaders now check the binary GLB
   signature before choosing a model over the procedural fallback.
4. **Repeated road meshes.** Each tile rendered the entire geometry of every road
   touching it. Active road IDs are now deduplicated into one road layer, retaining
   the 3x3 active tile window. Road furniture is assigned one owner tile.
5. **Unstable detail selection.** A 75-unit radius around tile centres left the
   corners of a 150-unit tile outside high detail. Detail now uses distance to the
   tile edges and hysteresis (25-unit entry / 45-unit exit).
6. **Lost skyline.** Building heights were capped at 11 or 12 units, regardless
   of source data. Both detailed and merged geometry now preserve heights up to
   a defensive 200-unit ceiling.
7. **Terrain hiding streets.** Only terrain applied elevation; roads, buildings,
   and collision ground remained planar. Terrain relief is temporarily disabled,
   leaving the source elevation data intact. Correct hills require a common
   sampled surface across rendering, physics, and placement; this is still work.
8. **Variable physics stepping.** Rapier now uses a fixed 1/60-second step with
   interpolation.
9. **Unbounded pixel cost.** A renderer controller starts coarse-pointer devices
   at DPR <=1 and adjusts slowly between 0.75 and the device budget. It respects
   the selected FPS cap. `window.__GTA_RENDER__` exposes sampled FPS, DPR, draw
   calls, triangles, geometry count, and texture count for actual profiling.
10. **Eager traffic downloads.** Removed common-fleet preload; nearby vehicles
    still load the supplied models through the existing proximity loader.
11. **Failed API responses masquerading as a city.** The app now checks response
    status and required arrays, and shows an error plus retry action on failure.

Blender was found at Blender 5.2. The repository's `blender_make_street_stall`
tool generated `public/models/street-stalls/stall_snack.glb` (27,000 bytes).
The existing manifest already references it. Existing vehicle and chai assets
remain in use. No external Blender MCP connection was available in this chat;
the repository tool was invoked through its CLI.

## Remaining causes of weak likeness and latency

- `/api/map` is implemented in the Vite dev-server configuration. It issues
  sequential whole-table queries, joins facade image data, and includes base64
  map tiles. There is no spatial request window or persistent streamed tile
  cache. Initial transfer and database latency are not fixed by the render work.
- A Vite `configureServer` API is not itself a production API deployment.
  Production hosting needs a real server route or prebuilt world tile artifacts.
- OSM footprints are extruded with generic facades. POI names and street-view
  image records do not reconstruct real building geometry. Generated facade art
  is an approximation, not measured neighbourhood appearance.
- Entire detailed tiles can still contain many individual building meshes and
  roof props. More aggressive per-building distance selection, baked tile meshes,
  and shared material atlases should replace runtime mesh rebuilding.
- Merged roofs use a centre fan rather than robust triangulation; concave
  footprints can be wrong. Land-use polygons can be duplicated across tiles.
- Multiple controllers write scene fog. World craft defaults use far=220, which
  obscures distant landmarks. Resolve ownership and tune sightlines together
  with the Promont ridge and model placement.
- Existing high-detail vehicle GLBs need measured mesh/texture budgets, baked
  mobile LODs, compressed textures, and an eviction policy. Removing eager
  preload reduces startup work but does not shrink a 42 MB vehicle.
- Real elevation integration is incomplete. Do not re-enable displaced terrain
  without lifting streets, buildings, vehicles, vegetation, and collision ground
  onto the same surface.

## What transfers from PlayGTA5

The inspected community launcher describes a WebAssembly/WebGPU client snapshot,
separate large game data, and a reduced-resource profile with 75% render scale:
https://github.com/Adityabaskati-weeb/playgta5

This is not a reusable React Three Fiber city renderer. The applicable principles
are render budgets, resolution scaling, spatial streaming, preprocessed geometry,
and background asset decoding. The current pass implements adaptive resolution
and reduces redundant work. Engine migration or copying its runtime was not done.
Its presence in a browser does not establish good performance on this project's
target phones.

## Next implementation order

1. Export versioned static world tiles from the real data: geometry and IDs first,
   facade imagery separately. Load the spawn tile immediately, prefetch its ring,
   cap concurrent downloads, and cache tiles in IndexedDB. Establish cold/warm
   startup, transferred bytes, frame-time p50/p95, and memory baselines.
2. Bake building/road meshes by tile and material. Correct concave roofs and
   shared elevation. Replace per-tile mount spikes with budgeted preparation.
3. Produce optimized LOD variants of supplied assets without overwriting masters;
   measure triangles, texture dimensions, draw calls, and decoded memory.
4. Build one geographically verified street slice: accurate road widths,
   junctions, setbacks, Kannada shopfronts, compound walls, roof tanks, canopy,
   and Promont sightline. Use street references to approve the result before
   expanding the same kit to the whole neighbourhood.
5. Test on a physical Android phone and desktop. Headless browser counters are
   diagnostic evidence, not a hardware FPS claim.

## Validation

- App TypeScript check passed after the runtime fixes.
- Agent engine TypeScript check passed.
- `world_validate` passed with no errors or warnings; craft.json was not changed.
- Real API data was verified outside the network sandbox.
- A clean headless Chromium session entered gameplay and captured the actual
  spawn view without page errors. Renderer counters reported 2,158 draw calls,
  1,920,525 triangles, 2,615 geometries, and 140 textures. These counters vary
  with simulation and asynchronous model loading; they are a single observation,
  not an average or before/after comparison. Headless FPS was unsuitable for a
  hardware performance claim.
- `map3d/scripts/render-audit.mjs` captures API counts/timing, page errors,
  renderer counters, and `playwright-report/render-audit.png` for repeatable QA.
- No before/after FPS improvement or physical mobile performance is claimed.
