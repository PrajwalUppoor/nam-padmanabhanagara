/**
 * Landmark + visual-quality MCP tools for Padmanabhanagar realism.
 */
import fs from "node:fs";
import path from "node:path";
import { findRepoRoot, resolveRepoPath, writeText } from "../lib/repo.js";
import { callWorldTool } from "./worldTools.js";

const LANDMARKS_REL = "map3d/public/world/landmarks.json";
const VISUAL_REL = "map3d/public/world/visual.json";

export const LANDMARK_TOOL_DEFINITIONS = [
  {
    name: "landmark_list",
    description:
      "List authentic Padmanabhanagar landmarks (Promont skyline, Banagiri Park, hospitals, petrol, flyover, grounds).",
    inputSchema: {
      type: "object",
      properties: {
        kind: { type: "string" },
        iconicOnly: { type: "boolean" },
      },
    },
  },
  {
    name: "landmark_get",
    description: "Get one landmark by id (e.g. tata_promount, banagiri_park).",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"],
    },
  },
  {
    name: "landmark_guidelines",
    description: "How to replicate unique Padmanabhanagar places with AAA-readable lighting (Uncharted / Ghost / GTA6 vibes).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "landmark_seed_dressing",
    description:
      "Seed craft.json with roadside trees + heal interactions around landmark kits (pleasant parks / hospitals).",
    inputSchema: {
      type: "object",
      properties: {
        landmarkId: { type: "string", description: "Optional single id; omit to dress all with treeRingM" },
        dryRun: { type: "boolean" },
      },
    },
  },
  {
    name: "visual_get",
    description: "Read current visual.json preset (performance|balanced|cinematic).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "visual_set_preset",
    description:
      "Set rendering preset for readable cinematic lighting (ACES). cinematic ≈ sunset Promont capture; performance for low FPS.",
    inputSchema: {
      type: "object",
      properties: {
        preset: { type: "string", enum: ["performance", "balanced", "cinematic"] },
        exposure: { type: "number" },
        shadows: { type: "boolean" },
        antialias: { type: "boolean" },
      },
      required: ["preset"],
    },
  },
  {
    name: "visual_guidelines",
    description: "Art-direction checklist toward Uncharted Lost Legacy / Ghost of Tsushima / GTA6 readability (not pixel-perfect AAA parity).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "grass_pack_status",
    description:
      "Check if Unity Grass Flowers Pack Free textures are installed under map3d/public/textures/nature/grass/ for park grass.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "street_stalls_pack_status",
    description:
      "Check if Unity Indian Street Stalls GLBs are installed under map3d/public/models/street-stalls/.",
    inputSchema: { type: "object", properties: {} },
  },
] as const;

function readLandmarks(repoRoot: string) {
  const full = resolveRepoPath(repoRoot, LANDMARKS_REL);
  if (!fs.existsSync(full)) return { version: 1, landmarks: [] as any[] };
  return JSON.parse(fs.readFileSync(full, "utf8"));
}

function offsetLatLng(lat: number, lng: number, northM: number, eastM: number) {
  const dLat = northM / 111_320;
  const dLng = eastM / (111_320 * Math.cos((lat * Math.PI) / 180));
  return { lat: lat + dLat, lng: lng + dLng };
}

const GUIDELINES = {
  title: "Padmanabhanagar landmark realism",
  skylineIcon: "tata_promount — four towers on Hanumagiri = GTA Hollywood-sign role; capture at sunset (admin timeOfDay sunset or visual cinematic).",
  pleasantNeighbourhood: [
    "Tree-lined roads via landmark_seed_dressing + world_add_tree",
    "Banagiri Park + Puttalingaiah Ground kits",
    "traditional_cluster for pastel individual houses",
  ],
  uniquePlaces: [
    "devegowda_petrol",
    "devegowda_flyover",
    "yogananda_hospital",
    "devegowda_hospital",
    "banagiri_park",
    "puttalingaiah_ground",
  ],
  workflow: [
    "1. landmark_guidelines / landmark_list",
    "2. visual_set_preset cinematic for golden hour",
    "3. landmark_seed_dressing",
    "4. world_set_env warm fog at dusk; admin sunset",
    "5. Optional: replace procedural kits with GLBs later via list_public_assets",
  ],
  honesty:
    "Tools push readable cinematic neighbourhood fidelity. True Uncharted/GTA6 mesh/LOD/VFX parity needs authored GLBs, photogrammetry, and a heavier render pipeline — use these kits as the production scaffold.",
};

const VISUAL_GUIDE = {
  title: "Visual quality toward AAA readability",
  references: ["Uncharted: Lost Legacy", "Ghost of Tsushima", "GTA VI trailers"],
  do: [
    "ACESFilmic tone mapping + controlled exposure (visual_set_preset)",
    "Strong silhouette landmarks (Promont) for orientation",
    "Warm dusk fog + west-biased sun (DayNightCycle)",
    "Tree rings around parks/roads for pleasant South Bangalore feel",
    "Park grass: Unity Grass Flowers Pack Free PNGs → map3d/public/textures/nature/grass/ (grass_pack_status)",
    "Street stalls: Unity Indian Street Stalls GLBs → map3d/public/models/street-stalls/ (street_stalls_pack_status)",
    "Readable materials: rough plaster houses, soft asphalt, emissive windows at dusk",
  ],
  dont: [
    "Expect film-quality GI/reflections from this stack alone",
    "Enable shadows on weak GPUs without checking FPS",
    "Overdraw 17k unique high-poly buildings",
  ],
  presets: {
    performance: "Linear tone, no AA thrash",
    balanced: "ACES, AA on",
    cinematic: "ACES + higher exposure — Promont sunsets",
  },
};

export async function callLandmarkTool(
  name: string,
  args: Record<string, unknown> = {},
  opts?: { repoRoot?: string }
): Promise<{ ok: boolean; data?: unknown; error?: string }> {
  try {
    const repoRoot = opts?.repoRoot || findRepoRoot();

    switch (name) {
      case "landmark_guidelines":
        return { ok: true, data: GUIDELINES };
      case "visual_guidelines":
        return { ok: true, data: VISUAL_GUIDE };
      case "grass_pack_status": {
        const dir = resolveRepoPath(repoRoot, "map3d/public/textures/nature/grass");
        const need = ["grass_diffuse.png", "grass_normal.png", "flowers_atlas.png"];
        const present: Record<string, boolean> = {};
        for (const f of need) {
          present[f] = fs.existsSync(path.join(dir, f));
        }
        return {
          ok: true,
          data: {
            unityPackUrl:
              "https://assetstore.unity.com/packages/2d/textures-materials/nature/grass-flowers-pack-free-138810",
            folder: "map3d/public/textures/nature/grass/",
            present,
            ready: present["grass_diffuse.png"] === true,
            readme: "map3d/public/textures/nature/grass/README.md",
            note: "Unity .unitypackage cannot load in R3F — export PNGs and rename as in README.",
          },
        };
      }
      case "street_stalls_pack_status": {
        const dir = resolveRepoPath(repoRoot, "map3d/public/models/street-stalls");
        const need = [
          "stall_chai.glb",
          "stall_panipuri.glb",
          "stall_fruit.glb",
          "stall_snack.glb",
          "stall_juice.glb",
        ];
        const present: Record<string, boolean> = {};
        for (const f of need) {
          present[f] = fs.existsSync(path.join(dir, f));
        }
        const any = Object.values(present).some(Boolean);
        return {
          ok: true,
          data: {
            unityPackUrl:
              "https://assetstore.unity.com/packages/3d/props/furniture/indian-street-stalls-216128",
            folder: "map3d/public/models/street-stalls/",
            present,
            ready: any,
            fullyInstalled: Object.values(present).every(Boolean),
            readme: "map3d/public/models/street-stalls/README.md",
            note: "Unity .unitypackage cannot load in R3F — export GLBs and rename as in README. Until then procedural tarpaulin stalls are shown.",
            placeTool: "world_add_street_stall",
          },
        };
      }
      case "landmark_list": {
        const doc = readLandmarks(repoRoot);
        let list = doc.landmarks || [];
        if (args.kind) list = list.filter((l: any) => l.kind === args.kind);
        if (args.iconicOnly) list = list.filter((l: any) => l.iconic);
        return { ok: true, data: { count: list.length, landmarks: list, source: LANDMARKS_REL } };
      }
      case "landmark_get": {
        const doc = readLandmarks(repoRoot);
        const lm = (doc.landmarks || []).find((l: any) => l.id === args.id);
        if (!lm) return { ok: false, error: `Unknown landmark: ${args.id}` };
        return { ok: true, data: lm };
      }
      case "visual_get": {
        const full = resolveRepoPath(repoRoot, VISUAL_REL);
        if (!fs.existsSync(full)) return { ok: true, data: { preset: "balanced" } };
        return { ok: true, data: JSON.parse(fs.readFileSync(full, "utf8")) };
      }
      case "visual_set_preset": {
        const preset = String(args.preset);
        if (!["performance", "balanced", "cinematic"].includes(preset)) {
          return { ok: false, error: "preset must be performance|balanced|cinematic" };
        }
        const defaults: Record<string, any> = {
          performance: { exposure: 1, shadows: false, antialias: false },
          balanced: { exposure: 1.05, shadows: false, antialias: true },
          cinematic: { exposure: 1.12, shadows: false, antialias: true },
        };
        const next = {
          ...defaults[preset],
          preset,
          exposure: typeof args.exposure === "number" ? args.exposure : defaults[preset].exposure,
          shadows: typeof args.shadows === "boolean" ? args.shadows : defaults[preset].shadows,
          antialias: typeof args.antialias === "boolean" ? args.antialias : defaults[preset].antialias,
          updatedAt: new Date().toISOString(),
        };
        writeText(repoRoot, VISUAL_REL, JSON.stringify(next, null, 2));
        return { ok: true, data: next };
      }
      case "landmark_seed_dressing": {
        const doc = readLandmarks(repoRoot);
        let targets = (doc.landmarks || []).filter((l: any) => (l.treeRingM || 0) > 0 || l.kind === "hospital");
        if (args.landmarkId) {
          targets = (doc.landmarks || []).filter((l: any) => l.id === args.landmarkId);
          if (!targets.length) return { ok: false, error: `landmark not found: ${args.landmarkId}` };
        }
        const dryRun = Boolean(args.dryRun);
        const created: string[] = [];
        for (const lm of targets) {
          const ring = lm.treeRingM || (lm.kind === "hospital" ? 18 : 0);
          if (ring > 0) {
            const count = Math.min(12, Math.max(4, Math.round(ring / 8)));
            for (let i = 0; i < count; i++) {
              const a = (i / count) * Math.PI * 2;
              const dist = ring * (0.55 + (i % 3) * 0.12);
              const { lat, lng } = offsetLatLng(lm.lat, lm.lng, Math.cos(a) * dist, Math.sin(a) * dist);
              const id = `tree_${lm.id}_${i}`;
              const r = await callWorldTool(
                "world_add_tree",
                {
                  id,
                  lat,
                  lng,
                  species: i % 3 === 0 ? "gulmohar" : i % 3 === 1 ? "neem" : "coconut",
                  height: 5 + (i % 4),
                  dryRun,
                },
                { repoRoot }
              );
              if (r.ok) created.push(id);
            }
          }
          if (lm.kind === "hospital") {
            const id = `ix_heal_${lm.id}`;
            const r = await callWorldTool(
              "world_upsert_object",
              {
                object: {
                  id,
                  kind: "interaction",
                  lat: lm.lat,
                  lng: lm.lng,
                  radius: 5,
                  prompt: `[F] Heal at ${lm.name}`,
                  action: "heal",
                },
                dryRun,
              },
              { repoRoot }
            );
            if (r.ok) created.push(id);
          }
          if (lm.kind === "petrol") {
            const id = `ix_repair_${lm.id}`;
            const r = await callWorldTool(
              "world_upsert_object",
              {
                object: {
                  id,
                  kind: "interaction",
                  lat: lm.lat,
                  lng: lm.lng,
                  radius: 5,
                  prompt: `[F] Repair at ${lm.name}`,
                  action: "repair",
                },
                dryRun,
              },
              { repoRoot }
            );
            if (r.ok) created.push(id);
          }
        }
        return {
          ok: true,
          data: {
            dryRun,
            createdCount: created.length,
            created: created.slice(0, 40),
            tip: "Refresh game or wait for craft poll; set admin sunset + visual cinematic for Promont shots",
            grassPack:
              "Drop Unity Grass Flowers Pack Free PNGs into map3d/public/textures/nature/grass/ (see README there)",
          },
        };
      }
      default:
        return { ok: false, error: `Unknown landmark tool: ${name}` };
    }
  } catch (e: any) {
    return { ok: false, error: e?.message || String(e) };
  }
}
