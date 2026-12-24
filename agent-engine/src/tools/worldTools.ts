/**
 * World-craft MCP/CLI tools — create & control 3D environment via craft.json
 * All mutations validate + backup + atomic-write so agents cannot corrupt the world.
 */
import fs from "node:fs";
import { findRepoRoot, resolveRepoPath } from "../lib/repo.js";
import { CRAFT_REL, GEO_BOUNDS, LIMITS, WORLD_KINDS } from "../world/limits.js";
import { WORLD_GUIDELINES } from "../world/guidelines.js";
import {
  isLockedObject,
  validateAnimPatch,
  validateCraftDoc,
  validateEnvPatch,
  validateObject,
  type CraftDoc,
} from "../world/validate.js";
import {
  listBackups,
  readCraftRaw,
  restoreBackup,
  validateCraftFile,
  writeCraftSafe,
} from "../world/safeWrite.js";

export const WORLD_TOOL_DEFINITIONS = [
  {
    name: "world_list_kinds",
    description:
      "List craftable world object kinds + safety limits. Prefer this before placing objects.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "world_guidelines",
    description:
      "Safety guidelines, forbidden actions, recovery steps, and automation rules for world craft.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "world_limits",
    description: "Return numeric/geo limits enforced by validation.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "world_validate",
    description: "Validate current craft.json (or optional document) without writing.",
    inputSchema: {
      type: "object",
      properties: {
        document: { type: "object", description: "Optional craft doc to validate instead of file" },
      },
    },
  },
  {
    name: "world_dry_run",
    description:
      "Validate a proposed craft document as if writing — no disk change. Use before large batches.",
    inputSchema: {
      type: "object",
      properties: { document: { type: "object" } },
      required: ["document"],
    },
  },
  {
    name: "world_list_backups",
    description: "List automatic craft.json backups (newest first).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "world_restore_backup",
    description: "Restore craft.json from a backup path returned by world_list_backups.",
    inputSchema: {
      type: "object",
      properties: { path: { type: "string" } },
      required: ["path"],
    },
  },
  {
    name: "world_get_state",
    description: "Read current world craft document (env, anim, objects).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "world_set_env",
    description: "Set fog, rain, sun/ambient intensities, optional forced clock hours (validated).",
    inputSchema: {
      type: "object",
      properties: {
        fogNear: { type: "number" },
        fogFar: { type: "number" },
        fogColor: { type: "string" },
        rainEnabled: { type: "boolean" },
        rainIntensity: { type: "number" },
        sunIntensity: { type: "number" },
        ambientIntensity: { type: "number" },
        streetLightsForced: { type: ["boolean", "null"] },
        timeOfDayHours: { type: ["number", "null"] },
        dryRun: { type: "boolean" },
      },
    },
  },
  {
    name: "world_set_anim",
    description: "Tune NPC/player procedural animation (validated ranges).",
    inputSchema: {
      type: "object",
      properties: {
        npcSpeed: { type: "number" },
        playerWalkBob: { type: "number" },
        enableTalkGestures: { type: "boolean" },
        enableLaughBounce: { type: "boolean" },
        clipOverrides: { type: "object" },
        dryRun: { type: "boolean" },
      },
    },
  },
  {
    name: "world_upsert_object",
    description:
      "Create or replace a world object (schema + geo bounds validated). Set dryRun:true to preview.",
    inputSchema: {
      type: "object",
      properties: {
        object: { type: "object", description: "Full WorldObject JSON" },
        dryRun: { type: "boolean" },
      },
      required: ["object"],
    },
  },
  {
    name: "world_remove_object",
    description: "Remove a crafted object by id (refuses locked objects unless force:true).",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        force: { type: "boolean" },
        dryRun: { type: "boolean" },
      },
      required: ["id"],
    },
  },
  {
    name: "world_clear_kind",
    description:
      "Remove all objects of a kind. Skips locked objects unless force:true. Prefer small removals.",
    inputSchema: {
      type: "object",
      properties: {
        kind: { type: "string" },
        force: { type: "boolean" },
        dryRun: { type: "boolean" },
      },
      required: ["kind"],
    },
  },
  {
    name: "world_add_road_segment",
    description: "Quick helper: add a road/footpath/pavement/drainage polyline (validated).",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        kind: { type: "string", enum: ["road", "footpath", "pavement", "drainage"] },
        points: {
          type: "array",
          items: {
            type: "object",
            properties: { lat: { type: "number" }, lng: { type: "number" } },
            required: ["lat", "lng"],
          },
        },
        width: { type: "number" },
        color: { type: "string" },
        dryRun: { type: "boolean" },
      },
      required: ["kind", "points"],
    },
  },
  {
    name: "world_add_prop",
    description: "Quick helper: place a primitive 3D prop or GLB under /models/ (validated).",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        lat: { type: "number" },
        lng: { type: "number" },
        shape: { type: "string", enum: ["box", "cylinder", "sphere", "cone", "plane"] },
        size: { type: "array", items: { type: "number" } },
        color: { type: "string" },
        label: { type: "string" },
        y: { type: "number" },
        rotationY: { type: "number" },
        modelUrl: { type: "string", description: "Site-root GLB e.g. /models/street-stalls/stall_chai.glb" },
        modelTargetLength: { type: "number" },
        dryRun: { type: "boolean" },
      },
      required: ["lat", "lng"],
    },
  },
  {
    name: "world_add_street_stall",
    description:
      "Place an Indian street stall (chai/panipuri/fruit/snack/juice). Uses Unity pack GLB if present under map3d/public/models/street-stalls/.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        lat: { type: "number" },
        lng: { type: "number" },
        variant: {
          type: "string",
          enum: ["chai", "panipuri", "fruit", "snack", "juice"],
        },
        rotationY: { type: "number" },
        label: { type: "string" },
        dryRun: { type: "boolean" },
      },
      required: ["lat", "lng"],
    },
  },
  {
    name: "world_add_interior",
    description: "Add a simple multi-room interior shell (validated).",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        lat: { type: "number" },
        lng: { type: "number" },
        open: { type: "boolean" },
        rooms: { type: "array" },
        dryRun: { type: "boolean" },
      },
      required: ["lat", "lng", "rooms"],
    },
  },
  {
    name: "world_add_interaction",
    description: "Add an F-key interaction zone (validated; warns if targetId missing).",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        lat: { type: "number" },
        lng: { type: "number" },
        radius: { type: "number" },
        prompt: { type: "string" },
        action: {
          type: "string",
          enum: ["enter_interior", "open_shop", "heal", "repair", "talk", "custom"],
        },
        targetId: { type: "string" },
        dryRun: { type: "boolean" },
      },
      required: ["lat", "lng", "prompt", "action"],
    },
  },
  {
    name: "world_schemas",
    description: "Return JSON examples for every world object kind (for agents to copy).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "world_add_tree",
    description: "Place a tree (neem/gulmohar/coconut/generic).",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        lat: { type: "number" },
        lng: { type: "number" },
        species: { type: "string", enum: ["neem", "gulmohar", "coconut", "generic"] },
        height: { type: "number" },
        dryRun: { type: "boolean" },
      },
      required: ["lat", "lng"],
    },
  },
  {
    name: "world_add_sprite",
    description: "Place a billboard/env sprite (shop signs, labels).",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        lat: { type: "number" },
        lng: { type: "number" },
        text: { type: "string" },
        y: { type: "number" },
        width: { type: "number" },
        height: { type: "number" },
        color: { type: "string" },
        billboard: { type: "boolean" },
        dryRun: { type: "boolean" },
      },
      required: ["lat", "lng"],
    },
  },
  {
    name: "world_add_wall",
    description: "Add a compound/compound wall polyline.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        points: {
          type: "array",
          items: {
            type: "object",
            properties: { lat: { type: "number" }, lng: { type: "number" } },
            required: ["lat", "lng"],
          },
        },
        height: { type: "number" },
        thickness: { type: "number" },
        color: { type: "string" },
        compound: { type: "boolean" },
        dryRun: { type: "boolean" },
      },
      required: ["points"],
    },
  },
  {
    name: "world_add_flyover",
    description: "Add a flyover deck with pillars along a polyline.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        points: {
          type: "array",
          items: {
            type: "object",
            properties: { lat: { type: "number" }, lng: { type: "number" } },
            required: ["lat", "lng"],
          },
        },
        width: { type: "number" },
        deckHeight: { type: "number" },
        pillarSpacing: { type: "number" },
        color: { type: "string" },
        dryRun: { type: "boolean" },
      },
      required: ["points"],
    },
  },
  {
    name: "world_add_signal",
    description: "Place a traffic_signal or street_lamp.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        kind: { type: "string", enum: ["traffic_signal", "street_lamp"] },
        lat: { type: "number" },
        lng: { type: "number" },
        phaseSeconds: { type: "number" },
        dryRun: { type: "boolean" },
      },
      required: ["kind", "lat", "lng"],
    },
  },
  {
    name: "world_add_light",
    description: "Place a point/spot/ambient craft light.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        lat: { type: "number" },
        lng: { type: "number" },
        y: { type: "number" },
        lightType: { type: "string", enum: ["point", "spot", "ambient"] },
        color: { type: "string" },
        intensity: { type: "number" },
        distance: { type: "number" },
        dryRun: { type: "boolean" },
      },
      required: ["lat", "lng"],
    },
  },
] as const;

function uid(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

const SCHEMAS: Record<string, unknown> = {
  prop: {
    id: "prop_1",
    kind: "prop",
    lat: 12.9215,
    lng: 77.5601,
    shape: "box",
    size: [1.2, 1, 1.2],
    color: "#64748b",
    label: "Crate",
  },
  sprite: {
    id: "spr_1",
    kind: "sprite",
    lat: 12.9215,
    lng: 77.5601,
    text: "SHOP",
    billboard: true,
    width: 1.5,
    height: 0.8,
    color: "#fef3c7",
  },
  tree: { id: "tree_1", kind: "tree", lat: 12.9215, lng: 77.5601, species: "neem", height: 6 },
  footpath: {
    id: "fp_1",
    kind: "footpath",
    points: [
      { lat: 12.9215, lng: 77.5601 },
      { lat: 12.9217, lng: 77.5603 },
    ],
    width: 2,
    color: "#a8a29e",
  },
  road: {
    id: "rd_1",
    kind: "road",
    points: [
      { lat: 12.9214, lng: 77.56 },
      { lat: 12.9218, lng: 77.5604 },
    ],
    width: 8,
    color: "#2a2a2c",
  },
  pavement: {
    id: "pv_1",
    kind: "pavement",
    points: [
      { lat: 12.9215, lng: 77.56005 },
      { lat: 12.9216, lng: 77.56015 },
    ],
    width: 3,
    color: "#78716c",
  },
  drainage: {
    id: "dr_1",
    kind: "drainage",
    points: [
      { lat: 12.92145, lng: 77.56005 },
      { lat: 12.92155, lng: 77.5602 },
    ],
    width: 0.8,
    depth: 0.4,
    color: "#44403c",
  },
  wall: {
    id: "wall_1",
    kind: "wall",
    points: [
      { lat: 12.9215, lng: 77.5601 },
      { lat: 12.9215, lng: 77.5603 },
    ],
    height: 1.8,
    compound: true,
    color: "#d6d3d1",
  },
  flyover: {
    id: "fly_1",
    kind: "flyover",
    points: [
      { lat: 12.921, lng: 77.5595 },
      { lat: 12.922, lng: 77.5605 },
    ],
    width: 9,
    deckHeight: 7,
    pillarSpacing: 16,
    color: "#57534e",
  },
  traffic_signal: { id: "sig_1", kind: "traffic_signal", lat: 12.9215, lng: 77.5602, phaseSeconds: 7 },
  street_lamp: { id: "lamp_1", kind: "street_lamp", lat: 12.92155, lng: 77.56015 },
  interior: {
    id: "int_1",
    kind: "interior",
    lat: 12.9216,
    lng: 77.56,
    open: true,
    rooms: [
      {
        id: "room_shop",
        name: "Provisions",
        size: [6, 2.8, 5],
        offset: [0, 0, 0],
        furniture: [
          { id: "counter", shape: "box", size: [2, 1, 0.6], offset: [0, 0.5, -1.5], color: "#92400e" },
        ],
      },
    ],
  },
  interaction: {
    id: "ix_1",
    kind: "interaction",
    lat: 12.9216,
    lng: 77.56,
    radius: 3,
    prompt: "[F] Enter shop",
    action: "enter_interior",
    targetId: "int_1",
  },
  light: {
    id: "lt_1",
    kind: "light",
    lat: 12.9215,
    lng: 77.5601,
    y: 5,
    lightType: "point",
    color: "#ffd27a",
    intensity: 1.2,
    distance: 20,
  },
};

function fail(error: string, extra?: unknown) {
  return { ok: false as const, error, data: extra };
}

function commit(
  repoRoot: string,
  doc: CraftDoc,
  dryRun: boolean | undefined
): { ok: boolean; data?: unknown; error?: string } {
  const result = writeCraftSafe(repoRoot, doc, { dryRun: Boolean(dryRun) });
  if (!result.ok) {
    return fail(result.error || "write failed", {
      validation: result.validation,
    });
  }
  return {
    ok: true,
    data: {
      dryRun: result.dryRun,
      path: result.path,
      backupPath: result.backupPath,
      warnings: result.validation.warnings,
      env: result.validation.doc?.env,
      anim: result.validation.doc?.anim,
      objectCount: result.validation.doc?.objects.length,
      doc: result.dryRun ? result.validation.doc : undefined,
    },
  };
}

function upsertInto(doc: CraftDoc, obj: Record<string, unknown>): CraftDoc {
  return {
    ...doc,
    objects: [...(doc.objects || []).filter((o) => o.id !== obj.id), obj],
  };
}

export async function callWorldTool(
  name: string,
  args: Record<string, unknown> = {},
  opts?: { repoRoot?: string }
): Promise<{ ok: boolean; data?: unknown; error?: string }> {
  try {
    const repoRoot = opts?.repoRoot || findRepoRoot();
    const dryRun = Boolean(args.dryRun);

    switch (name) {
      case "world_list_kinds":
        return {
          ok: true,
          data: {
            kinds: [...WORLD_KINDS],
            envKeys: [
              "fogNear",
              "fogFar",
              "fogColor",
              "rainEnabled",
              "rainIntensity",
              "sunIntensity",
              "ambientIntensity",
              "streetLightsForced",
              "timeOfDayHours",
            ],
            animKeys: [
              "npcSpeed",
              "playerWalkBob",
              "enableTalkGestures",
              "enableLaughBounce",
              "clipOverrides",
            ],
            persistPath: CRAFT_REL,
            liveBridge: "window.__GTA_WORLD__",
            geoBounds: GEO_BOUNDS,
            maxObjects: LIMITS.maxObjects,
            tip: "Call world_guidelines then world_validate after edits.",
          },
        };
      case "world_guidelines":
        return { ok: true, data: WORLD_GUIDELINES };
      case "world_limits":
        return { ok: true, data: { geoBounds: GEO_BOUNDS, limits: LIMITS } };
      case "world_schemas":
        return { ok: true, data: SCHEMAS };
      case "world_validate": {
        if (args.document) {
          return { ok: true, data: validateCraftDoc(args.document) };
        }
        const v = validateCraftFile(repoRoot);
        return { ok: v.ok, data: v, error: v.ok ? undefined : "craft.json has validation errors" };
      }
      case "world_dry_run": {
        const v = writeCraftSafe(repoRoot, args.document as CraftDoc, { dryRun: true });
        return {
          ok: v.ok,
          data: v,
          error: v.ok ? undefined : v.error,
        };
      }
      case "world_list_backups":
        return { ok: true, data: { backups: listBackups(repoRoot) } };
      case "world_restore_backup": {
        const r = restoreBackup(repoRoot, String(args.path));
        return {
          ok: r.ok,
          data: r,
          error: r.ok ? undefined : r.error,
        };
      }
      case "world_get_state":
        return { ok: true, data: readCraftRaw(repoRoot) };
      case "world_set_env": {
        const { dryRun: _d, ...patch } = args;
        const vp = validateEnvPatch(patch);
        if (!vp.ok) return fail("env validation failed", vp);
        const doc = readCraftRaw(repoRoot);
        doc.env = { ...(doc.env || {}), ...patch };
        const result = commit(repoRoot, doc, dryRun);
        if (!result.ok) return result;
        return { ok: true, data: { ...(result.data as object), env: doc.env } };
      }
      case "world_set_anim": {
        const { dryRun: _d, ...patch } = args;
        const vp = validateAnimPatch(patch);
        if (!vp.ok) return fail("anim validation failed", vp);
        const doc = readCraftRaw(repoRoot);
        doc.anim = { ...(doc.anim || {}), ...patch };
        const result = commit(repoRoot, doc, dryRun);
        if (!result.ok) return result;
        return { ok: true, data: { ...(result.data as object), anim: doc.anim } };
      }
      case "world_upsert_object": {
        const obj = { ...(args.object as Record<string, unknown>) };
        if (!obj.kind) return fail("object.kind required");
        if (!obj.id) obj.id = uid(String(obj.kind));
        const vo = validateObject(obj);
        if (!vo.ok) return fail("object validation failed", vo);
        const doc = readCraftRaw(repoRoot);
        const existing = doc.objects.find((o) => o.id === obj.id);
        if (isLockedObject(existing) && args.force !== true) {
          return fail(`object "${obj.id}" is locked — pass force:true to overwrite`);
        }
        const next = upsertInto(doc, obj);
        if (next.objects.length > LIMITS.maxObjects) {
          return fail(`maxObjects ${LIMITS.maxObjects} exceeded`);
        }
        const result = commit(repoRoot, next, dryRun);
        if (!result.ok) return result;
        return { ok: true, data: { ...(result.data as object), object: obj } };
      }
      case "world_remove_object": {
        const id = String(args.id);
        const doc = readCraftRaw(repoRoot);
        const existing = doc.objects.find((o) => o.id === id);
        if (!existing) return { ok: true, data: { removed: id, existed: false } };
        if (isLockedObject(existing) && args.force !== true) {
          return fail(`object "${id}" is locked — pass force:true to remove`);
        }
        doc.objects = doc.objects.filter((o) => o.id !== id);
        const result = commit(repoRoot, doc, dryRun);
        if (!result.ok) return result;
        return { ok: true, data: { ...(result.data as object), removed: id } };
      }
      case "world_clear_kind": {
        const kind = String(args.kind);
        if (!WORLD_KINDS.includes(kind as any)) return fail(`unknown kind: ${kind}`);
        const doc = readCraftRaw(repoRoot);
        const before = doc.objects.length;
        const force = args.force === true;
        let skippedLocked = 0;
        doc.objects = doc.objects.filter((o) => {
          if (o.kind !== kind) return true;
          if (isLockedObject(o) && !force) {
            skippedLocked++;
            return true;
          }
          return false;
        });
        const result = commit(repoRoot, doc, dryRun);
        if (!result.ok) return result;
        return {
          ok: true,
          data: {
            ...(result.data as object),
            removed: before - doc.objects.length,
            skippedLocked,
            kind,
          },
        };
      }
      case "world_add_road_segment": {
        const obj = {
          id: String(args.id || uid(String(args.kind))),
          kind: args.kind,
          points: args.points,
          width: args.width,
          color: args.color,
        };
        return callWorldTool("world_upsert_object", { object: obj, dryRun }, { repoRoot });
      }
      case "world_add_prop": {
        const obj: Record<string, unknown> = {
          id: String(args.id || uid("prop")),
          kind: "prop",
          lat: args.lat,
          lng: args.lng,
          shape: args.shape || "box",
          size: args.size || [1, 1, 1],
          color: args.color || "#94a3b8",
          label: args.label,
          y: args.y,
          rotationY: args.rotationY,
        };
        if (args.modelUrl) {
          obj.modelUrl = args.modelUrl;
          obj.modelTargetLength = args.modelTargetLength ?? 2.8;
        }
        return callWorldTool("world_upsert_object", { object: obj, dryRun }, { repoRoot });
      }
      case "world_add_street_stall": {
        const variant = String(args.variant || "chai");
        const files: Record<string, { file: string; len: number; label: string }> = {
          chai: { file: "stall_chai.glb", len: 2.8, label: "Chai" },
          panipuri: { file: "stall_panipuri.glb", len: 3.0, label: "Pani puri" },
          fruit: { file: "stall_fruit.glb", len: 3.2, label: "Fruit thela" },
          snack: { file: "stall_snack.glb", len: 2.8, label: "Snack stall" },
          juice: { file: "stall_juice.glb", len: 2.6, label: "Juice" },
        };
        const meta = files[variant] || files.chai;
        const glbRel = `map3d/public/models/street-stalls/${meta.file}`;
        const glbFull = resolveRepoPath(repoRoot, glbRel);
        const hasGlb = fs.existsSync(glbFull);
        const obj = {
          id: String(args.id || uid(`stall_${variant}`)),
          kind: "prop",
          lat: args.lat,
          lng: args.lng,
          rotationY: args.rotationY ?? 0,
          label: args.label || meta.label,
          shape: "box",
          size: [2.2, 2.2, 1.4],
          color: "#78350f",
          ...(hasGlb
            ? {
                modelUrl: `/models/street-stalls/${meta.file}`,
                modelTargetLength: meta.len,
              }
            : {}),
        };
        const result = await callWorldTool("world_upsert_object", { object: obj, dryRun }, { repoRoot });
        return {
          ...result,
          data: {
            ...(typeof result.data === "object" && result.data ? result.data : {}),
            variant,
            glbInstalled: hasGlb,
            note: hasGlb
              ? "Using Unity Indian Street Stalls GLB"
              : "GLB missing — primitive prop placed. Export pack into map3d/public/models/street-stalls/ (see README). Seeded StreetStallsLayer still shows procedural stalls.",
          },
        };
      }
      case "world_add_interior": {
        const obj = {
          id: String(args.id || uid("interior")),
          kind: "interior",
          lat: args.lat,
          lng: args.lng,
          open: args.open !== false,
          rooms: args.rooms,
        };
        return callWorldTool("world_upsert_object", { object: obj, dryRun }, { repoRoot });
      }
      case "world_add_interaction": {
        const obj = {
          id: String(args.id || uid("ix")),
          kind: "interaction",
          lat: args.lat,
          lng: args.lng,
          radius: args.radius ?? 3,
          prompt: args.prompt,
          action: args.action,
          targetId: args.targetId,
        };
        return callWorldTool("world_upsert_object", { object: obj, dryRun }, { repoRoot });
      }
      case "world_add_tree": {
        const obj = {
          id: String(args.id || uid("tree")),
          kind: "tree",
          lat: args.lat,
          lng: args.lng,
          species: args.species || "generic",
          height: args.height ?? 6,
        };
        return callWorldTool("world_upsert_object", { object: obj, dryRun }, { repoRoot });
      }
      case "world_add_sprite": {
        const obj = {
          id: String(args.id || uid("spr")),
          kind: "sprite",
          lat: args.lat,
          lng: args.lng,
          text: args.text || "SIGN",
          y: args.y ?? 2,
          width: args.width ?? 1.4,
          height: args.height ?? 0.7,
          color: args.color || "#fef3c7",
          billboard: args.billboard !== false,
        };
        return callWorldTool("world_upsert_object", { object: obj, dryRun }, { repoRoot });
      }
      case "world_add_wall": {
        const obj = {
          id: String(args.id || uid("wall")),
          kind: "wall",
          points: args.points,
          height: args.height ?? 1.8,
          thickness: args.thickness,
          color: args.color || "#d6d3d1",
          compound: args.compound !== false,
        };
        return callWorldTool("world_upsert_object", { object: obj, dryRun }, { repoRoot });
      }
      case "world_add_flyover": {
        const obj = {
          id: String(args.id || uid("fly")),
          kind: "flyover",
          points: args.points,
          width: args.width ?? 9,
          deckHeight: args.deckHeight ?? 7,
          pillarSpacing: args.pillarSpacing ?? 16,
          color: args.color || "#57534e",
        };
        return callWorldTool("world_upsert_object", { object: obj, dryRun }, { repoRoot });
      }
      case "world_add_signal": {
        const obj = {
          id: String(args.id || uid(String(args.kind))),
          kind: args.kind,
          lat: args.lat,
          lng: args.lng,
          phaseSeconds: args.phaseSeconds,
        };
        return callWorldTool("world_upsert_object", { object: obj, dryRun }, { repoRoot });
      }
      case "world_add_light": {
        const obj = {
          id: String(args.id || uid("lt")),
          kind: "light",
          lat: args.lat,
          lng: args.lng,
          y: args.y ?? 5,
          lightType: args.lightType || "point",
          color: args.color || "#ffd27a",
          intensity: args.intensity ?? 1.2,
          distance: args.distance ?? 20,
        };
        return callWorldTool("world_upsert_object", { object: obj, dryRun }, { repoRoot });
      }
      default:
        return fail(`Unknown world tool: ${name}`);
    }
  } catch (e: any) {
    return fail(e?.message || String(e));
  }
}
