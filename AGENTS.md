# AGENTS.md — GTA Padmanabhanagar

Instructions for **any** coding agent (Cursor, Claude, Codex, OpenAI tools, OpenCode, Antigravity, local LLMs) working on this repo.

## What this is
Browser open-world of **Padmanabhanagar, Bengaluru** in `map3d/` (React Three Fiber + Rapier + Zustand + Vite + Supabase map cache).

## Agentic engine (preferred)
Use the packaged tools instead of wandering blindly — **in Cursor**, enable MCP server **`gta-padmanabhanagar`** (see `agent-engine/CURSOR_INTEGRATION.md` and `.cursor/mcp.json`).

```bash
cd agent-engine && npm install
npm run agent -- catalog
npm run agent -- recipes mission
npm run agent -- diagnose
npm run validate:world
npm run agent -- prompt "add a temple delivery mission"
npm run agent -- improve "tune auto handling" --provider manual
# With any OpenAI-compatible API:
# OPENAI_API_KEY=... OPENAI_MODEL=... npm run agent -- improve "fix traffic density" --provider openai
npm run mcp   # MCP stdio server for Cursor / OpenCode / Antigravity / Claude Desktop
```

MCP tools include: modules/recipes, `world_*`, `gd_*`, gameplay helpers (`list_landmarks`, `list_missions`, `draft_mission`, `list_vehicle_specs`, `list_public_assets`, `geo_*`, `suggest_workflow`, `list_cursor_skills`, `verify_all`, …).

**OpenCode:** `opencode.json` at repo root wires the `gta-padmanabhnagar` MCP server automatically. Custom commands: `/gta-diagnose`, `/gta-verify`, `/gta-improve <goal>`, `/gta-world <request>`. Restart opencode after editing config.

**Cursor skills:** `.cursor/skills/README.md` (R3F, gameplay, world craft, GDevelop, perf, assets, MCP).

## Layout
| Path | Role |
|------|------|
| `map3d/src/three/` | Runtime systems (Car, Space, Traffic, NPCs, Police, DayNight) |
| `map3d/src/game/` | Shared data (missions, vehicles, geo, characters, save) |
| `map3d/src/world/` | World craft DSL runtime + sanitizer |
| `map3d/src/state/` | Zustand stores |
| `map3d/src/components/` | HUD / menus / admin / audio |
| `map3d/public/` | GLBs, audio, textures, `world/craft.json` |
| `agent-engine/` | Model-agnostic agent tools + recipes + validation |
| `PROBLEMS_GAPS_ANALYSIS.md` | Known gaps backlog |

## Non-negotiables
1. Geo math lives in `map3d/src/game/geo.ts` — do not fork constants.
2. Mission payouts: one-shot via `missionStore.claimReward` / `finishMission` — never `setCash` in an effect that depends on `cash`.
3. `enter_vehicle` objectives must **not** use spawn lat/lng proximity.
4. Player ground: `GROUND_Y` in `vehicles.ts`; roads sit just under it.
5. Writes from agent tools are limited to `map3d/src|scripts|public` and `agent-engine`.
6. **World craft safety:** follow `agent-engine/SAFETY.md`. Mutating `world_*` tools auto-validate + backup. Call `world_validate` before finishing. Never remove `locked` demos without `force:true`.
7. **GDevelop hybrid:** interiors/cutscenes via `gd_*` + `GDEVELOP_HYBRID.md` — do not rebuild the open world in GDevelop.
8. **Landmarks / look:** Tata Promont = skyline icon. Use `landmark_*` + `visual_*` (see `REALISM_LANDMARKS.md`). Aim for cinematic readability, not fake AAA parity claims.

## Common recipes
- `add-mission` · `tune-vehicle` · `craft-world` · `gdevelop-interior` · `promount-skyline` · `perf-lod`

## Debug
- Dev: `cd map3d && npm run dev` (often `http://localhost:5175/`)
- `window.__GTA_DEBUG__`, `window.__GTA_TRAFFIC__()`, `window.__GTA_WORLD__`

## World craft (3D environment agents)

Persist: `map3d/public/world/craft.json` · Live: `window.__GTA_WORLD__` · Safety: `agent-engine/SAFETY.md` · Guide: `agent-engine/WORLD_CRAFT.md`

## GDevelop hybrid (interiors / cutscenes)

See `agent-engine/GDEVELOP_HYBRID.md`. Keep the OSM city in `map3d`; use GDevelop islands for shops/cutscenes.

| Tool | Purpose |
|------|---------|
| `gd_guidelines` / `gd_list_scenes` | When to use GDevelop + catalog |
| `gd_upsert_scene` / `gd_link_interaction` | Register scene + F-key zone |
| Live | `__GTA_GD__.open('chai-stall')` |

Play: walk to CHAI sprite → **F** → buy chai / leave.

## World craft tools

| Tool | Purpose |
|------|---------|
| `world_guidelines` / `world_limits` | Safety + caps (**read first**) |
| `world_validate` / `world_dry_run` | Validation gates |
| `world_list_backups` / `world_restore_backup` | Undo |
| `world_schemas` / `world_get_state` | Examples + current doc |
| `world_set_env` / `world_set_anim` | Fog, rain, light, NPC anim |
| `world_upsert_object` + `world_add_*` | Place content |
| `world_remove_object` / `world_clear_kind` | Cleanup (`force` for locked) |

Kinds: `prop`, `sprite`, `tree`, `footpath`, `road`, `pavement`, `drainage`, `wall`, `flyover`, `traffic_signal`, `street_lamp`, `interior`, `interaction`, `light`.

```bash
cd agent-engine
npm run validate:world
npm run agent -- tool world_guidelines "{}"
npm run agent -- tool gd_list_scenes "{}"
npm run agent -- tool world_add_prop "{\"lat\":12.9215,\"lng\":77.5601,\"shape\":\"box\",\"label\":\"Crate\"}"
```

## Verify
```bash
cd agent-engine && npm run validate:world
cd map3d && npx tsc -p tsconfig.app.json --noEmit
cd agent-engine && npx tsc -p tsconfig.json --noEmit
```
