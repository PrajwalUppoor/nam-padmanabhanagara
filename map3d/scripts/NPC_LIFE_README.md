# Living NPC Generator (Padmanabhanagar)

Populate parks, hotels, hospitals, temples, and streets with animated people.

## Run

```bash
cd map3d
npm run generate:npcs
```

Then restart Vite / hard-refresh. `/api/map` returns `npcSpawns`.

## What you get

| Activity | Where | Animation |
|----------|--------|-----------|
| **Laughing club** | Parks / gardens | Circle + laugh bounce |
| Yoga group | Parks (morning) | Stretch |
| Hospital queue | Clinics / hospitals | Waiting line |
| Hotel entrance | Hotels / lodges | Talking |
| Temple devotees | Temples | Prayer pose |
| School gate | Schools | Talk (+ kids) |
| Eatery / Darshini | Restaurants | Eating |
| Bus stop / stand | BMTC stops | Waiting |
| Chai stall | Near spawn | Drinking + talk |
| Street vendor | Near spawn | Vendor gesture |
| Sidewalk walkers | Residential roads | Walk cycle |

## Files

- `scripts/generate_npc_life.js` — seeds `npc_spawns` table + `public/data/npc_spawns.json`
- `src/game/npcLife.ts` — types / schedule helpers
- `src/three/NPCSystem.tsx` — procedural animated people (limbs, activities)

NPCs are distance-culled (~95m) and capped (~100) for FPS. Morning schedule activates laughing clubs / yoga (5–11 local time).
