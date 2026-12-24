# Cursor ↔ GTA Padmanabhanagar integration

This repo is wired so **Cursor Agent** can improve and control the game through MCP tools, project rules, and a skill.

## What was configured

| Piece | Path | Purpose |
|-------|------|---------|
| Project MCP | `.cursor/mcp.json` | Starts `agent-engine` MCP in this workspace |
| User MCP | `%USERPROFILE%\.cursor\mcp.json` | Same server available globally (alongside Unity MCP) |
| Always-on rule | `.cursor/rules/gta-pnagar-cursor.mdc` | Prefer MCP + skills |
| Skills pack | `.cursor/skills/*` | R3F, gameplay, world craft, GDevelop, perf, assets, MCP |
| Agent brief | `AGENTS.md` | Model-agnostic instructions |

## Enable in Cursor UI

1. **Restart Cursor** or open **Settings → MCP** and ensure **`gta-padmanabhanagar`** is listed and green.
2. If it fails: `cd D:\gtapadmanabhnagar\agent-engine && npm install`
3. Open this folder as the workspace root (`D:\gtapadmanabhnagar`).

## What you can ask Cursor

Examples that should call MCP tools:

- “Turn on rain and add a tree near spawn”
- “List GDevelop scenes and link a temple shop”
- “Diagnose open gaps and fix mission payout”
- “Validate craft.json”
- “Open the craft-world recipe and follow it”

## Tool groups

| Prefix / tool | Use for |
|---------------|---------|
| `suggest_workflow` | Route any goal → skills + first tools |
| `list_cursor_skills` / `get_cursor_skill` | Project 3D/gaming skills |
| `world_*` | Props, roads, fog, rain, trees, flyovers, signals, craft.json |
| `gd_*` | Interiors / GDevelop islands / scene catalog |
| `list_landmarks` / `list_missions` / `draft_mission` | Mission authoring |
| `list_vehicle_specs` / `list_public_assets` / `list_admin_knobs` | Vehicles, GLBs, admin |
| `geo_*` / `get_live_bridges` / `get_stack_cheatsheet` | Geo + console bridges |
| modules / recipes / `verify_all` | Safe code playbooks + green gate |

## Skills

Index: `.cursor/skills/README.md`

## Run the game next to Cursor

```bash
cd map3d
npm run dev
```

Then in the browser console (or ask Cursor to remind you):

```js
__GTA_GD__.open('chai-stall')
__GTA_WORLD__.env({ rainEnabled: true })
```

## Optional: Cursor SDK improve loop

```bash
cd agent-engine
# set CURSOR_API_KEY in env
npm run agent -- improve "add a temple delivery mission" --provider cursor
```

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `Cannot find module ...\Users\...\src\mcp\server.ts` | Cursor ignored `cwd`. Config must use absolute `mcp-launch.mjs` (already fixed in `.cursor/mcp.json`). |
| MCP red / failed | `npm install` in `agent-engine`; refresh MCP in Settings |
| Tools missing `gd_*` / `world_*` | Restart MCP from Cursor Settings → MCP → refresh |
| Writes rejected | Read `world_guidelines` / `SAFETY.md` — validation blocked a bad edit |
| Game not updating | Wait ~2.5s for craft poll, or hard-refresh |
