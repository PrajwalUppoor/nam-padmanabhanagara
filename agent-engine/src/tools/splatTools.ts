/**
 * Street View → 3DGS splat tiles for photoreal landmark backdrops in map3d.
 * Pipeline: streetview-to-3dgs → final_output.ply → convert_ply_to_splat.py → public/splats + splats.json
 */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { findRepoRoot, resolveRepoPath, writeText } from "../lib/repo.js";

const SPLATS_JSON = "map3d/public/world/splats.json";
const SPLATS_PUBLIC = "map3d/public/splats";

export const SPLAT_TOOL_DEFINITIONS = [
  {
    name: "splat_guidelines",
    description:
      "How to use streetview-to-3dgs for AAA-look landmark tiles in Padmanabhanagar (hybrid: splat backdrop + OSM gameplay).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "splat_status",
    description: "Check streetview-to-3dgs install, registered splat tiles, and converter script.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "splat_list",
    description: "List registered Gaussian splat tiles from map3d/public/world/splats.json.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "splat_register",
    description:
      "Register a .splat file (under /splats/...) at lat/lng for GaussianSplatLayer. Converts path to site-root URL.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        lat: { type: "number" },
        lng: { type: "number" },
        src: {
          type: "string",
          description: "Site-root path e.g. /splats/banagiri.splat or filename already in public/splats/",
        },
        scale: { type: "number" },
        maxDistanceM: { type: "number" },
        minDistanceM: { type: "number" },
        y: { type: "number" },
        label: { type: "string" },
        enabled: { type: "boolean" },
      },
      required: ["lat", "lng", "src"],
    },
  },
  {
    name: "splat_convert_ply",
    description:
      "Convert streetview-to-3dgs final_output.ply → map3d/public/splats/<name>.splat (needs Python plyfile+numpy).",
    inputSchema: {
      type: "object",
      properties: {
        plyPath: {
          type: "string",
          description: "Repo-relative or absolute path to final_output.ply",
        },
        name: { type: "string", description: "Output basename without extension, e.g. banagiri" },
        timeoutMs: { type: "number" },
      },
      required: ["plyPath", "name"],
    },
  },
  {
    name: "splat_install_from_ply",
    description:
      "Convert PLY → .splat and register at lat/lng in one step (hero landmark workflow).",
    inputSchema: {
      type: "object",
      properties: {
        plyPath: { type: "string" },
        name: { type: "string" },
        lat: { type: "number" },
        lng: { type: "number" },
        scale: { type: "number" },
        maxDistanceM: { type: "number" },
        label: { type: "string" },
        timeoutMs: { type: "number" },
      },
      required: ["plyPath", "name", "lat", "lng"],
    },
  },
  {
    name: "splat_queue_list",
    description:
      "List Padmanabhanagar Street View → 3DGS hero queue (pnagar_queue.json) and which tiles are already registered.",
    inputSchema: {
      type: "object",
      properties: {
        priorityMax: { type: "number", description: "Only priority <= N (1 = hero)" },
      },
    },
  },
  {
    name: "splat_queue_next",
    description:
      "Return the next unfinished Padmanabhanagar landmark for remote 3DGS (Hugging Face Space). Use when local GPU VRAM is insufficient (e.g. GTX 1650 4GB).",
    inputSchema: {
      type: "object",
      properties: {
        priorityMax: { type: "number" },
        markInProgress: {
          type: "boolean",
          description: "Write progress file so the next call skips this id",
        },
      },
    },
  },
  {
    name: "splat_remote_handoff",
    description:
      "Build a no-local-GPU handoff pack for one landmark: HF Space URL, Maps lat/lng paste, and install steps after you download final_output.ply. Grok/MCP orchestrates; remote GPU does 3DGS.",
    inputSchema: {
      type: "object",
      properties: {
        id: {
          type: "string",
          description: "Queue id e.g. banagiri_park — omit to use splat_queue_next",
        },
        priorityMax: { type: "number" },
      },
    },
  },
  {
    name: "splat_mark_done",
    description: "Mark a queue landmark as done (after remote PLY installed) in pnagar_progress.json.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        plyPath: { type: "string" },
        notes: { type: "string" },
      },
      required: ["id"],
    },
  },
] as const;

const HF_SPACE = "https://huggingface.co/spaces/potato-bug/street-view-to-3dgs";
const QUEUE_REL = "streetview-to-3dgs/pnagar_queue.json";
/** Progress lives under map3d/public so agent writeText safety allows it */
const PROGRESS_REL = "map3d/public/world/pnagar_splat_progress.json";
const INBOX_REL = "map3d/public/splats/inbox";

const GUIDELINES = {
  title: "Street View 3DGS → Padmanabhanagar (hybrid AAA look)",
  honesty:
    "3D Gaussian Splats look photoreal from Street View, but they are NOT a full GTA collision world. Use them as landmark hero tiles; keep OSM + Rapier + kits for driving/walking. Grok + MCP cannot run Sharp/DA3 — they only orchestrate queue/install. Local GTX 1650 4GB is too small; use Hugging Face Space (remote GPU) or a cloud GPU.",
  noLocalGpu: {
    roleSplit: {
      grokAndMcp: "Pick next landmark, paste coords, convert PLY→.splat, register in game, track queue",
      remoteGpu: "Hugging Face Space runs streetview-to-3dgs (Sharp + DA3)",
      localMachine: "CPU only for plyfile convert after you download final_output.ply",
    },
    steps: [
      "1. splat_remote_handoff (or splat_queue_next) — get Maps lat,lng + HF Space link",
      "2. Open HF Space → paste lat,lng or Maps URL → Generate 3DGS → Download .ply",
      "3. Save PLY under streetview-to-3dgs/splats_inbox/<id>_final_output.ply",
      "4. splat_install_from_ply { plyPath, name:id, lat, lng }",
      "5. splat_mark_done { id } → hard-refresh map3d",
    ],
    hfSpace: HF_SPACE,
  },
  do: [
    "Generate 1–5 hero tiles (Banagiri Park gate, Big Bazaar corner, Promont vista, Deve Gowda Petrol)",
    "Prefer splat_remote_handoff when VRAM < 8GB",
    "Convert PLY → .splat and register with splat_install_from_ply",
    "Cull with maxDistanceM ~120–160 so VRAM stays sane",
    "Keep procedural/OSM buildings for collision under/near the splat",
  ],
  dont: [
    "Expect Grok/xAI API to invent a real 3DGS PLY (it cannot)",
    "Run local streetview-to-3dgs on 4GB GPUs",
    "Replace the entire neighbourhood with one giant splat",
    "Expect players/cars to collide with splat geometry",
    "Load dozens of high-res tiles at once in the browser",
  ],
  pipeline: [
    "A (remote, recommended): splat_remote_handoff → HF Space → download PLY → splat_install_from_ply",
    "B (local GPU 8GB+): cd streetview-to-3dgs && python app.py → splat_install_from_ply",
  ],
  sources: {
    repo: "streetview-to-3dgs/",
    upstream: "https://github.com/YellowO2/streetview-to-3dgs",
    demo: HF_SPACE,
    queue: QUEUE_REL,
    runtime: "map3d/src/world/GaussianSplatLayer.tsx",
    catalog: SPLATS_JSON,
  },
  aaaStack: [
    "Splats = Uncharted-style photo backdrop at iconic spots",
    "Cinematic ACES + dusk sun (visual_set_preset)",
    "Landmark kits + Blender stalls + Unity grass textures",
    "OSM LOD for the driveable city everywhere else",
  ],
};

function readDoc(repoRoot: string) {
  const full = resolveRepoPath(repoRoot, SPLATS_JSON);
  if (!fs.existsSync(full)) {
    return {
      version: 1,
      enabled: true,
      defaults: {
        maxDistanceM: 140,
        minDistanceM: 8,
        alphaTest: 0.08,
        rotationEuler: [Math.PI, 0, 0],
        scale: 1,
      },
      tiles: [] as any[],
    };
  }
  return JSON.parse(fs.readFileSync(full, "utf8"));
}

function writeDoc(repoRoot: string, doc: unknown) {
  writeText(repoRoot, SPLATS_JSON, JSON.stringify(doc, null, 2) + "\n");
}

function normalizeSrc(src: string): string {
  let s = src.trim().replace(/\\/g, "/");
  if (s.startsWith("map3d/public/")) s = s.slice("map3d/public".length);
  if (!s.startsWith("/")) s = `/splats/${s.replace(/^splats\//, "")}`;
  if (!s.toLowerCase().endsWith(".splat")) {
    throw new Error("src must be a .splat file (convert PLY first)");
  }
  return s;
}

function resolvePly(repoRoot: string, plyPath: string): string {
  if (path.isAbsolute(plyPath) && fs.existsSync(plyPath)) return plyPath;
  const rel = plyPath.replace(/\\/g, "/").replace(/^\/+/, "");
  const full = resolveRepoPath(repoRoot, rel);
  if (fs.existsSync(full)) return full;
  throw new Error(`PLY not found: ${plyPath}`);
}

function runPythonConvert(
  repoRoot: string,
  plyAbs: string,
  outAbs: string,
  timeoutMs: number
): Promise<{ ok: boolean; stdout: string; stderr: string; code: number }> {
  return new Promise((resolve) => {
    const script = resolveRepoPath(repoRoot, "map3d/scripts/convert_ply_to_splat.py");
    const py = process.env.PYTHON || process.env.PYTHON_PATH || "python";
    const child = spawn(py, [script, plyAbs, "-o", outAbs], {
      cwd: repoRoot,
      windowsHide: true,
      env: process.env,
    });
    let stdout = "";
    let stderr = "";
    const t = setTimeout(() => {
      child.kill();
      resolve({ ok: false, stdout, stderr: stderr + "\n[timeout]", code: 124 });
    }, timeoutMs);
    child.stdout?.on("data", (d) => (stdout += d.toString()));
    child.stderr?.on("data", (d) => (stderr += d.toString()));
    child.on("error", (e) => {
      clearTimeout(t);
      resolve({ ok: false, stdout, stderr: e.message, code: 1 });
    });
    child.on("close", (code) => {
      clearTimeout(t);
      resolve({ ok: code === 0 && fs.existsSync(outAbs), stdout, stderr, code: code ?? 1 });
    });
  });
}

function readQueue(repoRoot: string) {
  const full = resolveRepoPath(repoRoot, QUEUE_REL);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing ${QUEUE_REL}`);
  }
  return JSON.parse(fs.readFileSync(full, "utf8")) as {
    points: { id: string; name: string; lat: number; lng: number; priority?: number }[];
  };
}

function readProgress(repoRoot: string) {
  const full = resolveRepoPath(repoRoot, PROGRESS_REL);
  if (!fs.existsSync(full)) {
    return { version: 1, items: {} as Record<string, { status: string; updatedAt: string; plyPath?: string; notes?: string }> };
  }
  return JSON.parse(fs.readFileSync(full, "utf8"));
}

function writeProgress(repoRoot: string, progress: unknown) {
  writeText(repoRoot, PROGRESS_REL, JSON.stringify(progress, null, 2) + "\n");
}

function mapsPaste(lat: number, lng: number) {
  return `${lat}, ${lng}`;
}

function mapsUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/@${lat},${lng},18z`;
}

function handoffPack(point: { id: string; name: string; lat: number; lng: number; priority?: number }) {
  const inbox = `${INBOX_REL}/${point.id}_final_output.ply`;
  return {
    id: point.id,
    name: point.name,
    lat: point.lat,
    lng: point.lng,
    priority: point.priority ?? 9,
    pasteIntoHfSpace: mapsPaste(point.lat, point.lng),
    googleMapsUrl: mapsUrl(point.lat, point.lng),
    hfSpaceUrl: HF_SPACE,
    savePlyAs: inbox,
    afterDownload: {
      tool: "splat_install_from_ply",
      args: {
        plyPath: inbox,
        name: point.id,
        lat: point.lat,
        lng: point.lng,
        label: point.name,
      },
      then: { tool: "splat_mark_done", args: { id: point.id, plyPath: inbox } },
    },
    agentInstructions: [
      `Open ${HF_SPACE}`,
      `Paste: ${mapsPaste(point.lat, point.lng)} (or open ${mapsUrl(point.lat, point.lng)})`,
      "Generate 3DGS → download final_output.ply",
      `Save as ${inbox}`,
      "Call splat_install_from_ply then splat_mark_done",
      "Hard-refresh map3d and walk to the landmark",
    ],
    note: "Grok/MCP only orchestrates. Remote HF ZeroGPU runs the neural net. Local 4GB GPU is skipped.",
  };
}

export async function callSplatTool(
  name: string,
  args: Record<string, unknown> = {},
  opts?: { repoRoot?: string }
): Promise<{ ok: boolean; data?: unknown; error?: string }> {
  try {
    const repoRoot = opts?.repoRoot || findRepoRoot();

    switch (name) {
      case "splat_guidelines":
        return { ok: true, data: GUIDELINES };
      case "splat_status": {
        const sv = resolveRepoPath(repoRoot, "streetview-to-3dgs");
        const app = path.join(sv, "app.py");
        const converter = resolveRepoPath(repoRoot, "map3d/scripts/convert_ply_to_splat.py");
        const doc = readDoc(repoRoot);
        const publicDir = resolveRepoPath(repoRoot, SPLATS_PUBLIC);
        const files = fs.existsSync(publicDir)
          ? fs.readdirSync(publicDir).filter((f) => f.endsWith(".splat") || f.endsWith(".ply"))
          : [];
        return {
          ok: true,
          data: {
            streetviewTo3dgs: {
              path: "streetview-to-3dgs/",
              appExists: fs.existsSync(app),
              readme: "streetview-to-3dgs/README.md",
              gameDoc: "streetview-to-3dgs/GAME_INTEGRATION.md",
            },
            converterExists: fs.existsSync(converter),
            catalog: SPLATS_JSON,
            tilesRegistered: (doc.tiles || []).length,
            publicSplatFiles: files,
            runtimeLayer: "map3d/src/world/GaussianSplatLayer.tsx",
            next: [
              "Low VRAM (e.g. GTX 1650): splat_remote_handoff → Hugging Face Space → download PLY → splat_install_from_ply",
              "8GB+ GPU: streetview-to-3dgs python app.py locally",
              "Track queue: splat_queue_list / splat_queue_next",
            ],
            hfSpace: HF_SPACE,
            localGpuNote: "GTX 1650 4GB cannot run Sharp/DA3 reliably — use remote handoff",
          },
        };
      }
      case "splat_list": {
        const doc = readDoc(repoRoot);
        return { ok: true, data: { enabled: doc.enabled !== false, count: (doc.tiles || []).length, tiles: doc.tiles || [] } };
      }
      case "splat_register": {
        const src = normalizeSrc(String(args.src));
        const publicFile = resolveRepoPath(repoRoot, `map3d/public${src}`);
        if (!fs.existsSync(publicFile)) {
          return {
            ok: false,
            error: `Missing file map3d/public${src} — convert PLY first (splat_convert_ply)`,
          };
        }
        const doc = readDoc(repoRoot);
        const id = String(args.id || `splat_${Date.now().toString(36)}`);
        const tile = {
          id,
          lat: Number(args.lat),
          lng: Number(args.lng),
          src,
          scale: args.scale !== undefined ? Number(args.scale) : undefined,
          maxDistanceM: args.maxDistanceM !== undefined ? Number(args.maxDistanceM) : undefined,
          minDistanceM: args.minDistanceM !== undefined ? Number(args.minDistanceM) : undefined,
          y: args.y !== undefined ? Number(args.y) : undefined,
          label: args.label ? String(args.label) : undefined,
          enabled: args.enabled !== false,
        };
        doc.tiles = (doc.tiles || []).filter((t: any) => t.id !== id);
        doc.tiles.push(tile);
        doc.enabled = true;
        writeDoc(repoRoot, doc);
        return { ok: true, data: { tile, catalog: SPLATS_JSON, hint: "Hard-refresh map3d and walk to the lat/lng" } };
      }
      case "splat_convert_ply": {
        const plyAbs = resolvePly(repoRoot, String(args.plyPath));
        const base = String(args.name).replace(/[^\w\-]+/g, "_");
        const outRel = `${SPLATS_PUBLIC}/${base}.splat`;
        const outAbs = resolveRepoPath(repoRoot, outRel);
        fs.mkdirSync(path.dirname(outAbs), { recursive: true });
        const conv = await runPythonConvert(repoRoot, plyAbs, outAbs, Number(args.timeoutMs) || 120_000);
        if (!conv.ok) {
          return {
            ok: false,
            error: `Convert failed (is plyfile+numpy installed?). ${conv.stderr || conv.stdout}`,
            data: conv,
          };
        }
        return {
          ok: true,
          data: {
            outputRel: outRel,
            src: `/splats/${base}.splat`,
            bytes: fs.statSync(outAbs).size,
            stdout: conv.stdout.trim(),
          },
        };
      }
      case "splat_install_from_ply": {
        const conv = await callSplatTool(
          "splat_convert_ply",
          { plyPath: args.plyPath, name: args.name, timeoutMs: args.timeoutMs },
          { repoRoot }
        );
        if (!conv.ok) return conv;
        const src = (conv.data as any).src as string;
        const reg = await callSplatTool(
          "splat_register",
          {
            id: `splat_${String(args.name)}`,
            lat: args.lat,
            lng: args.lng,
            src,
            scale: args.scale,
            maxDistanceM: args.maxDistanceM ?? 140,
            label: args.label || String(args.name),
          },
          { repoRoot }
        );
        return reg;
      }
      case "splat_queue_list": {
        const queue = readQueue(repoRoot);
        const progress = readProgress(repoRoot);
        const doc = readDoc(repoRoot);
        const registeredIds = new Set((doc.tiles || []).map((t: any) => String(t.id).replace(/^splat_/, "")));
        const prioMax = args.priorityMax !== undefined ? Number(args.priorityMax) : Infinity;
        const points = queue.points
          .filter((p) => (p.priority ?? 9) <= prioMax)
          .sort((a, b) => (a.priority ?? 9) - (b.priority ?? 9) || a.id.localeCompare(b.id))
          .map((p) => {
            const st = progress.items?.[p.id]?.status || (registeredIds.has(p.id) ? "registered" : "pending");
            return { ...p, status: st, registered: registeredIds.has(p.id) || registeredIds.has(`splat_${p.id}`) };
          });
        return {
          ok: true,
          data: {
            total: points.length,
            pending: points.filter((p) => p.status === "pending").length,
            inProgress: points.filter((p) => p.status === "in_progress").length,
            done: points.filter((p) => p.status === "done" || p.status === "registered").length,
            points,
            hfSpace: HF_SPACE,
          },
        };
      }
      case "splat_queue_next": {
        const list = await callSplatTool("splat_queue_list", { priorityMax: args.priorityMax ?? 2 }, { repoRoot });
        if (!list.ok) return list;
        const points = (list.data as any).points as any[];
        const next = points.find((p) => p.status === "pending") || points.find((p) => p.status === "in_progress");
        if (!next) {
          return { ok: true, data: { done: true, message: "Queue empty for this priority — all landmarks processed or registered" } };
        }
        if (args.markInProgress !== false) {
          const progress = readProgress(repoRoot);
          progress.items = progress.items || {};
          progress.items[next.id] = {
            status: "in_progress",
            updatedAt: new Date().toISOString(),
          };
          writeProgress(repoRoot, progress);
        }
        return { ok: true, data: { next, handoff: handoffPack(next) } };
      }
      case "splat_remote_handoff": {
        let point: { id: string; name: string; lat: number; lng: number; priority?: number } | undefined;
        if (args.id) {
          const queue = readQueue(repoRoot);
          point = queue.points.find((p) => p.id === String(args.id));
          if (!point) return { ok: false, error: `Unknown queue id: ${args.id}` };
        } else {
          const n = await callSplatTool(
            "splat_queue_next",
            { priorityMax: args.priorityMax ?? 2, markInProgress: true },
            { repoRoot }
          );
          if (!n.ok) return n;
          if ((n.data as any).done) return n;
          return { ok: true, data: (n.data as any).handoff };
        }
        const progress = readProgress(repoRoot);
        progress.items = progress.items || {};
        progress.items[point.id] = { status: "in_progress", updatedAt: new Date().toISOString() };
        writeProgress(repoRoot, progress);
        fs.mkdirSync(resolveRepoPath(repoRoot, INBOX_REL), { recursive: true });
        return { ok: true, data: handoffPack(point) };
      }
      case "splat_mark_done": {
        const id = String(args.id);
        const progress = readProgress(repoRoot);
        progress.items = progress.items || {};
        progress.items[id] = {
          status: "done",
          updatedAt: new Date().toISOString(),
          plyPath: args.plyPath ? String(args.plyPath) : progress.items[id]?.plyPath,
          notes: args.notes ? String(args.notes) : undefined,
        };
        writeProgress(repoRoot, progress);
        return { ok: true, data: { id, progress: progress.items[id] } };
      }
      default:
        return { ok: false, error: `Unknown splat tool: ${name}` };
    }
  } catch (e: any) {
    return { ok: false, error: e.message || String(e) };
  }
}
