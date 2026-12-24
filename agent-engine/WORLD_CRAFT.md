# World Craft for Cursor / OpenCode / Antigravity

One MCP server (`npm run mcp` in `agent-engine`) exposes `world_*` tools so any agent can place and tune the open world **without breaking it**.

**Safety:** see [SAFETY.md](./SAFETY.md) — validation, backups, dry-run, locked demos, runtime sanitize.  
**Runtime:** `map3d/src/world/*`  
**Persist:** `map3d/public/world/craft.json` (poll ~2.5s)  
**Live:** `window.__GTA_WORLD__`

## Cursor
1. Merge `mcp.cursor.example.json` into Cursor MCP settings (fix the absolute path).
2. Enable skill **gta-pnagar-improve**.
3. Ask e.g. “Add a flyover and turn on rain near spawn.” — agent must call `world_validate` after.

## OpenCode
1. Merge `mcp.opencode.example.json` (`cwd` = `agent-engine`).
2. Prefer `world_guidelines` → `world_schemas` → helpers → `world_validate`.

## Antigravity
1. Register MCP from `mcp.antigravity.example.json`.
2. Load `AGENTS.md` + `SAFETY.md` as project instructions.
3. Loop: guidelines → add → validate → (restore backup if needed).

## Tool map

| Tool | Purpose |
|------|---------|
| `world_guidelines` | Safety rules (read first) |
| `world_limits` | Geo + numeric caps |
| `world_list_kinds` | Supported kinds |
| `world_schemas` | JSON examples |
| `world_validate` / `world_dry_run` | Validation gates |
| `world_list_backups` / `world_restore_backup` | Undo |
| `world_get_state` | Read craft doc |
| `world_set_env` / `world_set_anim` | Fog, rain, light, NPC anim |
| `world_upsert_object` | Any kind (validated) |
| `world_add_*` helpers | Prop, road ribbon, interior, interaction |
| `world_remove_object` / `world_clear_kind` | Cleanup (`force` for locked) |

**Kinds:** `prop`, `sprite`, `tree`, `footpath`, `road`, `pavement`, `drainage`, `wall`, `flyover`, `traffic_signal`, `street_lamp`, `interior`, `interaction`, `light`

## CLI

```bash
cd agent-engine
npm run validate:world
npm run agent -- tool world_guidelines "{}"
npm run agent -- tool world_set_env "{\"rainEnabled\":true,\"fogFar\":160}"
npm run agent -- tool world_add_prop "{\"lat\":12.9215,\"lng\":77.5601,\"label\":\"Crate\",\"dryRun\":true}"
```

## Live browser

```js
__GTA_WORLD__.env({ rainEnabled: true, fogFar: 140 })
__GTA_WORLD__.upsert({ id: "t1", kind: "tree", lat: 12.9215, lng: 77.5602, species: "gulmohar" })
```

Invalid objects loaded from disk are **dropped at runtime** (console warning) so a bad file cannot crash the game.
