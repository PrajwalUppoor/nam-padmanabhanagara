# Agent Engine — GTA Padmanabhanagar

Model-agnostic **tools + recipes + improvement loop** so Cursor, Claude, OpenAI, Groq, Ollama, or Cursor SDK can safely improve `map3d/`.

## World craft tools

Full guide: [WORLD_CRAFT.md](./WORLD_CRAFT.md) · Safety: [SAFETY.md](./SAFETY.md) · GDevelop: [GDEVELOP_HYBRID.md](./GDEVELOP_HYBRID.md)

```bash
npm run validate:world
npm run agent -- tool world_guidelines "{}"
npm run agent -- tool gd_list_scenes "{}"
npm run agent -- tool world_set_env "{\"rainEnabled\":true}"
```

Every mutating world write is validated, atomically written, and backed up under `map3d/public/world/.backups/`.

## Install

```bash
cd agent-engine
npm install
```

## CLI

| Command | Purpose |
|---------|---------|
| `npm run agent -- catalog` | Game modules |
| `npm run agent -- recipes [q]` | Change recipes |
| `npm run agent -- diagnose` | Print gaps doc |
| `npm run agent -- prompt "goal"` | Build system+user prompt for any chat UI |
| `npm run agent -- improve "goal" --provider manual` | Dry-run prompt dump |
| `npm run agent -- improve "goal" --provider openai` | Tool-calling loop via OpenAI-compatible API |
| `npm run agent -- improve "goal" --provider cursor` | One-shot Cursor SDK (`CURSOR_API_KEY`) |
| `npm run agent -- tool inspect_module "{\"moduleId\":\"missions\"}"` | Call one tool |
| `npm run mcp` | MCP stdio server |

## MCP (Cursor / Claude Desktop)

**Cursor (this repo):** `.cursor/mcp.json` is already configured. Full steps: [CURSOR_INTEGRATION.md](./CURSOR_INTEGRATION.md).

Restart Cursor → Settings → MCP → confirm **`gta-padmanabhanagar`** is on (34 tools: `world_*`, `gd_*`, recipes, typecheck).

Or after `npm run build`: `"command": "node"`, `"args": ["dist/mcp/server.js"]` with `cwd` = `agent-engine`.

## Providers

| Provider | Env |
|----------|-----|
| `openai` | `OPENAI_API_KEY`, optional `OPENAI_BASE_URL`, `OPENAI_MODEL` |
| `cursor` | `CURSOR_API_KEY`, optional `CURSOR_MODEL` (+ peer `@cursor/sdk`) |
| `manual` | none — prints prompt for paste into any agent |

Point `OPENAI_BASE_URL` at Ollama (`http://127.0.0.1:11434/v1`), Groq, Azure, etc.

## Library use

```ts
import { AgentEngine, createOpenAICompatibleProvider } from "@gtapn/agent-engine";

const engine = new AgentEngine();
await engine.improve({
  goal: "Add a chai run to Banashankari",
  provider: createOpenAICompatibleProvider(),
  recipeId: "add-mission",
});
```

## Safety
- `write_repo_file` only allows `map3d/src|scripts|public` and `agent-engine`
- `run_shell` is whitelisted (typecheck, lint, sync vehicles, audio, e2e)
