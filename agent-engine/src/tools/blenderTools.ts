/**
 * Blender game-asset tools — create/export GLBs via VIGA + Blender background.
 * Workdir: D:/gtapadmanabhnagar/VIGA  ·  Output → map3d/public/models/
 */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { findRepoRoot, resolveRepoPath } from "../lib/repo.js";

const DEFAULT_BLENDER_CANDIDATES = [
  process.env.BLENDER_PATH,
  process.env.VIGA_BLENDER,
  "C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe",
  "C:\\Program Files\\Blender Foundation\\Blender 4.5\\blender.exe",
  "C:\\Program Files\\Blender Foundation\\Blender 4.2\\blender.exe",
  "blender",
].filter(Boolean) as string[];

const GAME_MODEL_PREFIXES = ["map3d/public/models/", "VIGA/output/game_assets/"];

const PRESETS = [
  "street_stall_chai",
  "street_stall_panipuri",
  "street_stall_fruit",
  "street_stall_snack",
  "street_stall_juice",
  "crate",
  "tree_simple",
  "lamp_post",
  "billboard",
] as const;

const STALL_VARIANT_TO_PRESET: Record<string, string> = {
  chai: "street_stall_chai",
  panipuri: "street_stall_panipuri",
  fruit: "street_stall_fruit",
  snack: "street_stall_snack",
  juice: "street_stall_juice",
};

const STALL_FILE: Record<string, string> = {
  chai: "stall_chai.glb",
  panipuri: "stall_panipuri.glb",
  fruit: "stall_fruit.glb",
  snack: "stall_snack.glb",
  juice: "stall_juice.glb",
};

export const BLENDER_TOOL_DEFINITIONS = [
  {
    name: "blender_status",
    description:
      "Locate Blender + VIGA game_assets runner. Call before creating 3D props.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "blender_list_presets",
    description: "List procedural Blender presets (street stalls, tree, lamp, crate, billboard).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "blender_create_prop",
    description:
      "Create a 3D prop in Blender (background) and export GLB for the game. Uses VIGA/tools/blender/game_assets.",
    inputSchema: {
      type: "object",
      properties: {
        preset: { type: "string", enum: [...PRESETS] },
        name: { type: "string" },
        outputRel: {
          type: "string",
          description:
            "Repo-relative output e.g. map3d/public/models/street-stalls/stall_chai.glb or VIGA/output/game_assets/foo.glb",
        },
        params: { type: "object" },
        preview: { type: "boolean", description: "Also render a PNG preview" },
        saveBlend: { type: "boolean" },
        timeoutMs: { type: "number" },
      },
      required: ["preset"],
    },
  },
  {
    name: "blender_create_primitive",
    description: "Create a primitive mesh (cube/cylinder/sphere/cone/plane) and export GLB.",
    inputSchema: {
      type: "object",
      properties: {
        primitive: { type: "string", enum: ["cube", "box", "cylinder", "sphere", "cone", "plane"] },
        name: { type: "string" },
        outputRel: { type: "string" },
        color: { type: "string" },
        size: { type: "number" },
        preview: { type: "boolean" },
        timeoutMs: { type: "number" },
      },
      required: ["primitive"],
    },
  },
  {
    name: "blender_execute_code",
    description:
      "Run custom Blender Python (bpy) then export GLB. Prefer presets when possible.",
    inputSchema: {
      type: "object",
      properties: {
        code: { type: "string" },
        name: { type: "string" },
        outputRel: { type: "string" },
        preview: { type: "boolean" },
        timeoutMs: { type: "number" },
      },
      required: ["code", "outputRel"],
    },
  },
  {
    name: "blender_make_street_stall",
    description:
      "One-shot: build chai/panipuri/fruit/snack/juice stall GLB into map3d/public/models/street-stalls/ for the game.",
    inputSchema: {
      type: "object",
      properties: {
        variant: { type: "string", enum: ["chai", "panipuri", "fruit", "snack", "juice"] },
        preview: { type: "boolean" },
        timeoutMs: { type: "number" },
      },
      required: ["variant"],
    },
  },
] as const;

function vigaRoot(repoRoot: string) {
  return resolveRepoPath(repoRoot, "VIGA");
}

function runnerScript(repoRoot: string) {
  return resolveRepoPath(repoRoot, "VIGA/tools/blender/game_assets/run_job.py");
}

function workDir(repoRoot: string) {
  const d = resolveRepoPath(repoRoot, "VIGA/output/game_assets/_jobs");
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function findBlender(): { path: string | null; tried: string[] } {
  const tried: string[] = [];
  for (const c of DEFAULT_BLENDER_CANDIDATES) {
    tried.push(c);
    if (c === "blender") continue;
    if (fs.existsSync(c)) return { path: c, tried };
  }
  // PATH lookup is left to spawn — return "blender" as last resort
  return { path: process.env.BLENDER_PATH || "blender", tried };
}

function assertSafeOutput(repoRoot: string, rel: string): string {
  const clean = rel.replace(/\\/g, "/").replace(/^\/+/, "");
  if (clean.includes("..")) throw new Error(`outputRel escapes repo: ${rel}`);
  const ok = GAME_MODEL_PREFIXES.some((p) => clean.startsWith(p));
  if (!ok) {
    throw new Error(
      `outputRel must be under map3d/public/models/ or VIGA/output/game_assets/ (got ${clean})`
    );
  }
  if (!clean.toLowerCase().endsWith(".glb") && !clean.toLowerCase().endsWith(".gltf")) {
    throw new Error("outputRel must end with .glb or .gltf");
  }
  return resolveRepoPath(repoRoot, clean);
}

function runBlenderJob(
  repoRoot: string,
  job: Record<string, unknown>,
  timeoutMs = 180_000
): Promise<{ ok: boolean; data?: unknown; error?: string }> {
  return new Promise((resolve) => {
    const blender = findBlender();
    const script = runnerScript(repoRoot);
    if (!fs.existsSync(script)) {
      resolve({ ok: false, error: `Missing runner: ${script}` });
      return;
    }
    const jobs = workDir(repoRoot);
    const id = `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const jobPath = path.join(jobs, `${id}.json`);
    const resultPath = path.join(jobs, `${id}.result.json`);
    fs.writeFileSync(jobPath, JSON.stringify(job, null, 2), "utf8");

    const args = ["--background", "--python", script, "--", jobPath, resultPath];
    const child = spawn(blender.path || "blender", args, {
      cwd: vigaRoot(repoRoot),
      windowsHide: true,
      env: {
        ...process.env,
        AL_LIB_LOGLEVEL: "0",
        VIGA_ROOT: vigaRoot(repoRoot),
        GTA_PNAGAR_REPO: repoRoot,
      },
    });

    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill();
      resolve({ ok: false, error: `Blender timed out after ${timeoutMs}ms` });
    }, timeoutMs);

    child.stdout?.on("data", (d) => {
      stdout += d.toString();
    });
    child.stderr?.on("data", (d) => {
      stderr += d.toString();
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({
        ok: false,
        error: `Failed to spawn Blender (${blender.path}): ${err.message}. Set BLENDER_PATH env or install Blender.`,
      });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (fs.existsSync(resultPath)) {
        try {
          const result = JSON.parse(fs.readFileSync(resultPath, "utf8"));
          if (result.ok) {
            resolve({
              ok: true,
              data: {
                ...result,
                jobPath: path.relative(repoRoot, jobPath).replace(/\\/g, "/"),
                blenderPath: blender.path,
                exitCode: code,
              },
            });
            return;
          }
          resolve({
            ok: false,
            error: result.error || "Blender job failed",
            data: { result, stdout: stdout.slice(-2000), stderr: stderr.slice(-2000) },
          });
          return;
        } catch (e: any) {
          resolve({ ok: false, error: `Bad result JSON: ${e.message}`, data: { stdout, stderr } });
          return;
        }
      }
      resolve({
        ok: false,
        error: `Blender exited ${code} without result file`,
        data: { stdout: stdout.slice(-3000), stderr: stderr.slice(-3000), blenderPath: blender.path },
      });
    });
  });
}

function defaultOutputForPreset(preset: string, name: string): string {
  if (preset.startsWith("street_stall_")) {
    const variant = preset.replace("street_stall_", "");
    const file = STALL_FILE[variant] || `${name}.glb`;
    return `map3d/public/models/street-stalls/${file}`;
  }
  return `map3d/public/models/viga/${name}.glb`;
}

export async function callBlenderTool(
  name: string,
  args: Record<string, unknown> = {},
  opts?: { repoRoot?: string }
): Promise<{ ok: boolean; data?: unknown; error?: string }> {
  try {
    const repoRoot = opts?.repoRoot || findRepoRoot();
    const viga = vigaRoot(repoRoot);
    const script = runnerScript(repoRoot);

    switch (name) {
      case "blender_status": {
        const b = findBlender();
        return {
          ok: true,
          data: {
            blenderPath: b.path,
            blenderExists: b.path !== "blender" ? fs.existsSync(b.path!) : null,
            tried: b.tried,
            vigaRoot: viga,
            runner: path.relative(repoRoot, script).replace(/\\/g, "/"),
            runnerExists: fs.existsSync(script),
            workDir: path.relative(repoRoot, workDir(repoRoot)).replace(/\\/g, "/"),
            gameExportHints: {
              streetStalls: "map3d/public/models/street-stalls/",
              general: "map3d/public/models/viga/",
            },
            tip: "From PowerShell: cd D:\\gtapadmanabhnagar\\VIGA then use MCP tools blender_make_street_stall / blender_create_prop",
          },
        };
      }
      case "blender_list_presets":
        return {
          ok: true,
          data: {
            presets: PRESETS,
            stallVariants: Object.keys(STALL_VARIANT_TO_PRESET),
            note: "street_stall_* export into map3d/public/models/street-stalls/ by default",
          },
        };
      case "blender_create_prop": {
        const preset = String(args.preset);
        if (!PRESETS.includes(preset as any)) {
          return { ok: false, error: `Unknown preset: ${preset}` };
        }
        const propName = String(args.name || preset.replace(/_/g, "-"));
        const outRel = String(args.outputRel || defaultOutputForPreset(preset, propName));
        const outAbs = assertSafeOutput(repoRoot, outRel);
        fs.mkdirSync(path.dirname(outAbs), { recursive: true });
        const preview = args.preview === true;
        const saveBlend = args.saveBlend === true;
        const job: Record<string, unknown> = {
          action: "create_prop",
          preset,
          name: propName,
          params: args.params || {},
          clearScene: true,
          outputGlb: outAbs,
        };
        if (preview) {
          job.previewPng = outAbs.replace(/\.glb$/i, ".preview.png");
        }
        if (saveBlend) {
          job.outputBlend = outAbs.replace(/\.glb$/i, ".blend");
        }
        const result = await runBlenderJob(repoRoot, job, Number(args.timeoutMs) || 180_000);
        if (!result.ok) return result;
        return {
          ok: true,
          data: {
            ...(result.data as object),
            outputRel: outRel.replace(/\\/g, "/"),
            gameHint:
              outRel.includes("street-stalls")
                ? "Hard-refresh map3d — StreetStallsLayer will pick up the GLB"
                : "Reference via prop modelUrl or list_public_assets",
          },
        };
      }
      case "blender_create_primitive": {
        const primitive = String(args.primitive || "cube");
        const propName = String(args.name || `prim_${primitive}`);
        const outRel = String(args.outputRel || `map3d/public/models/viga/${propName}.glb`);
        const outAbs = assertSafeOutput(repoRoot, outRel);
        fs.mkdirSync(path.dirname(outAbs), { recursive: true });
        const job: Record<string, unknown> = {
          action: "create_primitive",
          primitive,
          name: propName,
          params: {
            color: args.color || "#94a3b8",
            size: args.size ?? 1,
          },
          clearScene: true,
          outputGlb: outAbs,
        };
        if (args.preview === true) {
          job.previewPng = outAbs.replace(/\.glb$/i, ".preview.png");
        }
        return runBlenderJob(repoRoot, job, Number(args.timeoutMs) || 180_000);
      }
      case "blender_execute_code": {
        const outRel = String(args.outputRel);
        const outAbs = assertSafeOutput(repoRoot, outRel);
        fs.mkdirSync(path.dirname(outAbs), { recursive: true });
        const job: Record<string, unknown> = {
          action: "execute_code",
          code: String(args.code),
          name: String(args.name || "CustomProp"),
          clearScene: true,
          outputGlb: outAbs,
        };
        if (args.preview === true) {
          job.previewPng = outAbs.replace(/\.glb$/i, ".preview.png");
        }
        return runBlenderJob(repoRoot, job, Number(args.timeoutMs) || 240_000);
      }
      case "blender_make_street_stall": {
        const variant = String(args.variant || "chai");
        const preset = STALL_VARIANT_TO_PRESET[variant];
        if (!preset) return { ok: false, error: `Unknown variant: ${variant}` };
        return callBlenderTool(
          "blender_create_prop",
          {
            preset,
            name: `stall_${variant}`,
            outputRel: `map3d/public/models/street-stalls/${STALL_FILE[variant]}`,
            preview: args.preview === true,
            timeoutMs: args.timeoutMs,
          },
          { repoRoot }
        );
      }
      default:
        return { ok: false, error: `Unknown blender tool: ${name}` };
    }
  } catch (e: any) {
    return { ok: false, error: e.message || String(e) };
  }
}
