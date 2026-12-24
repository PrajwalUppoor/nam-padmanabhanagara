#!/usr/bin/env node
import { AgentEngine, callTool } from "./engine/AgentEngine.js";
import {
  createOpenAICompatibleProvider,
  createManualProvider,
  createCursorProvider,
} from "./providers/index.js";
import { GAME_MODULES } from "./catalog/game-modules.js";
import { CHANGE_RECIPES } from "./catalog/change-recipes.js";
import { findRepoRoot } from "./lib/repo.js";

function usage() {
  console.log(`
GTA Padmanabhanagar Agent Engine

Usage:
  npm run agent -- catalog
  npm run agent -- recipes [query]
  npm run agent -- diagnose
  npm run agent -- validate
  npm run agent -- tool <name> [jsonArgs]
  npm run agent -- prompt "<goal>" [--recipe id]
  npm run agent -- improve "<goal>" [--provider openai|manual|cursor] [--recipe id] [--max-steps N]
  npm run mcp                 # start MCP stdio server

Env for --provider openai:
  OPENAI_API_KEY / LLM_API_KEY
  OPENAI_BASE_URL   (default https://api.openai.com/v1 — also works with Ollama etc.)
  OPENAI_MODEL / LLM_MODEL

Env for --provider cursor:
  CURSOR_API_KEY
  CURSOR_MODEL (default composer-2.5)
`);
}

async function main() {
  const argv = process.argv.slice(2);
  if (!argv.length || argv[0] === "-h" || argv[0] === "--help") {
    usage();
    process.exit(0);
  }

  const cmd = argv[0];
  const repoRoot = findRepoRoot();

  if (cmd === "catalog") {
    console.log(JSON.stringify(GAME_MODULES, null, 2));
    return;
  }
  if (cmd === "recipes") {
    const q = argv[1] || "";
    const list = q
      ? CHANGE_RECIPES.filter((r) => JSON.stringify(r).toLowerCase().includes(q.toLowerCase()))
      : CHANGE_RECIPES;
    console.log(JSON.stringify(list, null, 2));
    return;
  }
  if (cmd === "diagnose") {
    const r = await callTool("diagnose_gaps", {}, { repoRoot });
    console.log(r.ok ? (r.data as any).text : r.error);
    return;
  }
  if (cmd === "validate" || cmd === "validate:world") {
    const r = await callTool("world_validate", {}, { repoRoot });
    console.log(JSON.stringify(r, null, 2));
    process.exit(r.ok ? 0 : 1);
  }
  if (cmd === "tool") {
    const name = argv[1];
    const args = argv[2] ? JSON.parse(argv[2]) : {};
    if (!name) {
      console.error("tool name required");
      process.exit(1);
    }
    const r = await callTool(name, args, { repoRoot });
    console.log(JSON.stringify(r, null, 2));
    process.exit(r.ok ? 0 : 1);
  }
  if (cmd === "prompt") {
    const goal = argv[1];
    if (!goal) {
      usage();
      process.exit(1);
    }
    let recipeId: string | undefined;
    const ri = argv.indexOf("--recipe");
    if (ri >= 0) recipeId = argv[ri + 1];
    const r = await callTool("build_improve_prompt", { goal, recipeId }, { repoRoot });
    if (!r.ok) {
      console.error(r.error);
      process.exit(1);
    }
    const { system, user } = r.data as { system: string; user: string };
    console.log(system);
    console.log("\n---\n");
    console.log(user);
    return;
  }
  if (cmd === "improve") {
    const goal = argv[1];
    if (!goal) {
      usage();
      process.exit(1);
    }
    const providerName = flag(argv, "--provider") || "manual";
    const recipeId = flag(argv, "--recipe");
    const maxSteps = Number(flag(argv, "--max-steps") || 12);

    let provider;
    if (providerName === "openai") provider = createOpenAICompatibleProvider();
    else if (providerName === "cursor") provider = await createCursorProvider({ cwd: repoRoot });
    else provider = createManualProvider();

    const engine = new AgentEngine(repoRoot);
    console.error(`[gta-agent] repo=${repoRoot} provider=${provider.id}`);
    const result = await engine.improve({
      goal,
      recipeId: recipeId || undefined,
      provider,
      maxSteps,
      onEvent: (e) => {
        if (e.kind === "tool_call") {
          const d = e.detail as any;
          console.error(`[step ${e.step}] tool → ${d.name}`);
        } else if (e.kind === "tool_result") {
          const d = e.detail as any;
          console.error(`[step ${e.step}] ← ${d.name} ok=${d.result?.ok}`);
        }
      },
    });
    console.log(result.lastText || JSON.stringify({ steps: result.steps }, null, 2));
    return;
  }

  usage();
  process.exit(1);
}

function flag(argv: string[], name: string): string | undefined {
  const i = argv.indexOf(name);
  if (i < 0) return undefined;
  return argv[i + 1];
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
