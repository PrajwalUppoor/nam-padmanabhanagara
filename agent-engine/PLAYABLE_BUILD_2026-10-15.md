# Padmanabhanagar playable build

## Implemented in this pass

- Published the acquired OSM extract into `map3d/public/data/world/<content-hash>.json`; the game reads the manifest and content-addressed snapshot before attempting the database endpoint. Publication is repeatable with `node scripts/publish-map.mjs` from `map3d`.
- The publication contains 23,479 rendered building footprints, 2,676 road ways, 663 places, and 625 elevation samples. The wider western bounds are included. OSM relations without supported outer geometry are not invented; raw acquisition and existing database backups remain in `scripts/data-refresh`.
- Removed embedded map images and editing metadata from the play payload. Snapshot JSON is 11,254,643 bytes, compared with the previous approximately 21 MB API response. This is a full snapshot, not spatial network tile streaming.
- Corrected footway widths and traffic flags; stopped inventing sidewalks when the source has no sidewalk information. Heights and widths inferred from defaults carry estimate provenance in the publication.
- Limited detailed buildings to the player's vicinity and retained merged geometry at distance.
- Reused the provided human GLB for nearby idle adults. Existing animated walkers remain procedural because that GLB contains no skeleton or animation clips. Pedestrian crowds now refresh around the player and are capped at 40; obsolete NPC colliders are removed.
- Fixed shared car-sized NPC colliders, excluded the driven vehicle from its own collision pool, and prioritized vehicle interaction over overlapping interior zones.
- Fixed touch input sticking after release and released pointer lock when the save dialog opens.
- Added a compact landscape mobile HUD after screenshot review revealed desktop controls overlapping the play area.
- Connected pedestrian schedules to the in-game day/night clock. Previously real-world 9 p.m. removed daytime crowds from a sunny game scene.
- Added nearby place labels, map attribution, and a user-opened Google Street View link using the acquired panorama IDs. The IDs do not provide facade meshes or photogrammetry.

## Run and verify

From `map3d`, with Node on PATH:

```powershell
node scripts/publish-map.mjs
node scripts/test-input.mjs
node scripts/verify-game.mjs
```

The verification script starts an isolated Vite server on port 5176 and launches Chromium with rendering enabled. Install the project's Playwright browser if it is not already available. `--headed` shows the test. Set `GTA_TEST_URL` to test an existing development server instead.

The suite asserts published geography, snapshot startup, the human asset, mission startup, nonzero rendering, live traffic and NPCs, desktop auto entry/exit, keyboard movement, save/load, mobile touch controls, and absence of uncaught runtime errors. It writes `playwright-report/verification.json`, desktop/mobile screenshots, and a failure screenshot when applicable. Failed assertions produce a nonzero exit code. It does not claim exhaustive gameplay coverage.

Additional required checks:

```powershell
node node_modules/typescript/bin/tsc -p tsconfig.app.json --noEmit
node node_modules/vite/bin/vite.js build
# From agent-engine:
node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit
node node_modules/tsx/dist/cli.mjs src/cli.ts validate
```

## Remaining work and limitations

### Visual continuation — 2026-10-16

- Replaced the orange district-wide ground with a neutral warm surface and reduced exaggerated repeating asphalt patches.
- Separated concrete roof caps from facade materials on nearby buildings.
- Preserved the imported player's authored materials rather than mutating the shared pedestrian materials with a character tint.
- Added a locally generated, disposable PMREM reflection environment so metallic imported vehicles render with indirect light; no additional HDR download is required. Increased daytime hemisphere fill and cooled daytime haze.
- Varied the broad crowns of existing street trees while preserving their positions and instanced draw calls.
- Kept save/load confirmation visible until the next action or dialog reopening; a repeat software-rendered browser run missed the old 2.5-second message. Added a ten-minute overall verification deadline with a diagnostic report.
- Inspected desktop/mobile captures. Buildings remain generic approximations, and floating labels still crowd the mobile view. These changes improve readability but do not establish street-level photographic fidelity or physical-device frame-rate guarantees.

- This is a browser prototype, not GTA V/VI feature parity. Full combat, large authored story content, vehicle damage, sophisticated traffic routing, and cinematic character animation are not completed by this pass.
- The visual renderer still uses a flat playable ground. The elevation grid is acquired and published but roads, colliders and terrain need a coordinated elevation migration before it can safely drive terrain relief.
- Original vehicle GLBs are preserved. Some are 25–78 MB and need offline texture/mesh optimization. Headless software-rendered FPS is not a physical desktop/mobile performance benchmark.
- Building footprints are real OSM features; almost all heights and facades are estimated. Google panorama IDs link to references and must not be presented as reconstructed buildings.
- The Supabase/Neon authoritative-source migration is not implemented here. The source publication uses the backed-up current data plus the fresh OSM/elevation acquisition. Database creator edits will not appear in the snapshot until a new export/publication is built. Production admin endpoints need a deployed backend.
- The production bundle remains large (about 3.7 MB JavaScript before gzip). Further splitting and incremental spatial loading remain valuable.

Source references: https://www.openstreetmap.org/copyright, https://open-meteo.com/en/docs/elevation-api, https://developers.google.com/maps/documentation/urls/get-started.
