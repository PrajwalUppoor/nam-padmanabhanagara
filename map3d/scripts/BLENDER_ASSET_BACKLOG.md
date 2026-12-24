# Blender and environment production backlog

Inventory: `map3d/public/data/supplied-assets.json` records every supplied file, byte size, category and imported runtime URL. Originals remain in `E:/npcassets`. Only a curated phone/reference subset is imported now.

## Production queue

| ID | Reference | Deliverable | Status / dependencies |
|---|---|---|---|
| CHAR-01 | characters/aanya.jpg, aarohi.jpg, arjun.jpg, kiran.jpg, riya.jpg, rohan.jpg | Six distinct clothed adult NPC GLBs, rig, idle/walk/run/talk clips, LODs | Awaiting 3D authoring; portraits currently used as phone contacts |
| CHAR-02 | Named character sprite folders | Optional dialogue portraits and corresponding character meshes | Sprites are not skeletal animation; inspect full-body reference suitability first |
| RIDER-01 | Vehicle GLBs plus CHAR-01 rig | Seated rider, hands to grips, feet to pegs, helmet variants, lean/enter/exit | Awaiting rig and per-vehicle anchors; don't mount an upright standing mesh |
| BLD-01 | carmel_school.png / carmel_school_road.png | School frontage, gate, wall and street section | Need verified GPS/heading/dimensions |
| BLD-02 | brahmins_cafe.png | Café frontage, balcony, glazing, signs, shop recesses | First GLB + editable Blender source exported and browser-previewed 21 Oct; pin confirmed, footprint/heading inferred; detail/weathering pending |
| BLD-03 | yogananda_hospital.png | Hospital façade, entrance, signage, boundary | Need current reference and footprint matching |
| BLD-04 | prajwal_home_road.png and other home-road references | Residential kit: balconies, parapets, gates, water tanks, grills, compound walls | Match reference proportions; no inferred real address from filename |
| ENV-01 | rk_layout_park*, manjunatha_park, banagiri_park | Park gates, paving, benches, planted boundaries, local tree variants | Verify which reference corresponds to each mapped park |
| ENV-02 | dg_petrol_bunk_signal / circuit_road / road references | Curbs, drain covers, utility poles/wires, road markings, signal poles | Need scale and safe collision simplification |
| LAND-01 | Existing landmark tools and verified skyline references | Tata Promont silhouette and façade LODs | Inspect existing model against calibrated skyline views |
| INT-01 | Supplied room/café/shop interiors | Small GDevelop hybrid interior scenes and entry zones | Follow GDEVELOP_HYBRID.md; not a replacement open world |

## Export contract

- Meters, consistent documented forward axis, applied transforms, ground origin, sensible bounding boxes. Record rotation correction per model, not a global guess.
- GLB with embedded textures; PBR base color/roughness/normal as appropriate. Start with 1–2K textures and measured mesh budgets; generate smaller LODs and collision proxies.
- Humanoids require a real skeleton, skinned mesh, named animation clips and individual skeleton cloning. Rider acceptance includes all seating contact points.
- Keep `.blend`, source references, UV atlases, export settings, material names, LOD budgets and provenance together. Record which parts are observed versus inferred.
- Every placed building needs asset ID, source image, measured/estimated dimensions, lat/lng, heading and footprint association. Mark uncertain matches for review.
- Test front/back/side views, shadows, ground contact, near/far LOD, missing-texture behavior and frame cost in the actual game.

## Visual acceptance

Use fixed in-game camera checkpoints alongside supplied images. Compare façade height, openings, setbacks, sign location, wall/gate style, vegetation, road width and skyline. A source photo in the phone gallery is reference access, not completed environment reconstruction. Brahmins Café is the first Blender-authored mesh (21 October 2026); see `blender/README.md` for provenance, reproduction commands and outstanding detail.


## 23 October character review gate

- Base citizen: supplied textured scan normalized, smoothed, seams welded, bone-heat weights exported. First-pass walking integrated; needs multi-angle gait/IK/contact and sprint/jump acceptance.
- Bandi indigo/maroon: editable Blender prototypes exist but are excluded from live crowds. Refit to torso surface, tailored armholes and collar; transfer approved body weights, then inspect full gait before installation.
- Unique women/children/older adults and additional male identities: not authored. Do not substitute the male source for these groups.
- Coconut crowns: instanced procedural fronds installed; bark/leaf PBR assets, mature local broadleaf species, branch detail and LODs still required.
- 6th Cross Rd user screenshot: model cream facade, rose bands, balcony medallions/rails, recessed shop, steps and tank only after footprint and heading verification. Do not use the panorama camera location as the facade location.
