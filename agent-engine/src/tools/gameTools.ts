/**
 * Gameplay / 3D / asset MCP tools — landmarks, vehicles, missions, admin, assets, geo, skills.
 */
import fs from "node:fs";
import path from "node:path";
import { findRepoRoot, readText, resolveRepoPath } from "../lib/repo.js";
import { GEO_BOUNDS, GEO_PAD, LIMITS } from "../world/limits.js";
import { CHANGE_RECIPES } from "../catalog/change-recipes.js";
import { GAME_MODULES } from "../catalog/game-modules.js";

const SKILLS_DIR = ".cursor/skills";

export const GAME_TOOL_DEFINITIONS = [
  {
    name: "list_cursor_skills",
    description: "List project Cursor Agent skills under .cursor/skills (3D, gameplay, GDevelop, world craft).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_cursor_skill",
    description: "Read a project skill SKILL.md by folder name (e.g. r3f-three-padmanabhanagar).",
    inputSchema: {
      type: "object",
      properties: { skillId: { type: "string" } },
      required: ["skillId"],
    },
  },
  {
    name: "list_landmarks",
    description: "List Padmanabhanagar landmarks (lat/lng) for missions and world craft placement.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "list_vehicle_specs",
    description: "List VEHICLE_SPECS + spawn vehicle defs from map3d/src/game/vehicles.ts.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "list_missions",
    description: "Return STARTER_MISSIONS definitions (ids, titles, objectives kinds).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "draft_mission",
    description:
      "Validate and return a mission JSON draft (does not write). Use write_repo_file on missions.ts after review.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        title: { type: "string" },
        type: { type: "string", enum: ["story", "side"] },
        rewardCash: { type: "number" },
        objectives: { type: "array" },
      },
      required: ["id", "title", "objectives"],
    },
  },
  {
    name: "list_admin_knobs",
    description: "Document adminStore knobs (physics, weather, density, economy) and where they apply.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "list_public_assets",
    description: "Scan map3d/public for GLB / audio / texture assets agents can reference.",
    inputSchema: {
      type: "object",
      properties: {
        kind: { type: "string", enum: ["glb", "audio", "all"] },
        max: { type: "number" },
      },
    },
  },
  {
    name: "geo_project",
    description: "Project WGS84 lat/lng → local map XY (same math as map3d geo.ts). Useful before placing craft objects.",
    inputSchema: {
      type: "object",
      properties: { lat: { type: "number" }, lng: { type: "number" } },
      required: ["lat", "lng"],
    },
  },
  {
    name: "geo_unproject",
    description: "Inverse of geo_project: local map X + mapY → lat/lng.",
    inputSchema: {
      type: "object",
      properties: { x: { type: "number" }, mapY: { type: "number" } },
      required: ["x", "mapY"],
    },
  },
  {
    name: "geo_bounds",
    description: "Return Padmanabhanagar GEO_BOUNDS, REF, GROUND_Y, and craft limits.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_live_bridges",
    description: "Cheatsheet of browser console bridges (__GTA_WORLD__, __GTA_GD__, debug) while the game runs.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_stack_cheatsheet",
    description: "3D stack quick reference: R3F, Rapier, Zustand, Vite, GDevelop hybrid, agent tools.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "suggest_workflow",
    description: "Given a natural-language goal, suggest skills, recipes, modules, and first MCP tools to call.",
    inputSchema: {
      type: "object",
      properties: { goal: { type: "string" } },
      required: ["goal"],
    },
  },
] as const;

const GEO_SCALE = 111195; // keep equal to map3d/src/game/geo.ts
const REF_LAT = (GEO_BOUNDS.south + GEO_BOUNDS.north) / 2;
const REF_LNG = (GEO_BOUNDS.west + GEO_BOUNDS.east) / 2;
const GROUND_Y = 0.42;

function extractExportArray(src: string, exportName: string): unknown[] | null {
  const re = new RegExp(`export const ${exportName}[^=]*=\\s*(\\[[\\s\\S]*?\\n\\]);`);
  const m = src.match(re);
  if (!m) return null;
  try {
    // eslint-disable-next-line no-new-func
    return Function(`"use strict"; return (${m[1]});`)() as unknown[];
  } catch {
    return null;
  }
}

function extractExportObject(src: string, exportName: string): Record<string, unknown> | null {
  const re = new RegExp(`export const ${exportName}[^=]*=\\s*(\\{[\\s\\S]*?\\n\\});`);
  const m = src.match(re);
  if (!m) return null;
  try {
    return Function(`"use strict"; return (${m[1]});`)() as Record<string, unknown>;
  } catch {
    return null;
  }
}

function listSkills(repoRoot: string) {
  const dir = resolveRepoPath(repoRoot, SKILLS_DIR);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => {
      const skillPath = path.join(dir, d.name, "SKILL.md");
      let description = "";
      let name = d.name;
      if (fs.existsSync(skillPath)) {
        const raw = fs.readFileSync(skillPath, "utf8");
        const desc = raw.match(/^description:\s*>-\s*\n([\s\S]*?)(?=\n---|\n[a-z])/m) || raw.match(/^description:\s*(.+)$/m);
        if (desc) description = desc[1].replace(/\n\s+/g, " ").trim();
        const nm = raw.match(/^name:\s*(.+)$/m);
        if (nm) name = nm[1].trim();
      }
      return { id: d.name, name, description, path: `${SKILLS_DIR}/${d.name}/SKILL.md` };
    });
}

function walkAssets(dir: string, relBase: string, kind: string, max: number, out: string[]) {
  if (out.length >= max || !fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    if (out.length >= max) return;
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    const rel = `${relBase}/${name}`.replace(/\\/g, "/");
    if (st.isDirectory()) {
      if (name === "node_modules" || name.startsWith(".")) continue;
      walkAssets(full, rel, kind, max, out);
    } else {
      const lower = name.toLowerCase();
      const isGlb = lower.endsWith(".glb") || lower.endsWith(".gltf");
      const isAudio = /\.(mp3|wav|ogg|m4a)$/i.test(lower);
      if (kind === "glb" && isGlb) out.push("/" + rel.replace(/^map3d\/public\//, ""));
      else if (kind === "audio" && isAudio) out.push("/" + rel.replace(/^map3d\/public\//, ""));
      else if (kind === "all" && (isGlb || isAudio || /\.(png|jpg|jpeg|webp|svg)$/i.test(lower))) {
        out.push("/" + rel.replace(/^map3d\/public\//, ""));
      }
    }
  }
}

export async function callGameTool(
  name: string,
  args: Record<string, unknown> = {},
  opts?: { repoRoot?: string }
): Promise<{ ok: boolean; data?: unknown; error?: string }> {
  try {
    const repoRoot = opts?.repoRoot || findRepoRoot();

    switch (name) {
      case "list_cursor_skills":
        return { ok: true, data: { skills: listSkills(repoRoot) } };
      case "get_cursor_skill": {
        const id = String(args.skillId).replace(/[^a-zA-Z0-9_-]/g, "");
        const rel = `${SKILLS_DIR}/${id}/SKILL.md`;
        return { ok: true, data: { path: rel, contents: readText(repoRoot, rel, 40_000) } };
      }
      case "list_landmarks": {
        const src = readText(repoRoot, "map3d/src/game/vehicles.ts", 200_000);
        const landmarks = extractExportArray(src, "PADMANABHANAGAR_LANDMARKS");
        return {
          ok: true,
          data: landmarks || { rawHint: "Parse failed — read map3d/src/game/vehicles.ts PADMANABHANAGAR_LANDMARKS" },
        };
      }
      case "list_vehicle_specs": {
        const src = readText(repoRoot, "map3d/src/game/vehicles.ts", 200_000);
        return {
          ok: true,
          data: {
            GROUND_Y,
            specs: extractExportObject(src, "VEHICLE_SPECS"),
            spawn: extractExportArray(src, "SPAWN_VEHICLES"),
            availableGlbs: extractExportArray(src, "AVAILABLE_GLBS"),
          },
        };
      }
      case "list_missions": {
        const src = readText(repoRoot, "map3d/src/game/missions.ts", 120_000);
        const missions = extractExportArray(src, "STARTER_MISSIONS");
        return {
          ok: true,
          data: missions
            ? {
                missions: (missions as any[]).map((m) => ({
                  id: m.id,
                  title: m.title,
                  type: m.type,
                  rewardCash: m.rewardCash,
                  objectives: (m.objectives || []).map((o: any) => ({
                    id: o.id,
                    text: o.text,
                    kind: o.kind,
                    vehicleType: o.vehicleType,
                    hasLatLng: o.targetLat != null,
                  })),
                })),
              }
            : { excerpt: src.slice(0, 8000) },
        };
      }
      case "draft_mission": {
        const id = String(args.id);
        const title = String(args.title);
        const objectives = args.objectives as any[];
        const errors: string[] = [];
        if (!/^[a-z0-9_]+$/.test(id)) errors.push("id must be snake_case alphanumeric");
        if (!Array.isArray(objectives) || objectives.length < 1) errors.push("objectives required");
        for (const o of objectives || []) {
          if (!o?.kind) errors.push("each objective needs kind");
          if (o?.kind === "enter_vehicle" && (o.targetLat != null || o.targetLng != null)) {
            errors.push("enter_vehicle must NOT include targetLat/Lng (proximity auto-complete ban)");
          }
          if (o?.kind === "reach" && (o.targetLat == null || o.targetLng == null)) {
            errors.push("reach objectives need targetLat/Lng — use list_landmarks");
          }
        }
        const draft = {
          id,
          title,
          type: args.type || "side",
          rewardCash: Number(args.rewardCash ?? 5000),
          timeLimit: 300,
          currentObjectiveIndex: 0,
          objectives: (objectives || []).map((o: any, i: number) => ({
            id: o.id || `obj_${i + 1}`,
            text: o.text || o.kind,
            kind: o.kind,
            completed: false,
            ...(o.kind === "reach"
              ? { targetLat: o.targetLat, targetLng: o.targetLng }
              : {}),
            ...(o.kind === "enter_vehicle" ? { vehicleType: o.vehicleType || "auto" } : {}),
            ...(o.kind === "wanted_min" ? { wantedMin: o.wantedMin ?? 1 } : {}),
          })),
        };
        if (errors.length) return { ok: false, error: errors.join("; "), data: { draft } };
        return {
          ok: true,
          data: {
            draft,
            next: "Append to STARTER_MISSIONS in map3d/src/game/missions.ts via write_repo_file, then run_typecheck",
          },
        };
      }
      case "list_admin_knobs":
        return {
          ok: true,
          data: {
            file: "map3d/src/state/adminStore.ts",
            physics: ["gravity", "playerWalkSpeed", "playerSprintSpeed", "carTopSpeed", "carAcceleration", "carDriftFactor", "wantedDecayRate", "dayNightSpeed"],
            environment: ["timeOfDay", "fogDensity", "rainEnabled", "streetLightsOn"],
            economy: ["hospitalFee", "repairCost", "missionRewardMultiplier"],
            ai: ["pedestrianDensity", "trafficDensity", "policeAggressiveLevel"],
            note: "Prefer world_set_env for craft fog/rain; admin knobs for runtime gameplay tuning.",
          },
        };
      case "list_public_assets": {
        const kind = String(args.kind || "all");
        const max = Number(args.max ?? 200);
        const out: string[] = [];
        walkAssets(resolveRepoPath(repoRoot, "map3d/public"), "map3d/public", kind, max, out);
        return { ok: true, data: { count: out.length, assets: out } };
      }
      case "geo_project": {
        const lat = Number(args.lat);
        const lng = Number(args.lng);
        const x = (lng - REF_LNG) * GEO_SCALE * Math.cos((REF_LAT * Math.PI) / 180);
        const y = (lat - REF_LAT) * GEO_SCALE;
        const inBounds =
          lat >= GEO_BOUNDS.south - GEO_PAD &&
          lat <= GEO_BOUNDS.north + GEO_PAD &&
          lng >= GEO_BOUNDS.west - GEO_PAD &&
          lng <= GEO_BOUNDS.east + GEO_PAD;
        return {
          ok: true,
          data: { lat, lng, x, mapY: y, threeZ: -y, groundY: GROUND_Y, inBounds },
        };
      }
      case "geo_unproject": {
        const x = Number(args.x);
        const mapY = Number(args.mapY);
        const lat = mapY / GEO_SCALE + REF_LAT;
        const lng = x / (GEO_SCALE * Math.cos((REF_LAT * Math.PI) / 180)) + REF_LNG;
        return { ok: true, data: { x, mapY, lat, lng, groundY: GROUND_Y } };
      }
      case "geo_bounds":
        return {
          ok: true,
          data: { GEO_BOUNDS, REF_LAT, REF_LNG, GEO_SCALE, GROUND_Y, GEO_PAD, LIMITS },
        };
      case "get_live_bridges":
        return {
          ok: true,
          data: {
            require: "map3d dev server running in browser",
            bridges: {
              "__GTA_WORLD__": "upsert/env/anim/list/remove craft objects",
              "__GTA_GD__": "open(sceneId)/close/catalog — GDevelop islands",
              "__GTA_DEBUG__": "player/mission snapshot",
              "__GTA_TRAFFIC__()": "traffic counts",
              "__GTA_NEAR_INTERACT__": "current F-zone prompt",
              "__GTA_GD_LAST__": "last GDevelop exit result",
            },
            examples: [
              "__GTA_WORLD__.env({ rainEnabled: true, fogFar: 140 })",
              "__GTA_GD__.open('chai-stall')",
              "__GTA_WORLD__.upsert({ id:'t1', kind:'tree', lat:12.9215, lng:77.5602, species:'neem' })",
            ],
          },
        };
      case "get_stack_cheatsheet":
        return {
          ok: true,
          data: {
            runtime: "React 19 + R3F + drei + Rapier + Three + Zustand + Vite",
            city: "OSM ingest → Space.tsx tiles; geo.ts projection",
            craft: "map3d/src/world + public/world/craft.json + world_* tools",
            interiors: "GDevelop hybrid / gd_* / public/gdevelop",
            agents: "agent-engine MCP gta-padmanabhanagar",
            skills: listSkills(repoRoot).map((s) => s.id),
            modules: GAME_MODULES.map((m) => m.id),
            recipes: CHANGE_RECIPES.map((r) => r.id),
          },
        };
      case "suggest_workflow": {
        const goal = String(args.goal || "").toLowerCase();
        const skills = listSkills(repoRoot);
        const hitSkills = skills.filter(
          (s) =>
            s.id.includes(goal.split(/\s+/)[0] || "") ||
            s.description.toLowerCase().includes(goal.slice(0, 24)) ||
            goal.split(/\s+/).some((w) => w.length > 3 && (s.id.includes(w) || s.description.toLowerCase().includes(w)))
        );
        const recipes = CHANGE_RECIPES.filter((r) =>
          JSON.stringify(r).toLowerCase().includes(goal.slice(0, 40)) ||
          goal.split(/\s+/).some((w) => w.length > 3 && JSON.stringify(r).toLowerCase().includes(w))
        );
        const modules = GAME_MODULES.filter((m) =>
          goal.split(/\s+/).some((w) => w.length > 3 && (m.id.includes(w) || m.tags.includes(w) || m.summary.toLowerCase().includes(w)))
        );
        const firstTools: string[] = ["suggest_workflow"];
        if (/rain|fog|tree|road|wall|prop|craft|street/.test(goal)) firstTools.push("world_guidelines", "world_schemas");
        if (/shop|interior|chai|cutscene|gdevelop/.test(goal)) firstTools.push("gd_guidelines", "gd_list_scenes");
        if (/mission|objective|delivery/.test(goal)) firstTools.push("list_missions", "list_landmarks", "draft_mission");
        if (/car|vehicle|handling|auto/.test(goal)) firstTools.push("list_vehicle_specs", "inspect_module");
        if (/perf|lod|fps|traffic/.test(goal)) firstTools.push("inspect_module", "get_change_recipe");
        if (/promount|hanumagiri|park|hospital|petrol|flyover|realistic|uncharted|gta.?6|sunset|skyline|landmark/.test(goal)) {
          firstTools.push("landmark_guidelines", "visual_set_preset", "landmark_seed_dressing");
        }
        if (firstTools.length === 1) firstTools.push("list_cursor_skills", "list_change_recipes", "diagnose_gaps");
        return {
          ok: true,
          data: {
            goal: args.goal,
            suggestedSkills: hitSkills.length ? hitSkills : skills.slice(0, 4),
            suggestedRecipes: recipes.slice(0, 5),
            suggestedModules: modules.slice(0, 5),
            firstTools,
            verify: ["world_validate or run_typecheck", "verify_all before large merges"],
          },
        };
      }
      default:
        return { ok: false, error: `Unknown game tool: ${name}` };
    }
  } catch (e: any) {
    return { ok: false, error: e?.message || String(e) };
  }
}
