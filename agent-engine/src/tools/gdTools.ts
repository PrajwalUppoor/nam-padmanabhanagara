/**
 * Agent / MCP tools for GDevelop hybrid scene catalog (interiors, cutscenes).
 */
import fs from "node:fs";
import path from "node:path";
import { findRepoRoot, resolveRepoPath } from "../lib/repo.js";

const SCENES_REL = "map3d/public/gdevelop/scenes.json";

export const GD_TOOL_DEFINITIONS = [
  {
    name: "gd_list_scenes",
    description:
      "List GDevelop hybrid scenes (interiors/cutscenes/minigames) from map3d/public/gdevelop/scenes.json.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "gd_get_scene",
    description: "Get one GDevelop scene entry by id.",
    inputSchema: {
      type: "object",
      properties: { sceneId: { type: "string" } },
      required: ["sceneId"],
    },
  },
  {
    name: "gd_upsert_scene",
    description:
      "Add or update a scene in scenes.json (validated). Prefer islands under /gdevelop/islands/… or GDJS exports.",
    inputSchema: {
      type: "object",
      properties: {
        scene: {
          type: "object",
          description: "{ id, title, kind, entryUrl, gdjsExportUrl?, description?, defaultAction? }",
        },
      },
      required: ["scene"],
    },
  },
  {
    name: "gd_link_interaction",
    description:
      "Attach a craft.json interaction that opens a GDevelop scene (payload.gdevelopScene).",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        lat: { type: "number" },
        lng: { type: "number" },
        sceneId: { type: "string" },
        prompt: { type: "string" },
        action: { type: "string", enum: ["enter_interior", "open_shop", "custom"] },
        radius: { type: "number" },
      },
      required: ["lat", "lng", "sceneId", "prompt"],
    },
  },
  {
    name: "gd_guidelines",
    description: "When to use GDevelop vs world craft vs map3d code.",
    inputSchema: { type: "object", properties: {} },
  },
] as const;

type SceneDoc = {
  version: number;
  updatedAt: string;
  notes?: string;
  scenes: any[];
};

function readScenes(repoRoot: string): SceneDoc {
  const full = resolveRepoPath(repoRoot, SCENES_REL);
  if (!fs.existsSync(full)) {
    return { version: 1, updatedAt: new Date().toISOString(), scenes: [] };
  }
  return JSON.parse(fs.readFileSync(full, "utf8"));
}

function writeScenes(repoRoot: string, doc: SceneDoc) {
  const full = resolveRepoPath(repoRoot, SCENES_REL);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  doc.updatedAt = new Date().toISOString();
  doc.version = 1;
  fs.writeFileSync(full, JSON.stringify(doc, null, 2), "utf8");
}

function validateScene(scene: any): string | null {
  if (!scene || typeof scene !== "object") return "scene object required";
  if (!scene.id || typeof scene.id !== "string") return "scene.id required";
  if (!/^[a-zA-Z0-9_-]+$/.test(scene.id)) return "scene.id alphanumeric only";
  if (!scene.title) return "scene.title required";
  if (!["interior", "cutscene", "minigame", "multiplayer"].includes(scene.kind)) {
    return "scene.kind must be interior|cutscene|minigame|multiplayer";
  }
  if (!scene.entryUrl || typeof scene.entryUrl !== "string" || !scene.entryUrl.startsWith("/")) {
    return "scene.entryUrl must be a site-root path like /gdevelop/islands/...";
  }
  return null;
}

const GUIDELINES = {
  title: "GDevelop hybrid guidelines",
  useGDevelopFor: [
    "Interiors / shops / temples (authored scenes)",
    "Cutscenes and dialogue beats",
    "Small multiplayer lobbies / races",
    "Rapid mission theater prototyping in the GDevelop editor",
  ],
  useWorldCraftFor: [
    "Street props, trees, roads, fog/rain on the open world",
    "Agent-driven exterior dressing via world_* tools",
  ],
  keepInMap3d: [
    "OSM city mesh, traffic bubbles, wanted chase, vehicle physics shell",
    "Mission objective kinds that depend on carStore",
  ],
  workflow: [
    "1. gd_guidelines / gd_list_scenes",
    "2. Author island HTML or GDJS export under map3d/public/gdevelop/",
    "3. gd_upsert_scene then gd_link_interaction (or world_add_interaction with payload)",
    "4. Play: walk to zone, press F — GDevelopHost iframe opens",
    "5. Replace island with real GDJS export via gdjsExportUrl when ready",
  ],
  protocol: "pnagar:ready / pnagar:init / pnagar:exit / pnagar:toast",
  extension: "GDevelop/Extensions/PNagarBridge",
};

export async function callGdTool(
  name: string,
  args: Record<string, unknown> = {},
  opts?: { repoRoot?: string }
): Promise<{ ok: boolean; data?: unknown; error?: string }> {
  try {
    const repoRoot = opts?.repoRoot || findRepoRoot();

    switch (name) {
      case "gd_guidelines":
        return { ok: true, data: GUIDELINES };
      case "gd_list_scenes":
        return { ok: true, data: readScenes(repoRoot) };
      case "gd_get_scene": {
        const doc = readScenes(repoRoot);
        const scene = doc.scenes.find((s) => s.id === args.sceneId);
        if (!scene) return { ok: false, error: `Unknown scene: ${args.sceneId}` };
        return { ok: true, data: scene };
      }
      case "gd_upsert_scene": {
        const scene = args.scene as any;
        const err = validateScene(scene);
        if (err) return { ok: false, error: err };
        const doc = readScenes(repoRoot);
        doc.scenes = doc.scenes.filter((s) => s.id !== scene.id);
        doc.scenes.push(scene);
        writeScenes(repoRoot, doc);
        return { ok: true, data: { scene, path: SCENES_REL } };
      }
      case "gd_link_interaction": {
        const sceneId = String(args.sceneId);
        const scenes = readScenes(repoRoot);
        if (!scenes.scenes.some((s) => s.id === sceneId)) {
          return { ok: false, error: `sceneId not in catalog: ${sceneId} — call gd_upsert_scene first` };
        }
        const { callWorldTool } = await import("./worldTools.js");
        const id = String(args.id || `ix_gd_${sceneId}`);
        const obj = {
          id,
          kind: "interaction",
          lat: args.lat,
          lng: args.lng,
          radius: args.radius ?? 4,
          prompt: args.prompt,
          action: args.action || "open_shop",
          payload: { engine: "gdevelop", gdevelopScene: sceneId },
        };
        return callWorldTool("world_upsert_object", { object: obj }, { repoRoot });
      }
      default:
        return { ok: false, error: `Unknown gd tool: ${name}` };
    }
  } catch (e: any) {
    return { ok: false, error: e?.message || String(e) };
  }
}
