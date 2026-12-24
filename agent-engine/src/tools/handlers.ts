import { ASSET_PIPELINE_TOOLS, callAssetPipeline } from './assetPipelineTools.js';
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { findRepoRoot, readText, writeText, resolveRepoPath } from "../lib/repo.js";
import { GAME_MODULES, getModule, modulesByTag } from "../catalog/game-modules.js";
import { CHANGE_RECIPES, findRecipes, getRecipe } from "../catalog/change-recipes.js";
import { WORLD_TOOL_DEFINITIONS, callWorldTool } from "./worldTools.js";
import { GD_TOOL_DEFINITIONS, callGdTool } from "./gdTools.js";
import { GAME_TOOL_DEFINITIONS, callGameTool } from "./gameTools.js";
import { LANDMARK_TOOL_DEFINITIONS, callLandmarkTool } from "./landmarkTools.js";
import { BLENDER_TOOL_DEFINITIONS, callBlenderTool } from "./blenderTools.js";
import { SPLAT_TOOL_DEFINITIONS, callSplatTool } from "./splatTools.js";
import { CRAFT_REL } from "../world/limits.js";
import { validateCraftDoc } from "../world/validate.js";
import { backupCraft, validateCraftFile } from "../world/safeWrite.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const GAME_TOOL_NAMES = new Set(GAME_TOOL_DEFINITIONS.map((t) => t.name));
const LANDMARK_TOOL_NAMES = new Set(LANDMARK_TOOL_DEFINITIONS.map((t) => t.name));
const BLENDER_TOOL_NAMES = new Set(BLENDER_TOOL_DEFINITIONS.map((t) => t.name));
const SPLAT_TOOL_NAMES = new Set(SPLAT_TOOL_DEFINITIONS.map((t) => t.name));

export type ToolResult = {
  ok: boolean;
  data?: unknown;
  error?: string;
};

/** OpenAI / Anthropic / MCP compatible tool schemas */
export const TOOL_DEFINITIONS = [
  ...ASSET_PIPELINE_TOOLS,
  {
    name: "list_game_modules",
    description: "List all GTA Padmanabhanagar game modules with paths and risk levels.",
    inputSchema: {
      type: "object",
      properties: { tag: { type: "string", description: "Optional filter tag e.g. perf, missions" } },
    },
  },
  {
    name: "inspect_module",
    description: "Load a module summary and key file excerpts for editing.",
    inputSchema: {
      type: "object",
      properties: {
        moduleId: { type: "string" },
        maxCharsPerFile: { type: "number" },
      },
      required: ["moduleId"],
    },
  },
  {
    name: "list_change_recipes",
    description: "List declarative recipes for common safe game alterations.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string" } },
    },
  },
  {
    name: "get_change_recipe",
    description: "Get full steps, verify checklist, and don'ts for a recipe id.",
    inputSchema: {
      type: "object",
      properties: { recipeId: { type: "string" } },
      required: ["recipeId"],
    },
  },
  {
    name: "diagnose_gaps",
    description: "Read PROBLEMS_GAPS_ANALYSIS.md and return prioritized open gaps.",
    inputSchema: {
      type: "object",
      properties: { maxChars: { type: "number" } },
    },
  },
  {
    name: "search_game_code",
    description: "Search map3d/src for a regex/string (ripgrep if available, else scan).",
    inputSchema: {
      type: "object",
      properties: {
        pattern: { type: "string" },
        glob: { type: "string", description: "e.g. *.tsx" },
        maxHits: { type: "number" },
      },
      required: ["pattern"],
    },
  },
  {
    name: "read_repo_file",
    description: "Read a file under the repo (prefer map3d/src/...).",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string" },
        maxChars: { type: "number" },
      },
      required: ["path"],
    },
  },
  {
    name: "write_repo_file",
    description: "Write/overwrite an allowed path under map3d/src, scripts, public, or agent-engine.",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string" },
        contents: { type: "string" },
      },
      required: ["path", "contents"],
    },
  },
  {
    name: "run_typecheck",
    description: "Run TypeScript check for map3d (and optionally agent-engine).",
    inputSchema: {
      type: "object",
      properties: {
        target: { type: "string", enum: ["map3d", "agent-engine", "both"] },
      },
    },
  },
  {
    name: "verify_all",
    description:
      "Full green gate before finishing any work: world craft validation + map3d typecheck + agent-engine typecheck + production build.",
    inputSchema: {
      type: "object",
      properties: {
        includeBuild: { type: "boolean", description: "Also run `npm run build` in map3d (default true)" },
      },
    },
  },
  {
    name: "run_shell",
    description: "Run a whitelisted shell command in map3d (build/test/sync only).",
    inputSchema: {
      type: "object",
      properties: {
        command: {
          type: "string",
          description:
            "One of: typecheck, typecheck:agent, typecheck:all, build, lint, sync:vehicles, generate:audio, test:e2e, validate:world, catalog",
        },
      },
      required: ["command"],
    },
  },
  {
    name: "build_improve_prompt",
    description: "Assemble a full system+user prompt pack for any LLM to improve the game toward a goal.",
    inputSchema: {
      type: "object",
      properties: {
        goal: { type: "string" },
        recipeId: { type: "string" },
      },
      required: ["goal"],
    },
  },
  ...WORLD_TOOL_DEFINITIONS,
  ...GD_TOOL_DEFINITIONS,
  ...GAME_TOOL_DEFINITIONS,
  ...LANDMARK_TOOL_DEFINITIONS,
  ...BLENDER_TOOL_DEFINITIONS,
  ...SPLAT_TOOL_DEFINITIONS,
] as const;

export type ToolName = (typeof TOOL_DEFINITIONS)[number]["name"];

function runCmd(
  cwd: string,
  cmd: string,
  args: string[],
  timeoutMs = 120_000
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd, shell: true, env: process.env });
    let stdout = "";
    let stderr = "";
    const t = setTimeout(() => {
      child.kill("SIGTERM");
      resolve({ code: 124, stdout, stderr: stderr + "\n[timeout]" });
    }, timeoutMs);
    child.stdout?.on("data", (d) => (stdout += d.toString()));
    child.stderr?.on("data", (d) => (stderr += d.toString()));
    child.on("close", (code) => {
      clearTimeout(t);
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

async function searchCode(
  repoRoot: string,
  pattern: string,
  glob?: string,
  maxHits = 40
): Promise<ToolResult> {
  const mapSrc = path.join(repoRoot, "map3d", "src");
  const rg = await runCmd(repoRoot, "rg", [
    "-n",
    "--no-heading",
    ...(glob ? ["--glob", glob] : ["--glob", "*.{ts,tsx,js,md}"]),
    pattern,
    "map3d/src",
  ]);
  if (rg.code === 0 || rg.stdout.trim()) {
    const lines = rg.stdout.trim().split("\n").filter(Boolean).slice(0, maxHits);
    return { ok: true, data: { engine: "rg", hits: lines } };
  }
  const hits: string[] = [];
  const walk = (dir: string) => {
    if (hits.length >= maxHits) return;
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      const st = fs.statSync(full);
      if (st.isDirectory()) {
        if (name === "node_modules" || name === "dist") continue;
        walk(full);
      } else if (/\.(ts|tsx|js|md)$/.test(name)) {
        const text = fs.readFileSync(full, "utf8");
        const re = new RegExp(pattern, "i");
        const lines = text.split("\n");
        lines.forEach((line, i) => {
          if (hits.length >= maxHits) return;
          if (re.test(line)) {
            hits.push(
              `${path.relative(repoRoot, full).replace(/\\/g, "/")}:${i + 1}:${line.trim().slice(0, 200)}`
            );
          }
        });
      }
    }
  };
  walk(mapSrc);
  return { ok: true, data: { engine: "scan", hits } };
}

export async function callTool(
  name: string,
  args: Record<string, unknown> = {},
  opts?: { repoRoot?: string }
): Promise<ToolResult> {
  try {
    const repoRoot = opts?.repoRoot || findRepoRoot();

    if (name === "asset_pipeline") return callAssetPipeline(args, repoRoot);
    if (name.startsWith("world_")) {
      return callWorldTool(name, args, { repoRoot });
    }
    if (name.startsWith("gd_")) {
      return callGdTool(name, args, { repoRoot });
    }
    if (name.startsWith("blender_") || BLENDER_TOOL_NAMES.has(name as any)) {
      return callBlenderTool(name, args, { repoRoot });
    }
    if (name.startsWith("splat_") || SPLAT_TOOL_NAMES.has(name as any)) {
      return callSplatTool(name, args, { repoRoot });
    }
    if (GAME_TOOL_NAMES.has(name as any)) {
      return callGameTool(name, args, { repoRoot });
    }
    if (LANDMARK_TOOL_NAMES.has(name as any)) {
      return callLandmarkTool(name, args, { repoRoot });
    }

    switch (name) {
      case "list_game_modules": {
        const tag = args.tag as string | undefined;
        return { ok: true, data: tag ? modulesByTag(tag) : GAME_MODULES };
      }
      case "inspect_module": {
        const mod = getModule(String(args.moduleId));
        if (!mod) return { ok: false, error: `Unknown module: ${args.moduleId}` };
        const max = Number(args.maxCharsPerFile ?? 8000);
        const files: Record<string, string> = {};
        for (const p of mod.paths) {
          try {
            files[p] = readText(repoRoot, p, max);
          } catch (e: any) {
            files[p] = `[error: ${e.message}]`;
          }
        }
        return { ok: true, data: { module: mod, files } };
      }
      case "list_change_recipes": {
        const q = String(args.query || "");
        return { ok: true, data: q ? findRecipes(q) : CHANGE_RECIPES };
      }
      case "get_change_recipe": {
        const r = getRecipe(String(args.recipeId));
        if (!r) return { ok: false, error: `Unknown recipe: ${args.recipeId}` };
        return { ok: true, data: r };
      }
      case "diagnose_gaps": {
        const max = Number(args.maxChars ?? 40_000);
        const text = readText(repoRoot, "PROBLEMS_GAPS_ANALYSIS.md", max);
        return { ok: true, data: { path: "PROBLEMS_GAPS_ANALYSIS.md", text } };
      }
      case "search_game_code":
        return searchCode(
          repoRoot,
          String(args.pattern),
          args.glob as string | undefined,
          Number(args.maxHits ?? 40)
        );
      case "read_repo_file": {
        const p = String(args.path);
        return {
          ok: true,
          data: { path: p, contents: readText(repoRoot, p, Number(args.maxChars ?? 100_000)) },
        };
      }
      case "write_repo_file": {
        const p = String(args.path).replace(/\\/g, "/");
        const contents = String(args.contents);
        // Guard craft.json — same validation + backup path as world_* tools
        if (p === CRAFT_REL || p.endsWith("/world/craft.json")) {
          let parsed: unknown;
          try {
            parsed = JSON.parse(contents);
          } catch (e: any) {
            return { ok: false, error: `craft.json must be valid JSON: ${e?.message || e}` };
          }
          const v = validateCraftDoc(parsed);
          if (!v.ok || !v.doc) {
            return {
              ok: false,
              error: "craft.json validation failed — write refused",
              data: v,
            };
          }
          backupCraft(repoRoot);
          writeText(repoRoot, CRAFT_REL, JSON.stringify(v.doc, null, 2));
          return {
            ok: true,
            data: {
              path: CRAFT_REL,
              bytes: JSON.stringify(v.doc).length,
              validated: true,
              warnings: v.warnings,
            },
          };
        }
        writeText(repoRoot, p, contents);
        return { ok: true, data: { path: p, bytes: contents.length } };
      }
      case "run_typecheck": {
        const target = String(args.target || "map3d");
        const results: Record<string, unknown> = {};
        if (target === "map3d" || target === "both") {
          results.map3d = await runCmd(path.join(repoRoot, "map3d"), "npx", [
            "tsc",
            "-p",
            "tsconfig.app.json",
            "--noEmit",
          ]);
        }
        if (target === "agent-engine" || target === "both") {
          results.agentEngine = await runCmd(path.join(repoRoot, "agent-engine"), "npx", [
            "tsc",
            "-p",
            "tsconfig.json",
            "--noEmit",
          ]);
        }
        const ok = Object.values(results).every((r: any) => r.code === 0);
        return { ok, data: results, error: ok ? undefined : "typecheck failed" };
      }
      case "verify_all": {
        const includeBuild = args.includeBuild !== false;
        const map3d = path.join(repoRoot, "map3d");
        const agent = path.join(repoRoot, "agent-engine");
        const results: Record<string, unknown> = {};

        const v = validateCraftFile(repoRoot);
        results.validateWorld = { ok: v.ok, warnings: v.warnings?.length ?? 0 };

        const m = await runCmd(map3d, "npx", ["tsc", "-p", "tsconfig.app.json", "--noEmit"]);
        results.map3dTypecheck = { ok: m.code === 0, stderr: m.stderr.slice(0, 1500) };

        const a = await runCmd(agent, "npx", ["tsc", "-p", "tsconfig.json", "--noEmit"]);
        results.agentEngineTypecheck = { ok: a.code === 0, stderr: a.stderr.slice(0, 1500) };

        if (includeBuild) {
          const b = await runCmd(map3d, "npm", ["run", "build"], 300_000);
          results.map3dBuild = { ok: b.code === 0, stderr: b.stderr.slice(0, 1500) };
        }

        const ok =
          v.ok && m.code === 0 && a.code === 0 && (!includeBuild || (results.map3dBuild as any)?.ok === true);
        return { ok, data: results, error: ok ? undefined : "verify_all failed — see per-step results" };
      }
      case "run_shell": {
        const cmd = String(args.command);
        const map3d = path.join(repoRoot, "map3d");
        const table: Record<string, () => Promise<{ code: number; stdout: string; stderr: string }>> = {
          typecheck: () => runCmd(map3d, "npx", ["tsc", "-p", "tsconfig.app.json", "--noEmit"]),
          "typecheck:agent": () => runCmd(path.join(repoRoot, "agent-engine"), "npx", ["tsc", "-p", "tsconfig.json", "--noEmit"]),
          "typecheck:all": async () => {
            const a = await runCmd(map3d, "npx", ["tsc", "-p", "tsconfig.app.json", "--noEmit"]);
            if (a.code !== 0) return a;
            return runCmd(path.join(repoRoot, "agent-engine"), "npx", ["tsc", "-p", "tsconfig.json", "--noEmit"]);
          },
          build: () => runCmd(map3d, "npm", ["run", "build"], 300_000),
          lint: () => runCmd(map3d, "npm", ["run", "lint"]),
          "sync:vehicles": () => runCmd(map3d, "npm", ["run", "sync:vehicles"]),
          "generate:audio": () => runCmd(map3d, "node", ["scripts/generate_placeholder_audio.js"]),
          "test:e2e": () => runCmd(map3d, "npm", ["run", "test:e2e"], 300_000),
          "validate:world": async () => {
            const v = validateCraftFile(repoRoot);
            return {
              code: v.ok ? 0 : 1,
              stdout: JSON.stringify(v, null, 2),
              stderr: v.ok ? "" : "craft.json validation failed",
            };
          },
          catalog: async () => ({
            code: 0,
            stdout: JSON.stringify(GAME_MODULES, null, 2),
            stderr: "",
          }),
        };
        const fn = table[cmd];
        if (!fn) return { ok: false, error: `Command not whitelisted: ${cmd}` };
        const out = await fn();
        return {
          ok: out.code === 0,
          data: out,
          error: out.code === 0 ? undefined : out.stderr.slice(0, 2000),
        };
      }
      case "build_improve_prompt": {
        const goal = String(args.goal);
        const recipe = args.recipeId ? getRecipe(String(args.recipeId)) : findRecipes(goal)[0];
        const promptPath = resolveRepoPath(repoRoot, "agent-engine/prompts/system.md");
        const fallback = path.join(__dirname, "../../prompts/system.md");
        const systemPrompt = fs.readFileSync(
          fs.existsSync(promptPath) ? promptPath : fallback,
          "utf8"
        );
        const user = [
          `# Improvement goal\n${goal}`,
          recipe ? `\n# Suggested recipe\n\`\`\`json\n${JSON.stringify(recipe, null, 2)}\n\`\`\`` : "",
          `\n# Modules\n${GAME_MODULES.map((m) => `- **${m.id}**: ${m.title} → ${m.paths.join(", ")}`).join("\n")}`,
          `\n# Instructions\n1. Call list/get recipes and inspect_module before editing.\n2. Edit only allowed paths via write_repo_file.\n3. run_typecheck before finishing.\n4. Keep Padmanabhanagar / Bengaluru flavor; minimal diffs.`,
        ].join("\n");
        return { ok: true, data: { system: systemPrompt, user, recipe } };
      }
      default:
        return { ok: false, error: `Unknown tool: ${name}` };
    }
  } catch (e: any) {
    return { ok: false, error: e?.message || String(e) };
  }
}

export function openaiTools() {
  return TOOL_DEFINITIONS.map((t) => ({
    type: "function" as const,
    function: {
      name: t.name,
      description: t.description,
      parameters: t.inputSchema,
    },
  }));
}

export function anthropicTools() {
  return TOOL_DEFINITIONS.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.inputSchema,
  }));
}
