# Padmanabhanagar realism — landmarks + cinematic look

Tools/skills to recreate unique South Bangalore places and push lighting/art toward **Uncharted Lost Legacy / Ghost of Tsushima / GTA6 readability** (not 1:1 AAA mesh parity).

## Skyline icon
**Tata The Promont** on Hanumagiri = Hollywood-sign role. Ref photo: `map3d/public/world/refs/tata-promount-hanumagiri.png`

## MCP tools
| Tool | Purpose |
|------|---------|
| `landmark_list` / `landmark_get` | POI catalog |
| `landmark_guidelines` | How to dress the neighbourhood |
| `landmark_seed_dressing` | Trees + heal/repair interactions |
| `visual_get` / `visual_set_preset` | performance \| balanced \| cinematic (ACES) |
| `visual_guidelines` | Art-direction checklist |

## Runtime
- Kits: `IconicLandmarksLayer` (Promont towers, parks, hospitals, petrol, flyover, houses)
- Lighting: `DayNightCycle` west-biased sun + `VisualQualityController`
- Data: `pnagarLandmarks.ts` · `landmarks.json` · `visual.json`

## Quick start
```bash
cd agent-engine
npm run agent -- tool visual_set_preset "{\"preset\":\"cinematic\"}"
npm run agent -- tool landmark_seed_dressing "{}"
# or: cd map3d && node scripts/seed_pnagar_landmarks.js
```

In game: admin **sunset**, look **west** toward Promont.

## Skills
`aaa-env-art-pnagar` · `padmanabhanagar-landmarks` · recipe `promount-skyline`

## Park grass (Unity pack)
Free pack: [Grass Flowers Pack Free](https://assetstore.unity.com/packages/2d/textures-materials/nature/grass-flowers-pack-free-138810)

Export PNGs into `map3d/public/textures/nature/grass/` (see README there). Tool: `grass_pack_status`.
Until then parks use procedural turf.

## Street stalls (Unity pack)
Free pack: [Indian Street Stalls](https://assetstore.unity.com/packages/3d/props/furniture/indian-street-stalls-216128)

Export GLBs into `map3d/public/models/street-stalls/` (see README there). Tools: `street_stalls_pack_status`, `world_add_street_stall`.
Until then chai / Big Bazaar use procedural tarpaulin stalls.

## Blender props (VIGA MCP)
From `D:\gtapadmanabhnagar\VIGA` — create low-poly stalls/trees/lamps in Blender and export GLB for the game:

| Tool | Purpose |
|------|---------|
| `blender_status` | Find Blender + runner |
| `blender_make_street_stall` | Build stall → `map3d/public/models/street-stalls/` |
| `blender_create_prop` | Any preset (stalls, tree, crate, lamp, billboard) |
| `blender_create_primitive` / `blender_execute_code` | Custom meshes |

PowerShell: `cd VIGA; .\scripts\make-stall.ps1 -Variant chai`  
Doc: `VIGA/docs/GAME_BLENDER_MCP.md` · Cursor server: `viga-blender`

## Street View 3DGS (photoreal landmarks)
Repo: `streetview-to-3dgs/` ([upstream](https://github.com/YellowO2/streetview-to-3dgs))

**Hybrid:** splat tiles = photo backdrop at iconic spots; OSM/Rapier stay playable.

**No / low local GPU:** Grok + MCP orchestrate; [HF Space](https://huggingface.co/spaces/potato-bug/street-view-to-3dgs) runs 3DGS. See `streetview-to-3dgs/REMOTE_GPU_HANDOFF.md`.

| Tool | Purpose |
|------|---------|
| `splat_remote_handoff` / `splat_queue_next` | Next landmark + remote GPU instructions |
| `splat_guidelines` / `splat_status` | Strategy + install check |
| `splat_install_from_ply` | PLY → `.splat` + register at lat/lng |
| `splat_list` / `splat_register` / `splat_mark_done` | Catalog + queue progress |

Runtime: `GaussianSplatLayer` · Doc: `streetview-to-3dgs/GAME_INTEGRATION.md`
