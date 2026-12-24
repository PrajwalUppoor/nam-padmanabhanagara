# World Craft Safety

Automation + validation so Cursor / OpenCode / Antigravity cannot break the open world.

## What runs automatically

| Guard | Behavior |
|-------|----------|
| Schema (Zod) | Every mutating `world_*` tool validates kind, fields, colors, sizes |
| Geo bounds | lat/lng must sit in Padmanabhanagar (`GEO_BOUNDS` ≈ map3d `geo.ts`) |
| Limits | max 500 objects, path point caps, fog/rain/anim ranges |
| Locked objects | `locked: true` demos refuse remove/overwrite unless `force: true` |
| Atomic write | temp file + rename; never half-written `craft.json` |
| Backups | Each successful write copies to `map3d/public/world/.backups/` (last 20) |
| `write_repo_file` | Direct edits to `craft.json` go through the same validator |
| Runtime sanitize | Browser drops corrupt objects instead of crashing (`map3d/src/world/sanitize.ts`) |

## Agent tools

| Tool | Use |
|------|-----|
| `world_guidelines` | Mandatory safety checklist |
| `world_limits` | Numeric/geo caps |
| `world_validate` | Gate before finishing |
| `world_dry_run` | Preview a full document write |
| `world_list_backups` / `world_restore_backup` | Recovery |

Pass `dryRun: true` on mutators to validate without writing.

## CLI / CI

```bash
cd agent-engine
npm run validate:world
# or
npm run agent -- validate
npm run agent -- tool world_validate "{}"
npm run agent -- tool run_shell "{\"command\":\"validate:world\"}"
```

Exit code `1` if craft.json is invalid.

## Guidelines (summary)

1. Prefer `world_*` over editing `Space.tsx` for props/env.
2. Stay inside geo bounds; keep counts small.
3. Do not clear locked demos; use `force` only intentionally.
4. After code changes: `run_typecheck`.
5. On failure: restore from `.backups/`.

Full checklist: `world_guidelines` MCP tool or `src/world/guidelines.ts`.
