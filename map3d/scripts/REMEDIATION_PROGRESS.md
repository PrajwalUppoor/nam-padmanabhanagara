# Remediation progress

Updated 22 October 2026. This file tracks actual implementation separately from planned scope. Existing work in the checkout predates this batch and is preserved.

| Item | Status | Evidence / remaining work |
|---|---|---|
| Data/source audit | Complete | Manifest inspected: 23,479 buildings, 2,676 roads; 187 panoramas; zero façade images |
| Supplied asset inventory | Complete | `public/data/supplied-assets.json`; selected phone art, six portraits and five neighborhood images imported |
| MOVE-01 | Desktop forward-motion check passed | W agrees with controller/camera heading; auto enter/exit passed. Reverse/steering, camera quadrants, touch movement and visual animation review remain |
| TRAFFIC-01 | Partial; sampled corridor check passed | Desktop/mobile samples stay inside lane offset and exclude riderless bikes. Long drives, junction safety and vehicle body clearance remain |
| TRAFFIC-02 | Partial, simulation tests passed | Shared-vertex road continuation with one-way checks and continuous bend offsets; signals, junction priority, dead-end turns and in-world verification remain open |
| RIDER-01 | Open / contained | Riderless NPC bike traffic excluded; rigged riders and player two-wheeler support unfinished |
| NPC-01 / NPC-02 | Open | Supplied images inventoried; primitive/reused 3D NPCs still need rigged replacements and sidewalk routing |
| ART-01 / ART-02 / ART-03 | First café asset implemented | User-confirmed pin 12.91836, 77.55911; Blender GLB + editable source; candidate OSM replacement with load fallback; full district fidelity still open |
| PHONE-01 | Desktop/mobile world scenarios passed separately | Contacts, objectives, GPS/panorama, gallery and input isolation passed. One combined run had an intermittent mobile image decode failure; tracked below |
| PHONE-02 | Open | Full map/waypoints, camera, calls/messages and persistence |
| QA-01 / QA-02 | Partial; desktop/mobile scenarios passed separately | Hardware Chromium removes software-renderer stall; image decode flake and extended driving/reward/mission coverage remain open |

## Verification log

- Initial typecheck identified ES target incompatibility with `String.replaceAll`; corrected to a regular-expression replacement.
- Engine CLI via tsx initially failed in sandbox with `uv_os_get_passwd ENOMEM`; this is an environment execution failure, not a passed validation.

## 21 October 2026 — Blender continuation

- Computer Use skill read and initialization attempted twice (including reset). Both failed with `failed to write kernel assets`, OS error 3. No desktop UI changes were made.
- Used installed Blender 5.2 through the existing VIGA job runner with jobs/output inside map3d. Saved editable `scripts/blender/brahmins-cafe.blend`, reproducible Python authoring/build scripts and GLB.
- User confirmed the cafe pin. Matched a candidate western frontage of `building_347139637`; association/heading remain inferred. Kept the source map publication intact and changed only runtime presentation/collision height.
- Authored mesh replaces both near and distant generic rendering for that footprint. Loading/error fallback retains the generic building.
- Added `/?review=cafe` with orbit/zoom and the supplied reference beside the exported model. `verify-cafe.mjs` passed with no uncaught browser errors; screenshot: `playwright-report/cafe-review.png`.
- GLB validation passed: 695,084 bytes, 13,036 triangles, 10 meshes; grounded at Y=0. Initial excessive sign tessellation was reduced before acceptance.
- Phone pointer-event inheritance fixed so its controls accept mouse/touch inside the HUD.
- Production build passed before the final review-route split, with existing large-bundle/eval warnings. Final checks recorded below when complete.
- Still open: Kannada typography/emblem, weathered materials, foliage/wires/street dressing, measured dimensions/rear reference, distinct rigged NPCs/riders, connected junction routing, broader phone gameplay. No claim of exact neighborhood reconstruction or full parity.

### Final validation for this batch

- `test-motion.mjs`, `test-input.mjs`, `test-cafe-asset.mjs`: passed.
- TypeScript checks for map3d and agent-engine: passed. `world_validate`: no errors or warnings. No craft objects or locked demos were changed.
- `verify-cafe.mjs`: passed. Browser loaded the GLB and reference image, rendered a comparison screenshot, and reported no uncaught errors.
- `verify-phone.mjs`: passed on desktop and mobile. Uses the real phone, mission store, input module and non-interactive HUD parent in an isolated Vite fixture; this is not a full-world gameplay pass.
- The full-world run passed geography, snapshot, launcher, rendered world/NPC/traffic checks, but was stopped during the slow phone scenario. Recorded renderer state was about 1 FPS / 519 draw calls / 334,553 triangles in headless Chromium. Traffic corridor, driving, save/reload and mobile full-world scenarios have NOT been established by this run. Earlier run also encountered React hot-reload detachment during edits.
- Runtime height now follows the same projected footprint scale as the café mesh, retaining model proportions. Existing solid building collision is retained; interiors are not implemented.

New commands (from map3d): `npm run build:cafe`, `npm run test:cafe`, `npm run test:motion`, `npm run test:phone`, `npm run test:cafe:browser`, `npm run test:world`. Browser fixture commands use `GTA_TEST_URL` or default port 5180; full-world runner defaults to its own server on 5176.

- Final production build after placement scaling and review-route changes: passed (26.98s); existing dependency eval, mixed dynamic/static import and large-chunk warnings remain.

## 22 October 2026 — connected traffic and performance investigation

- Connected eligible roads through shared vertices (quantized to 0.001 world units), preserving one-way direction. Selects the straightest available continuation and rejects sharp U-turns; it does not bridge nearby unconnected streets. Short connector roads are retained.
- Lane positions blend vertex normals, eliminating lateral jumps at segment boundaries. Route history is trimmed after 64 passed vertices. Lane-width changes ease over time.
- Routing limits: continuation only at the current road's endpoint, not arbitrary turns at intermediate intersections. No signal/right-of-way control, turn restrictions, dead-end recovery or complete traffic-body clearance yet. This is partial TRAFFIC-02.
- Stabilized generic/authored building arrays so GPS/HUD renders do not repeatedly invalidate merged geometry caches.
- Extended motion regressions: bend continuity, shared endpoints/interior vertices, one-way exclusion, disconnected roads and lane corridor. Motion and input tests passed. Both app and engine TypeScript checks passed. World validation passed with no errors/warnings (tsx needed an approved run outside the sandbox because Windows user lookup failed inside it).
- Full-world Playwright rerun: geography, snapshot/launcher and rendered world/mission/NPC/traffic startup passed. Phone click timed out after 30 seconds. Startup took about 70 seconds; renderer sample rounded to 0 FPS with 693 calls / 874,777 triangles. This is a FAILED end-to-end run; subsequent traffic, movement, save and mobile cases were not reached. Random traffic/assets mean these figures are not a controlled before/after benchmark.
- Added `scripts/profile-world.mjs` to record CPU hotspots and WebGL renderer identity alongside scene counters; results go to `playwright-report/world-profile.json`.

### GPU-backed browser verification

- Profiler identified the headless-shell renderer as SwiftShader (software). About 21.3 of 21.7 sampled seconds were native/program time, not a specific JavaScript function; this does not prove a particular GPU bottleneck. Full Chromium exposes Intel UHD Graphics via Direct3D11 on this machine.
- `verify-game.mjs` now selects full Chromium (`channel: chromium`) and records the actual WebGL renderer. Added `--mobile-only` / `--desktop-only` with separate JSON reports for focused reproduction.
- Hardware run passed all desktop cases: cached map/launcher, world/mission/NPC/traffic startup, all phone apps/images/input blocking, sampled traffic corridor and no NPC bikes, auto enter/exit, W camera/heading agreement, UI save/load, no uncaught errors.
- Combined run failed on a mobile contact image decode. A focused mobile rerun passed every case, including all image decodes, traffic samples, touch-control visibility and no uncaught errors. Treat the decode issue as intermittent/open, not fixed by a retry. Added source URL and load dimensions to future decode errors.
- Evidence: `playwright-report/verification.json` retains desktop passes plus mobile failure; `verification-mobile.json` records the passing focused mobile run; `world-profile-software.json` preserves the software profile. Touch checks establish visibility only, not a completed mobile driving scenario. Save checks establish slot creation/UI load acknowledgement, not full state equivalence.
- The startup FPS sample is still low even with hardware rendering; a target-device sustained performance budget has not passed. No full mission/reward-once or prolonged driving claim.

### Final checks for 22 October batch

- Production Vite build passed (1m20s); existing dependency eval, mixed imports and large-chunk warnings remain. App/engine typechecks and world validation passed.
- GPU-backed diagnostic profile: Intel UHD / D3D11, 12 FPS at capture, 2,232 calls and 1,825,182 triangles. `getProgramInfoLog` consumed about 8.25 of 15.67 profiled seconds, pointing to shader/program startup cost. This was a startup diagnostic with other build work running, not a controlled steady-state benchmark or proof of acceptable performance.
- Next performance work: separate cold/warm and stationary/moving captures; stage shader/material readiness, reduce per-asset draw calls and add actual vehicle/character LODs; then verify frame-time distribution on target hardware. Preserve recognizable local detail while optimizing.


### 23 October — textured citizen restoration and environment corrections

- Blender MCP runner exported an editable normalized source, a skinned citizen, and two bandi prototypes under `scripts/blender/` and `public/models/characters/`.
- Player now actually renders the supplied textured human-derived GLB instead of the primitive GTACharacter that had displaced it. Custom character URLs remain honored. SkeletonUtils cloning isolates bones per actor; original skin texture is retained.
- Blender bone-heat weighting plus seam welding fixed visible tearing in the base citizen's walking preview. Runtime pose ranges are conservative. This remains a first-pass rig without authored clips, facial animation, IK, LODs, or production anatomical acceptance.
- Up to 12 nearby adult male NPCs can use the rigged human while walking. Female/child NPCs no longer incorrectly receive the adult male detailed mesh. Their proper meshes and distinct male identities remain outstanding.
- Bandi models FAILED visual acceptance: bulky fit, arm/body intersections, outdated prototype weights. Kept in the character review only; excluded from live NPC selection. Do not mark Indian clothing complete.
- Removed NPC calls to the shared clock.getDelta; useFrame's delta now drives timing. Mapped coconut crowns use shared instanced arched fronds/leaflets instead of spheres. Broadleaf tree assets still need work.
- Sky sun can move below the horizon; day/night speed zero now freezes correctly. Night appearance and sustained performance still need broader visual review.
- Verification: app/agent TypeScript and world validation passed; motion/input regression suites passed. Desktop Playwright passed map/startup, phone apps/images/input blocking, traffic corridors, auto enter/exit, W camera/heading agreement, save/load UI, and no uncaught errors. Character browser test passed texture loading, independent skeletons and changed bone poses; screenshots were manually inspected and exposed the clothing defects above. Automated pass is NOT a clothing quality approval.
- Evidence: `playwright-report/characters-idle.png`, `characters-walk.png`, `characters.json`, `verification-desktop.json`. Reproduce with `node scripts/verify-characters.mjs` against port 5180, or `GTA_TEST_URL`.
- Street View reference supplied by user: 121 6th Cross Road, Jan 2025, panorama twlDNdZwGWwqZWkMI-zdcw. Visible cream/pink balcony facade, metal rails, shop signs, exterior stairs, water tank, narrow pavement and mature trees. Camera URL is not a verified building centroid. Live browser access remains denied by saved origin permission; no entire-neighborhood survey claimed.

- Final production Vite build passed (66 seconds), with existing dependency eval, mixed-import and large-chunk warnings. Final app typecheck passed. Mobile scenarios were not rerun in this batch.
