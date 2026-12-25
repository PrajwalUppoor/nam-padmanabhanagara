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

## In progress: Promont and the Banagiri Park sunset
- Asked for on 25 December; only looked into, nothing written yet.
- Park at 12.9229,77.5586; Promont at 12.9206,77.5368, about 2.4 km west. Fog and draw distance hide it, so the hill and towers must be drawn as a skyline, sized and placed truly.
- The map has the four towers: Almora, Elana, Altezza, Altura (`building_766650739` to `766650742`), each listed at 12 floors, too low. Today `PromountKit` in `src/world/IconicLandmarksLayer.tsx` draws simple boxes.
- Real look: pale slender towers of different heights on a long white deck over a scrub slope, grey five-floor flats below. Park: terraced, pink and yellow checked tiles, steel handrails, pale blue benches, view west over roofs.

## Next
1. DG bunk, SLV, Shop Rite, Yogananda, DG Hospital, Prarthana, Hillside, Dharmagiri to match the notes.
2. A body of their own for women; faces are still alike.
3. Lanes not yet seen in Street View; rough pins `isro_layout`, `uttarahalli_main`, `big_bazaar`, `banashankari_temple_rd`.
4. Story mission "Not On My Street"; local missions; childhood games; badminton court; Circuit Road loop; phone redesign.
5. Plan tasks 6 to 10, a review of the whole branch, `docs/WE4_STATUS.md`.
6. Website on Render: put off by Prajwal. The build is about 650 MB because of the vehicle models; they need light copies first.

## Known faults
Park grass shows an edge between two greens; ground patch at the north map edge; shirt-coloured patch at the waist of some kurtas; a yellow post in the park; friends' idle lean at Deepavali.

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
