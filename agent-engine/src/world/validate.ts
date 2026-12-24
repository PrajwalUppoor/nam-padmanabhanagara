import { z } from "zod";
import {
  GEO_BOUNDS,
  GEO_PAD,
  LIMITS,
  WORLD_KINDS,
  PATH_KINDS,
  type WorldKind,
} from "./limits.js";

export type ValidationIssue = {
  level: "error" | "warn";
  path: string;
  message: string;
  code: string;
};

export type ValidationResult = {
  ok: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  /** Sanitized doc when ok (or partial sanitize with invalid objects dropped if dropInvalid) */
  doc?: CraftDoc;
  droppedIds?: string[];
};

export type CraftDoc = {
  version: 1;
  updatedAt: string;
  env: Record<string, unknown>;
  anim: Record<string, unknown>;
  objects: Record<string, unknown>[];
};

const hexColor = z
  .string()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/, "color must be #rgb / #rrggbb");

const idSchema = z
  .string()
  .min(1)
  .max(LIMITS.maxIdLength)
  .regex(/^[a-zA-Z0-9_-]+$/, "id must be alphanumeric/underscore/dash");

function inBounds(lat: number, lng: number): boolean {
  return (
    lat >= GEO_BOUNDS.south - GEO_PAD &&
    lat <= GEO_BOUNDS.north + GEO_PAD &&
    lng >= GEO_BOUNDS.west - GEO_PAD &&
    lng <= GEO_BOUNDS.east + GEO_PAD
  );
}

const latLng = z
  .object({
    lat: z.number().finite(),
    lng: z.number().finite(),
  })
  .superRefine((v, ctx) => {
    if (!inBounds(v.lat, v.lng)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `lat/lng outside Padmanabhanagar bounds (${GEO_BOUNDS.south}–${GEO_BOUNDS.north}, ${GEO_BOUNDS.west}–${GEO_BOUNDS.east})`,
      });
    }
  });

const vec3 = z.tuple([z.number().finite(), z.number().finite(), z.number().finite()]).superRefine((v, ctx) => {
  for (let i = 0; i < 3; i++) {
    if (Math.abs(v[i]) > LIMITS.maxSizeM) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `vec3 component |${v[i]}| exceeds maxSizeM ${LIMITS.maxSizeM}`,
      });
    }
  }
});

const pointsSchema = z
  .array(latLng)
  .min(2)
  .max(LIMITS.maxPointsPerPath);

const base = {
  id: idSchema,
  locked: z.boolean().optional(),
  note: z.string().max(200).optional(),
};

const propSchema = z.object({
  ...base,
  kind: z.literal("prop"),
  lat: z.number().finite(),
  lng: z.number().finite(),
  y: z.number().finite().optional(),
  rotationY: z.number().finite().optional(),
  scale: z.union([z.number().positive().max(LIMITS.maxScale), vec3]).optional(),
  shape: z.enum(["box", "cylinder", "sphere", "cone", "plane"]).optional(),
  size: vec3.optional(),
  color: hexColor.optional(),
  metalness: z.number().min(0).max(1).optional(),
  roughness: z.number().min(0).max(1).optional(),
  label: z.string().max(LIMITS.maxLabelLength).optional(),
  modelUrl: z
    .string()
    .max(200)
    .regex(/^\/models\//, "modelUrl must be a site-root path under /models/")
    .optional(),
  modelTargetLength: z.number().positive().max(40).optional(),
});

const spriteSchema = z.object({
  ...base,
  kind: z.literal("sprite"),
  lat: z.number().finite(),
  lng: z.number().finite(),
  y: z.number().finite().optional(),
  width: z.number().positive().max(LIMITS.maxWidthM).optional(),
  height: z.number().positive().max(LIMITS.maxHeightM).optional(),
  color: hexColor.optional(),
  text: z.string().max(LIMITS.maxTextLength).optional(),
  textureUrl: z
    .string()
    .max(200)
    .regex(/^(\/|https?:\/\/)/, "textureUrl must be absolute http(s) or site-root /path")
    .optional(),
  billboard: z.boolean().optional(),
});

const treeSchema = z.object({
  ...base,
  kind: z.literal("tree"),
  lat: z.number().finite(),
  lng: z.number().finite(),
  height: z.number().positive().max(LIMITS.maxHeightM).optional(),
  canopyColor: hexColor.optional(),
  trunkColor: hexColor.optional(),
  species: z.enum(["neem", "gulmohar", "coconut", "generic"]).optional(),
});

const footpathSchema = z.object({
  ...base,
  kind: z.literal("footpath"),
  points: pointsSchema,
  width: z.number().positive().max(LIMITS.maxWidthM).optional(),
  y: z.number().finite().optional(),
  color: hexColor.optional(),
  depth: z.number().positive().max(LIMITS.maxDepthM).optional(),
});

const roadSchema = z.object({
  ...base,
  kind: z.literal("road"),
  points: pointsSchema,
  width: z.number().positive().max(LIMITS.maxWidthM).optional(),
  y: z.number().finite().optional(),
  color: hexColor.optional(),
  depth: z.number().positive().max(LIMITS.maxDepthM).optional(),
});

const pavementSchema = z.object({
  ...base,
  kind: z.literal("pavement"),
  points: pointsSchema,
  width: z.number().positive().max(LIMITS.maxWidthM).optional(),
  y: z.number().finite().optional(),
  color: hexColor.optional(),
  depth: z.number().positive().max(LIMITS.maxDepthM).optional(),
});

const drainageSchema = z.object({
  ...base,
  kind: z.literal("drainage"),
  points: pointsSchema,
  width: z.number().positive().max(LIMITS.maxWidthM).optional(),
  y: z.number().finite().optional(),
  color: hexColor.optional(),
  depth: z.number().positive().max(LIMITS.maxDepthM).optional(),
});

const trafficSignalSchema = z.object({
  ...base,
  kind: z.literal("traffic_signal"),
  lat: z.number().finite(),
  lng: z.number().finite(),
  phaseSeconds: z.number().positive().max(LIMITS.maxPhaseSeconds).optional(),
});

const streetLampSchema = z.object({
  ...base,
  kind: z.literal("street_lamp"),
  lat: z.number().finite(),
  lng: z.number().finite(),
  phaseSeconds: z.number().positive().max(LIMITS.maxPhaseSeconds).optional(),
});

const wallSchema = z.object({
  ...base,
  kind: z.literal("wall"),
  points: pointsSchema,
  height: z.number().positive().max(LIMITS.maxHeightM).optional(),
  thickness: z.number().positive().max(LIMITS.maxWidthM).optional(),
  color: hexColor.optional(),
  compound: z.boolean().optional(),
});

const flyoverSchema = z.object({
  ...base,
  kind: z.literal("flyover"),
  points: pointsSchema,
  width: z.number().positive().max(LIMITS.maxWidthM).optional(),
  deckHeight: z.number().positive().max(LIMITS.maxDeckHeightM).optional(),
  pillarSpacing: z.number().positive().max(LIMITS.maxPillarSpacingM).optional(),
  color: hexColor.optional(),
});

const furnitureSchema = z.object({
  id: idSchema,
  shape: z.enum(["box", "cylinder"]),
  size: vec3,
  offset: vec3,
  color: hexColor.optional(),
});

const roomSchema = z.object({
  id: idSchema,
  name: z.string().max(LIMITS.maxLabelLength),
  size: vec3,
  offset: vec3,
  color: hexColor.optional(),
  furniture: z.array(furnitureSchema).max(LIMITS.maxFurniturePerRoom).optional(),
});

const interiorSchema = z.object({
  ...base,
  kind: z.literal("interior"),
  lat: z.number().finite(),
  lng: z.number().finite(),
  floors: z.number().int().min(1).max(10).optional(),
  rooms: z.array(roomSchema).min(1).max(LIMITS.maxRooms),
  entranceFacing: z.number().finite().optional(),
  open: z.boolean().optional(),
});

const interactionSchema = z.object({
  ...base,
  kind: z.literal("interaction"),
  lat: z.number().finite(),
  lng: z.number().finite(),
  radius: z.number().positive().max(LIMITS.maxInteractionRadiusM).optional(),
  prompt: z.string().min(1).max(LIMITS.maxPromptLength),
  action: z.enum(["enter_interior", "open_shop", "heal", "repair", "talk", "custom"]),
  targetId: idSchema.optional(),
  payload: z.record(z.unknown()).optional(),
});

const lightSchema = z.object({
  ...base,
  kind: z.literal("light"),
  lat: z.number().finite(),
  lng: z.number().finite(),
  y: z.number().finite().optional(),
  lightType: z.enum(["point", "spot", "ambient"]).optional(),
  color: hexColor.optional(),
  intensity: z.number().min(0).max(LIMITS.maxLightIntensity).optional(),
  distance: z.number().positive().max(LIMITS.maxLightDistanceM).optional(),
});

const objectSchema = z.discriminatedUnion("kind", [
  propSchema,
  spriteSchema,
  treeSchema,
  footpathSchema,
  roadSchema,
  pavementSchema,
  drainageSchema,
  wallSchema,
  flyoverSchema,
  trafficSignalSchema,
  streetLampSchema,
  interiorSchema,
  interactionSchema,
  lightSchema,
]);

const envSchema = z
  .object({
    fogNear: z.number().min(LIMITS.fogNearMin).max(LIMITS.fogFarMax).optional(),
    fogFar: z.number().min(LIMITS.fogNearMin).max(LIMITS.fogFarMax).optional(),
    fogColor: hexColor.optional(),
    rainEnabled: z.boolean().optional(),
    rainIntensity: z.number().min(0).max(LIMITS.rainIntensityMax).optional(),
    sunIntensity: z.number().min(0).max(LIMITS.sunIntensityMax).optional(),
    ambientIntensity: z.number().min(0).max(LIMITS.ambientIntensityMax).optional(),
    streetLightsForced: z.union([z.boolean(), z.null()]).optional(),
    timeOfDayHours: z.union([z.number().min(0).max(24), z.null()]).optional(),
  })
  .passthrough()
  .superRefine((e, ctx) => {
    if (typeof e.fogNear === "number" && typeof e.fogFar === "number" && e.fogNear >= e.fogFar) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "fogNear must be < fogFar",
        path: ["fogNear"],
      });
    }
  });

const animSchema = z
  .object({
    npcSpeed: z.number().min(LIMITS.npcSpeedMin).max(LIMITS.npcSpeedMax).optional(),
    playerWalkBob: z.number().min(0).max(LIMITS.walkBobMax).optional(),
    enableTalkGestures: z.boolean().optional(),
    enableLaughBounce: z.boolean().optional(),
    clipOverrides: z.record(z.object({ amp: z.number(), freq: z.number() })).optional(),
  })
  .passthrough();

function issueFromZod(err: z.ZodError, prefix: string): ValidationIssue[] {
  return err.issues.map((i) => ({
    level: "error" as const,
    path: `${prefix}${i.path.length ? "." + i.path.join(".") : ""}`,
    message: i.message,
    code: "schema",
  }));
}

function checkLatLngOnObject(obj: Record<string, unknown>, path: string): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  if (typeof obj.lat === "number" && typeof obj.lng === "number") {
    if (!inBounds(obj.lat, obj.lng)) {
      out.push({
        level: "error",
        path,
        message: `lat/lng out of Padmanabhanagar bounds`,
        code: "geo_bounds",
      });
    }
  }
  return out;
}

/** Validate a single world object. */
export function validateObject(raw: unknown): ValidationResult {
  const parsed = objectSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, errors: issueFromZod(parsed.error, "object"), warnings: [] };
  }
  const obj = parsed.data as Record<string, unknown>;
  const errors = checkLatLngOnObject(obj, "object");
  return {
    ok: errors.length === 0,
    errors,
    warnings: [],
    doc: undefined,
  };
}

/** Validate full craft document. */
export function validateCraftDoc(
  raw: unknown,
  opts?: { dropInvalid?: boolean }
): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const droppedIds: string[] = [];

  if (!raw || typeof raw !== "object") {
    return {
      ok: false,
      errors: [{ level: "error", path: "", message: "craft doc must be an object", code: "type" }],
      warnings: [],
    };
  }

  const d = raw as Record<string, unknown>;
  if (d.version !== 1) {
    errors.push({
      level: "error",
      path: "version",
      message: "version must be 1",
      code: "version",
    });
  }
  if (!Array.isArray(d.objects)) {
    errors.push({
      level: "error",
      path: "objects",
      message: "objects must be an array",
      code: "type",
    });
    return { ok: false, errors, warnings };
  }

  if (d.objects.length > LIMITS.maxObjects) {
    errors.push({
      level: "error",
      path: "objects",
      message: `too many objects (${d.objects.length} > ${LIMITS.maxObjects})`,
      code: "limit",
    });
  }

  const envParsed = envSchema.safeParse(d.env ?? {});
  if (!envParsed.success) errors.push(...issueFromZod(envParsed.error, "env"));

  const animParsed = animSchema.safeParse(d.anim ?? {});
  if (!animParsed.success) errors.push(...issueFromZod(animParsed.error, "anim"));

  const ids = new Set<string>();
  const validObjects: Record<string, unknown>[] = [];

  d.objects.forEach((item, i) => {
    const path = `objects[${i}]`;
    const parsed = objectSchema.safeParse(item);
    if (!parsed.success) {
      const issues = issueFromZod(parsed.error, path);
      if (opts?.dropInvalid) {
        warnings.push(...issues.map((x) => ({ ...x, level: "warn" as const })));
        const id = (item as any)?.id;
        if (id) droppedIds.push(String(id));
        return;
      }
      errors.push(...issues);
      return;
    }
    const obj = parsed.data as Record<string, unknown>;
    const geo = checkLatLngOnObject(obj, path);
    if (geo.length) {
      if (opts?.dropInvalid) {
        warnings.push(...geo.map((x) => ({ ...x, level: "warn" as const })));
        droppedIds.push(String(obj.id));
        return;
      }
      errors.push(...geo);
      return;
    }
    const id = String(obj.id);
    if (ids.has(id)) {
      const issue: ValidationIssue = {
        level: "error",
        path: `${path}.id`,
        message: `duplicate id "${id}"`,
        code: "duplicate_id",
      };
      if (opts?.dropInvalid) {
        warnings.push({ ...issue, level: "warn" });
        droppedIds.push(id);
        return;
      }
      errors.push(issue);
      return;
    }
    ids.add(id);

    if (!WORLD_KINDS.includes(obj.kind as WorldKind)) {
      errors.push({
        level: "error",
        path: `${path}.kind`,
        message: `unknown kind`,
        code: "kind",
      });
      return;
    }

    // Path length sanity
    if (PATH_KINDS.includes(obj.kind as any)) {
      const pts = obj.points as { lat: number; lng: number }[];
      if (pts.length > LIMITS.maxPointsPerPath) {
        errors.push({
          level: "error",
          path: `${path}.points`,
          message: `too many points`,
          code: "limit",
        });
        return;
      }
    }

    validObjects.push(obj);
  });

  // Referential integrity for interactions
  validObjects.forEach((obj, i) => {
    if (obj.kind === "interaction" && obj.targetId) {
      const tid = String(obj.targetId);
      if (!ids.has(tid)) {
        warnings.push({
          level: "warn",
          path: `objects[${i}].targetId`,
          message: `targetId "${tid}" not found — interaction may no-op`,
          code: "dangling_ref",
        });
      }
    }
  });

  const ok = errors.length === 0;
  const doc: CraftDoc | undefined = ok || opts?.dropInvalid
    ? {
        version: 1,
        updatedAt: typeof d.updatedAt === "string" ? d.updatedAt : new Date().toISOString(),
        env: (envParsed.success ? envParsed.data : d.env || {}) as Record<string, unknown>,
        anim: (animParsed.success ? animParsed.data : d.anim || {}) as Record<string, unknown>,
        objects: validObjects,
      }
    : undefined;

  return { ok, errors, warnings, doc, droppedIds: droppedIds.length ? droppedIds : undefined };
}

/** Merge env patch and validate. */
export function validateEnvPatch(patch: Record<string, unknown>): ValidationResult {
  const parsed = envSchema.safeParse(patch);
  if (!parsed.success) {
    return { ok: false, errors: issueFromZod(parsed.error, "env"), warnings: [] };
  }
  return { ok: true, errors: [], warnings: [], doc: undefined };
}

export function validateAnimPatch(patch: Record<string, unknown>): ValidationResult {
  const parsed = animSchema.safeParse(patch);
  if (!parsed.success) {
    return { ok: false, errors: issueFromZod(parsed.error, "anim"), warnings: [] };
  }
  return { ok: true, errors: [], warnings: [], doc: undefined };
}

export function isLockedObject(obj: Record<string, unknown> | undefined): boolean {
  return Boolean(obj && obj.locked === true);
}

export { objectSchema, envSchema, animSchema };
