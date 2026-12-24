# Padmanabhanagar remediation plan

Baseline: 16 October 2026. Preserve existing uncommitted work. Status and test evidence live in `REMEDIATION_PROGRESS.md`; reference feature gaps in `PLAYGTA5_GAPS.md`; art production in `BLENDER_ASSET_BACKLOG.md`.

## Findings supported by repository inspection

- Published map `717314827d04e4b5`: 23,479 buildings, 2,676 roads, 663 places, 950 vegetation records, 625 elevation samples, 162 traffic infrastructure records, 646 NPC anchors. Data presence does not prove visual fidelity.
- `streetview-grid.json` has 187 panorama IDs/coordinates/dates. No downloaded façade textures or geometry. None of the published buildings has `streetview_image`. `NeighborhoodInfo` opens a Google panorama link; it does not reconstruct a street.
- Buildings use generic footprint extrusion/material classification in `Space.tsx`. No verified reference-to-building alignment exists.
- Traffic wraps last-to-first vertices, picks random lane sides, ignores traffic/one-way flags, and has a minimum speed that prevents stopping. Segment transitions reuse stale geometry.
- Walking yaw uses the opposite X sign from Three's negative-Z forward vector. Walk bob overwrites the character's grounding offset.
- NPCSystem uses primitive bodies and up to eight copies of `/human.glb`. Supplied characters are JPG/PNG portraits/sprites, not rigged meshes.
- Supplied background images are useful visual references, but filenames alone do not establish GPS, scale, camera direction, or current appearance. Several images depict interiors or locations outside the neighborhood.
- Phone assets were not integrated. Existing browser checks verify displacement, not movement direction or lane adherence.

## Ordered work and acceptance gates

| ID | Priority | Work | Acceptance gate |
|---|---|---|---|
| DATA-01 | P0 | Prove published snapshot is loaded in play; expose source/counts and errors | Browser reports snapshot version/counts; no silent empty-world fallback |
| MOVE-01 | P0 | Unify camera-relative walk, model facing, drive/reverse/steer; maintain feet offset | W/S and A/D across camera quadrants, touch release, reverse steering, visual front checked |
| TRAFFIC-01 | P0 | Open polylines, segment-distance stepping, left lanes, one-way/access, braking, registry cleanup | No cross-map chord; lane distance bounded; stop behind obstacles; density zero works |
| TRAFFIC-02 | P1 | Connected endpoint graph, legal junction turns, signal priority and dead-end turnaround | Multi-road route without visible respawn; no red-light entry or junction gridlock |
| RIDER-01 | P0 | Seat/handlebar/foot anchors and rigged riders for player and NPC two-wheelers | Every moving two-wheeler has a posed visible rider; enter/exit and lean verified |
| NPC-01 | P1 | Inventory references, author diverse rigged GLBs, independent skeletons/animation mixers | Distinct textured adults; idle/walk/run/talk; no primitive people or protagonist duplicates |
| NPC-02 | P1 | Sidewalk navigation, crossing rules and avoidance | Pedestrians stay out of walls/traffic and react without sliding |
| ART-01 | P1 | Geolocate/calibrate background and panorama references | Every hero building links source, location, heading, dimensions and confidence |
| ART-02 | P1 | Build local façade kit and hero landmarks in Blender | Matched reference screenshots at fixed camera positions; Tata Promont silhouette readable |
| ART-03 | P1 | Material, ground alignment, GLB orientation, collision and LOD audit | No missing textures, floating assets, box proxies near player, or unbounded decode spikes |
| PHONE-01 | P1 | Supplied phone UI art, contacts, objectives, reference gallery and GPS | Keyboard/touch open/close, focus containment, input isolation, valid images and navigation |
| PHONE-02 | P2 | Actual map/waypoints, calls/messages, camera, persistent settings | Each app has working state/actions; save/reload and mission integration tested |
| QA-01 | P0 | Deterministic motion tests and browser scenarios | Machine-readable failures, screenshots, nonzero exit on failures |
| PERF-01 | P0 | Profile startup and sustained rendering on target hardware; reduce draw calls/asset costs from measurements | Stable interactive frame rate, recorded GPU and frame-time distribution; software-renderer results clearly distinguished |
| QA-02 | P1 | Full journey and visual regression | Start → walk → enter → drive → objective → claim once → save → reload; desktop/mobile |

## Delivery sequence

1. Correct movement/traffic regressions; add measurable diagnostics and regression tests.
2. Import a curated set of supplied assets with provenance; build the first functional phone slice.
3. Produce rigged NPC/rider assets and integrate animation/navigation. Temporary bike exclusion is a containment measure, not RIDER-01 completion.
4. Calibrate references; author one complete recognizable street block before expanding the district. Do not paste full street photos onto arbitrary building walls.
5. Expand connected traffic/junctions and phone gameplay. Complete end-to-end and visual tests after each batch.

## Verification

From `map3d`: `node scripts/test-motion.mjs`, `node scripts/test-input.mjs`, `node scripts/verify-game.mjs`. The browser script starts Vite automatically; `GTA_TEST_URL` selects an existing server; `--headed` enables visible Chromium. Full Chromium is selected to allow hardware rendering; the report records the GPU. `--desktop-only` and `--mobile-only` isolate platform failures and write separate reports. `node scripts/profile-world.mjs` records renderer identity and CPU hotspots.

Typecheck both `map3d/tsconfig.app.json` and `agent-engine/tsconfig.json`; run the engine's `world_validate` gate. Browser reports go to `map3d/playwright-report/verification.json`. Screenshots are evidence for human visual review, not proof of neighborhood fidelity. No claim of full GTA V parity is appropriate.
