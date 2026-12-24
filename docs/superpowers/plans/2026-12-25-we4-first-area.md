# WE4 First Area Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One finished, connected set of real streets with a Max Payne 1/2 look, where Prajwal, Ullas, Anagha and Anusha play through the cricket ball, the Kalla Police chase and the bumper crash.

**Architecture:** Keep the `map3d` game. Correct the world scale, then add a self-contained `src/we4/` module: photo-textured street kits, cast, companions, dialogue and story missions. Pure logic lives in alias-free `.ts` files so Node can test it; React components only render that logic.

**Tech Stack:** React Three Fiber, Rapier, Zustand, Vite, Playwright, Blender 5.2 (scripted), Pillow.

**Spec:** `docs/superpowers/specs/2026-12-25-we4-first-area-design.md`

## Global Constraints

- Work on branch `we4-first-area`. The user's uncommitted `missions.ts` and `pnagarLandmarks.ts` edits go in as their own first commit, unchanged. Never stage `map3d/public/benglooru_assets/`, `VIGA`, `streetview-to-3dgs` or `*.tsbuildinfo`.
- 30 FPS or better, median and while moving, 1280x720, GTX 1650.
- Geo math only in `src/game/geo.ts`. Payouts only through `claimReward` / `finishMission`. `enter_vehicle` objectives never use proximity.
- Run `world_validate` after any `craft.json` change.
- No exact home addresses, and no file or comment that ties a friend's home to a named street.
- Nothing from `D:\quiet-veil`'s story. No dependency on `benglooru_assets`.
- No uploads to any online service without the user's approval of service, cost and pictures.
- `D:\we4` is read-only. Copied source pictures stay out of git (`map3d/public/we4/` is ignored); scripts and manifests are committed.
- Tests: `node --experimental-strip-types scripts/<name>.mjs` from `map3d`. Tested `.ts` files use relative imports with extensions and type-only `@/` imports.
- Each check finishes in about a minute; independent checks run in parallel, but frame-rate measurement always runs alone.

## Review Focus

1. Player switches character while driving: stays in the same vehicle, does not fall out or duplicate (Task 7).
2. Player wanders off or the chase timer runs out: a clear retry from the last scene, not a silently vanished mission (Task 9).
3. A picture, model or portrait is missing: a plain fallback and a playable game, not a black screen (Tasks 4, 6, 8).
4. An old save made at the old world scale is loaded: player lands on a road, not inside a building (Task 2).
5. Interact, Escape or phone pressed during dialogue: dialogue does not skip twice, and movement comes back when it closes (Task 8).

## File Structure

| File | Responsibility |
|---|---|
| `scripts/measure-fps.mjs` | Standing and moving frame-rate check |
| `scripts/we4/build_textures.py` | Crop and flatten `we4` pictures into tiling textures |
| `scripts/we4/build_cast.py` | Blender: four rigged characters |
| `src/we4/area.ts` | Street ids, bounds, anchors |
| `src/we4/facade.ts`, `StreetKit.tsx` | Facade layout logic; street rendering |
| `src/we4/ParkAndCourt.tsx` | RK Layout Park and badminton court |
| `src/we4/cast.ts`, `Companions.tsx` | Cast data, following, switching, seats |
| `src/we4/dialogue.ts`, `DialogueBox.tsx` | Dialogue state and screen |
| `src/we4/story.ts` | Scenes and missions |
| `src/we4/chase.ts`, `ChaseSystem.tsx` | Chase rules; the pursuing cycle |

---

### Task 1: Trustworthy checks

**Files:** Create `scripts/measure-fps.mjs`; modify `map3d/package.json`.

**Produces:** `npm run test:fps`, printing JSON `{gpu, still:{medianFps,p95Ms}, moving:{medianFps,p95Ms}}`, exit 1 if either median is under 30.

- [ ] Create the branch and commit the user's two files unchanged.
- [ ] Add `--experimental-strip-types` to the `test:motion` commands. Run `npm run test:motion`; expected: PASS lines from both scripts.
- [ ] Write `measure-fps.mjs`: Playwright, channel `chromium`, args `--force_high_performance_gpu --ignore-gpu-blocklist`; menu, click start, 10 s settle, 8 s still, 8 s holding `w`. Fail if the GPU string lacks `NVIDIA`.
- [ ] Run it on the untouched game and save the output to `docs/superpowers/plans/we4-baseline.json`. Expected still median: roughly 28-30.
- [ ] Commit.

### Task 2: True-size world

Today `GEO_SCALE` is 51000 units per degree, but a degree is 111195 m, so distances are 46% of real while people and cars are full size.

**Files:** Modify `src/game/geo.ts`, `src/game/saveGame.ts`, `src/three/Car.tsx`, `src/three/Vehicles.tsx`, `src/three/Space.tsx`, `src/game/authoredBuildings.ts`, `public/world/authored-assets.json`, `agent-engine/src/tools/gameTools.ts`, `scripts/find_clear_spawn.js`; test `scripts/test-scale.mjs`.

**Produces:** `GEO_SCALE = 111195`; `WORLD_SCALE_VERSION = 2` in `geo.ts`.

- [ ] Write the failing test: two points 0.001 degrees of latitude apart project 111.195 units apart (tolerance 0.01); `unproject(project(p))` returns `p` to 1e-9; `haversineMeters` agrees with projected distance within 0.5% across the bounds; the constant in `gameTools.ts` equals the one in `geo.ts`.
- [ ] Run it; expected: FAIL, 51 instead of 111.195.
- [ ] Change the constant. Multiply hard-coded scales derived from the old value by 111195/51000, including the cafe's `scale` and `heightWorld`. Positions given in lat/lng need no change.
- [ ] Add a save test: a save without `worldScaleVersion: 2` keeps cash and progress but spawns at the default road spawn. Implement in `saveGame.ts`.
- [ ] Run `test:motion`, `test-scale`, both type-checks and `validate:world` in parallel; expected: all pass.
- [ ] Take screenshots at spawn, the cafe and the park. Check that the car sits on the road, buildings do not overlap the carriageway, and the camera is not inside walls.
- [ ] Run `test:fps`, record the result, commit.

If this breaks something that cannot be fixed within the task, stop and tell the user instead of quietly returning to the squashed scale.

### Task 3: Clean screen

**Files:** Create `src/state/devMode.ts`; modify `src/ui/App.tsx`, `src/components/MissionUI.tsx`, `src/components/NeighborhoodInfo.tsx`; test `scripts/verify-hud.mjs`.

**Produces:** `isDevMode(): boolean`, true only for `?dev=1` or `localStorage.gtaDev === '1'`.

- [ ] Write the failing browser test: in normal play, `CREATOR MODE`, `ADMIN GAME ENGINE`, `ASSETS (Ctrl+S)` and the controls list are absent; minimap, objective, health and `PHONE · P` are present. With `?dev=1`, the first three are present.
- [ ] Gate the top bar, asset dashboard, cheat console and admin engine on `isDevMode()`. Show controls for the first 10 s only. Move Save into the pause menu. Keep the map attribution in small text.
- [ ] Show only the current objective; keep objective and minimap from overlapping at 1280x720 and 390x844.
- [ ] Run the test, update `verify-game.mjs` to use `?dev=1` where it needs those tools, commit.

### Task 4: Photo textures and street kit

**Files:** Create `scripts/we4/build_textures.py`, `scripts/we4/crops.json`, `src/we4/area.ts`, `src/we4/facade.ts`, `src/we4/StreetKit.tsx`; modify `src/three/Space.tsx`, `.gitignore`; test `scripts/test-facade.mjs`.

**Produces:**
- `WE4_ROAD_IDS: string[]` = `road_41196287`, `road_41196284`, `road_41196243`, `road_794238872`, `road_41196249`, `road_41196257`
- `isInWe4Area(lat: number, lng: number): boolean`, within 40 m of those roads
- `layoutFacade(input: {id: string; widthM: number; levels: number}): FacadePiece[]`, where `FacadePiece = {kind: 'wall'|'window'|'door'|'balcony'|'gate'|'stairs'|'shutter'; x: number; y: number; w: number; h: number; tex: string}`

- [ ] In a virtual environment, build the textures: perspective-corrected crops listed in `crops.json`, 512 or 1024 px, edges blended to tile, lighting flattened. Need at least 8 walls, 6 windows, 4 doors, 4 gates, 3 balconies, 2 shutters, plus asphalt, footpath, kerb, bark and foliage cards. Crop out people, number plates and readable house numbers.
- [ ] Write failing facade tests: same id gives the same layout; pieces stay inside the facade and do not overlap within a floor; every ground floor has a door or gate; 20 neighbouring ids produce at least 6 different wall textures.
- [ ] Implement `layoutFacade`, then `StreetKit` to render it on real footprints: road-facing wall gets the full kit, other sides get plain photo walls. Merge by material; at most 60 draw calls for the whole area.
- [ ] Skip area buildings in the generic renderers. Collision keeps the existing footprints; add compound walls and gates to `obstacleRegistry`.
- [ ] Fallback test: block `/we4/textures/*` in the browser; the game still starts, with plain-coloured facades.
- [ ] Compare screenshots with the matching source pictures side by side. Run `test:fps`, commit.

### Task 5: Dressing and mood

**Files:** Create `src/we4/StreetDressing.tsx`, `src/we4/Mood.tsx`; modify `StreetKit.tsx`, `src/three/VisualQuality.tsx`.

- [ ] Add instanced trees with foliage cards, leaning poles with sagging wires, parked scooters and covered cars, plant pots, rubble, painted kerbs, and Ullas's katte (stone bench). Dressing never blocks the carriageway: keep 2.75 m clear each side of the centre line.
- [ ] Add baked darkening through vertex colours at wall bases, under balconies and under trees; soft blob shadows under people and vehicles; warm late-afternoon light, haze and light film grain. No real-time shadow maps.
- [ ] Extend `test-facade.mjs`: no dressing position falls inside the clear carriageway or a building footprint.
- [ ] Run `test:fps`. If under 30, reduce dressing distance first, then texture size. Commit.
- [ ] **Show the user screenshots and get their view on the look before continuing.**

### Task 6: Park, court and cast models

**Files:** Create `src/we4/ParkAndCourt.tsx`, `scripts/we4/build_cast.py`, `src/we4/cast.ts`; test `scripts/test-cast.mjs`.

**Produces:** `type CastId = 'prajwal'|'ullas'|'anagha'|'anusha'`; `CAST: Record<CastId, {name: string; model: string; portraitDir: string; heightM: number; color: string}>`; models `/we4/cast/<id>.glb`.

- [ ] Build the park at mapped `leisure_579494263`: spear-top fence with gold tips, gate, slide, gazebo, hedge, painted kerb. Put the clay badminton court beside it, with white lines, yellow posts and a net. Its true position is unconfirmed, so mark it `confirmed: false` in `area.ts`.
- [ ] Build four low-poly characters in Blender (4,000-7,000 triangles, one 1024 px texture each) with the bone names `TexturedHuman` already uses. Outfits follow the `we4` standing art: tie-dye sleeveless hoodie and cream cargo shorts; charcoal tee, black shorts and yellow backwards cap; black `WILD` tee and tan cargos; green tee and grey trousers with yellow clogs. Confirm which twin wears which from the per-character art. Faces come from the illustrated portraits, not from real photos.
- [ ] Write tests: each GLB loads, has all required bones, stands on Y=0, is within 2% of `heightM`, and is within the triangle budget. The four textures differ.
- [ ] Fallback: a missing cast model uses `citizen-rigged.glb` tinted with `color`.
- [ ] Render idle, walk and seated views of each and inspect for tearing. Commit.

### Task 7: Switching and companions

**Files:** Create `src/we4/companionLogic.ts`, `src/we4/Companions.tsx`, `src/we4/castStore.ts`; modify `Car.tsx`, `Vehicles.tsx`, `CharacterSelect.tsx`; test `scripts/test-companions.mjs`.

**Produces:** `useCastStore` with `active: CastId`, `party: CastId[]`, `switchTo(id: CastId): void`; `followTarget(leader: {x:number;z:number;yaw:number}, slot: number): {x:number;z:number}`; `seatsFor(vehicleType: string, party: CastId[]): {seated: CastId[]; waiting: CastId[]}`.

- [ ] Write failing tests: follow slots are behind the leader and at least 0.9 m apart; an auto seats 4, a bike 2, a cycle 1; the active character is always seated; switching while in a vehicle keeps `currentVehicleId` and `vehicleType`; switching to someone not in the party does nothing.
- [ ] Implement. Companions walk with existing locomotion, avoid building boxes, and reappear behind the player if more than 35 m away and off camera. Friends who do not fit reappear when the player gets out.
- [ ] Keys `1`-`4` switch, and the phone's contacts do the same for touch. Switching moves the camera to that friend's position.
- [ ] Run tests and a browser check that switches on foot and while driving. Commit.

### Task 8: Dialogue

**Files:** Create `src/we4/dialogue.ts`, `src/we4/DialogueBox.tsx`; modify `GamePhone.tsx`; test `scripts/test-dialogue.mjs`.

**Produces:** `type Line = {who: CastId|'narrator'; mood?: string; text: string}`; `useDialogue` with `play(lines: Line[], onDone: () => void): void`, `advance(): void`, `active: Line|null`.

- [ ] Write failing tests: lines play in order; `onDone` fires exactly once; `advance` within 150 ms of the last is ignored; an empty list finishes immediately; `play` during a running dialogue queues instead of replacing.
- [ ] Implement as a bottom panel with portrait, name and text. Block game input while open and always release it on close or unmount. A missing portrait shows the name only.
- [ ] Phone contacts become the four friends, with the `We 4!` group chat showing messages from finished scenes. The quiet-veil portraits leave the contact list; their files stay.
- [ ] Browser check: `F`, Escape and `P` during dialogue, then confirm the player can walk. Commit.

### Task 9: The story

**Files:** Create `src/we4/story.ts`, `src/we4/chase.ts`, `src/we4/ChaseSystem.tsx`; modify `missionStore.ts`, `missions.ts`, `App.tsx`, `saveGame.ts`, `pnagarLandmarks.ts`; test `scripts/test-story.mjs`.

**Produces:** objective kinds `'talk'` and `'survive_chase'` added to `ObjectiveKind`; `WE4_MISSIONS: Mission[]` with ids `we4_1_the_ball`, `we4_2_kalla_police`, `we4_3_the_bumper`; `stepChase(state: ChaseState, dt: number): ChaseState`, where `ChaseState = {gapM: number; elapsed: number; status: 'running'|'caught'|'done'}`; `retryMission(): void` on the mission store.

- [ ] Write failing tests: missions run in order; each pays once; caught when `gapM < 1.5`; the chase ends `done` at the Circuit Road turning; on timeout or capture the mission offers retry from its last scene; the chaser never exceeds 92% of the player's sprint speed.
- [ ] Mission 1: play as Ullas. Cricket at the park, the ball goes over, fetch it from Anagha at the court. Use the `we4` chapter 2 lines.
- [ ] Mission 2: play as Prajwal. Chapter 4 lines, then run the streets with Anagha chasing on the cycle.
- [ ] Mission 3: a white Etios-like car parked at the turning. A short scripted scene shows the cycle clipping its bumper, with no injury shown, then the chapter 5 lines: the 20,000 repair, the savings, and "And 'WE4' was born."
- [ ] New games start with mission 1. Arjun and tanker missions become `type: "side"`, are never auto-started and stay available from the phone. Fix `saveGame.ts:180`, which assumes the last list entry.
- [ ] Set the Brahmins Cafe landmark to 12.91836, 77.55911.
- [ ] Run all logic tests in parallel, then a browser playthrough of all three missions with teleports between scenes. Commit.

### Task 10: Whole-game check

- [ ] In parallel: every `test-*.mjs`, both type-checks, `validate:world`. Then the production build. Then, alone: `test:fps` inside the new area.
- [ ] Run `verify-game.mjs` desktop and mobile as two separate runs.
- [ ] Play the full story once with real movement, no teleports; take a screenshot of every scene and inspect each.
- [ ] Write `docs/WE4_STATUS.md`: what works, what was measured, what is unconfirmed. Commit.

## Needs the user's eye

- Which real road you call Circuit Road. Pictures and map suggest the slope around 12th Main (Contour Road), 9th Cross and 10th Cross.
- Where the badminton court and Ullas's katte really are.
- Before publishing anywhere: each friend's agreement, and whether the street pictures (they look based on Google Street View) may be used publicly.
