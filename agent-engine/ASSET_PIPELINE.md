# Shared asset production for all coding agents

Read [the workflow](../map3d/scripts/asset-pipeline/README.md) and [current progress](../map3d/scripts/asset-pipeline/PROGRESS.md).

The existing `gta-padmanabhanagar` MCP server now exposes `asset_pipeline`. Restart the MCP connection after updating this checkout. Cursor/OpenCode can reuse their existing repository configuration. Codex and Antigravity can connect the same stdio server, or invoke the CLI directly; no tool-specific plugin is needed.

Generic MCP server configuration (merge into your host's server list; do not overwrite existing settings):

```json
{
  "command":"node",
  "args":[
    "E:/gtapadmanabhnagar/agent-engine/node_modules/tsx/dist/cli.mjs",
    "E:/gtapadmanabhnagar/agent-engine/src/mcp/server.ts"
  ]
}
```

Use your machine's absolute checkout path. Host configuration keys differ, but the stdio command and MCP tool interface are shared. Node 22.6+ is required by the pipeline worker; Node 24 is recommended.

Tool calls:

```json
{"command":"next","args":{"kind":"building","area":"2_-2","limit":3}}
```

```json
{"command":"claim","args":{"id":"building-building_347139637","owner":"cursor-cafe-01"}}
```

```json
{"command":"brief","args":{"id":"building-building_347139637","owner":"cursor-cafe-01"}}
```

Suggested instruction to any agent:

> Use asset_pipeline and the reference-to-asset README. Continue one actionable asset at a time in the current area. Claim work, inspect the supplied images and available source records, author in Blender, validate, install, compare in-game with references, record evidence and complete only when the acceptance checks pass. Preserve existing work, keep uncertain dimensions explicit, record blockers instead of inventing source imagery, and release the lease before ending the session. Report completed assets and unresolved coverage. Do not equate panorama metadata, a procedural placeholder or a passing loader test with a realistic completed asset.

Blender support: use existing `blender_*` MCP tools for exploration or the pipeline's reproducible `author.py` jobs for export. Both routes submit through the same validation/install/review gates. World-craft edits remain subject to `SAFETY.md` and `world_validate`.
