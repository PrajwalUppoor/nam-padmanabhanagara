# Handoff, 25 December 2026

## What Prajwal wants
A finished GTA-style open world of Padmanabhanagar with them and their friends: Max Payne mood with modern light, story and free roam in one world, real places you can enter, childhood games, festivals you can live through, simple controls, very good UI. Wishes in full: `../superpowers/specs/2026-12-25-childhood-games.md` and the local-context document beside it.

## Done
- Title, loading, pause, settings, HUD, phone; Enter and Tab controls.
- Real streets with 19 named places and about 400 homes you can enter; simpler houses, kerbs, poles, trees and parked vehicles built around you everywhere else.
- Seasons and festivals: pink blossom, Holi, Ugadi, Ganesha, Navaratri with dandiya, Deepavali crackers.
- Families at home, varied passers-by, vendors, filmed street fights, garbage dumpers in free roam.
- Places moved to their true map positions after a Street View pass.
- About 60 frames a second on a GTX 1650.

## Promont and the Banagiri Park sunset (done 25 December)
- `src/we4/skyline.ts` (shape, distance rules) and `PromontView.tsx` (drawing, own haze): towers at their map positions, about 25 floors each (a guess; the map says 12). The land is flat in the game, so from afar the hill is raised and everything is drawn 2.3 times larger; true size by the time you walk up.
- `src/we4/banagiri.ts` (layout) and `BanagiriPark.tsx`: tiles, rails, benches, lamps, hedges, trees, visitors. Enter at a bench plays a 30 second sunset; any move key ends it.
- Street haze now follows the time of day unless `fogColor` in `craft.json` is changed from `#cbb896`.
- Not done: the park is level, the real one is terraced; the long block west of it (`building_1217372153`) is a plain box.

## Next
1. DG Hospital, Prarthana, Hillside, Dharmagiri to match the notes. Look at Street View first, then add a front to `src/we4/fronts.ts`, as done for Shop Rite and Yogananda on 31 December.
2. A body of their own for women; faces are still alike.
3. Lanes not yet seen in Street View; rough pins `isro_layout`, `uttarahalli_main`, `big_bazaar`, `banashankari_temple_rd`.
4. Story mission "Not On My Street"; local missions; childhood games; badminton court; Circuit Road loop; phone redesign.
5. Plan tasks 6 to 10, a review of the whole branch, `docs/WE4_STATUS.md`.
6. Website on Render: put off by Prajwal. The build is about 650 MB because of the vehicle models; they need light copies first.

## Known faults
Park grass shows an edge between two greens; ground patch at the north map edge; shirt-coloured patch at the waist of some kurtas; a yellow post in the park; friends' idle lean at Deepavali.

Explained on 31 December: `verify-game` sometimes failed at the walk after leaving the auto. Its own click could swing the camera more than 90 degrees, and it looked before the hero had turned (up to 0.16 s). The check now allows half a second. The game was fine.

## Waiting for Prajwal
- Which Siddhi Vinayaka temple (Banagiri or Outer Ring Road) and which Ramanjaneya temple (Gudda or a smaller one).
- Rights to the models, voices and music in `E:\standalone_benglooru`. Until yes, ideas only.
- Raghavendra Mutt, orange juice centre, badminton plot, Loki's exact spot, which twin is which.

## Decisions to keep
- No cash from festivals. A police star only when a punch lands. Lessons for garbage dumpers embarrass, never hurt.
- Pyramid, Chocolate Box and Kallu Kaddi are dropped for now. "Cherry blossom" is the pink trumpet tree.
- Google and web pictures are only looked at, never copied. Instagram is read-only. No betting or smoking rewards, never with children. Jokes about real businesses stay friendly.
- Hero and friends come from the illustrated `we4` art, not photos. Friends must agree before the game is published.
- `D:\we4`, `D:\quiet-veil`, `E:\standalone_benglooru` and `E:\gtapadmanabhnagar` are read-only sources.

## Handy
- `node scripts/look.mjs OUT_DIR SEASON name:lat,lng,yaw,hour` takes pictures of any spot. OUT_DIR must exist.
- Graphics checks run one at a time. `verify-characters` and `verify-cafe` need a server on port 5180.
- Any model shown for the first time during play should go through `warm()` in `src/we4/easeIn.ts`, or the game freezes for a second.
- People models: `fix-legs.mjs`, then `fix_arms.py` (details in the local-context document).
- Left out of this repository: two PDFs of childhood games (someone else's books), scratch pictures, and the raw Claude session file.

## Added 31 December
- Deve Gowda flyover (`flyover.ts`, `RingRoadBridge.tsx`): Ring Road's through lanes are raised; walk or drive over it and under it. Its height and slope are estimates, not measured.
- Two faults present since the first version are fixed: traffic never kept its progress along the road, so it stood still; and getting out of any vehicle sent the player back to the start.
- Checks choose a free port themselves, because Windows reserves changing blocks of ports. For `verify-game`, `verify-phone`, `verify-characters` and `verify-cafe`, start a server and set `GTA_TEST_URL`.
