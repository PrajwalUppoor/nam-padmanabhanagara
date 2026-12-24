# WE4 in Padmanabhanagar: first finished area

## Intent
An open-world game where the user and their friends are the characters, in the real neighbourhood. It joins existing attempts: the `map3d` city, the `D:\we4` story, cast and place pictures, and the phone portraits. My reading of the why (not stated by the user): reliving real memories together in the real place.

## Decided by the user
- Build on all the earlier attempts; the user and their friends are in the game.
- Graphics at "Max Payne level".

## My calls (user can overrule)
- "Max Payne level" means Max Payne 1 and 2: low-poly geometry, photo-sourced textures, baked or faked lighting and contact shadows, strong mood. Not Max Payne 3. It refers to graphics only, not to gunplay or tone.
- Single-player story first. Live multiplayer was asked about and not answered, so it is left out of this stage.
- One area finished properly before spreading out.

## Goals
1. **Area:** Prajwal's road, Ullas's katte, RK Layout Park and Circuit Road, connected on the real street map, with gates, compound walls, balconies, stairs, trees, poles, parked scooters and cars. Textures come from the `we4` place pictures.
2. **Cast:** Prajwal, Ullas, Anagha and Anusha as distinct rigged 3D characters in their `we4` outfits. The player can switch between them; the others follow on foot and ride along.
3. **Story:** the cricket ball in the badminton court, then the Kalla Police chase, ending at the car bumper. Dialogue uses `we4` lines and portraits.
4. **Screen:** minimap, objective, health and phone only. Creator, admin and asset tools are hidden behind a developer switch.
5. **Speed:** 30 FPS or better, median and in motion, on the GTX 1650 at 1280x720. Baseline on 2026-12-25: about 28 FPS standing still.

## Non-goals
Multiplayer, whole-city rebuild, later chapters, Max Payne 3 fidelity, gunplay.

## Anti-goals
- Generic cream boxes in the finished area.
- Anything drawn from the real friend's trauma in `D:\quiet-veil`.
- Exact home addresses in the game or repo; homes are placed on the right kind of street, not pinpointed.
- Going online before the friends agree.
- Deleting earlier work. The Arjun and tanker missions become optional side missions.

## Constraints
- Runs in the browser on the existing React Three Fiber stack; `AGENTS.md` rules apply (one geo source, one-shot payouts, world craft validation).
- Local GPU has 4 GB. Anything needing a bigger GPU uses an online service, and only after the user approves the service, cost and which pictures are uploaded.
- Art in `benglooru_assets` has unverified origin; do not depend on it until the user confirms it can be used.
- Uncommitted edits to `missions.ts` and `pnagarLandmarks.ts` are the user's work and are preserved.

## Approaches
| Approach | Trade-off |
|---|---|
| **A. Photo-textured low-poly kits in the current game (chosen)** | Matches the Max Payne look, runs on the laptop, reuses everything built. Needs hand-fitting per street. |
| B. Gaussian-splat street captures | Most photographic, but no walkable collision, fixed lighting, heavy to render, and needs a remote GPU. Possible later as backdrops. |
| C. Restart in Unreal or Unity | Higher ceiling, but discards the working city, driving, traffic and missions, and is heavy for this machine. |

Picked by Claude as part of the design the user went ahead with; the user set the graphics target.

## Left to the builder
Kit dimensions, texture atlas layout, follower behaviour, dialogue layout, level-of-detail distances.

## Known issues to resolve
- Brahmins Cafe mission pin (12.9220, 77.5585) is about 400 m from the user-confirmed pin (12.91836, 77.55911). Use the confirmed one.
- Real positions of the katte, badminton court and Circuit Road must be matched to the map; uncertain ones are marked for the user to check.
