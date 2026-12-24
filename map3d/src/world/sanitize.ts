/**
 * Lightweight runtime sanitizer — drops corrupt craft objects so the game never crashes.
 * Full Zod validation lives in agent-engine; this is a defensive client-side filter.
 */
import { GEO_BOUNDS } from "../game/geo";
import type { WorldCraftDocument, WorldObject, WorldObjectKind } from "./types";
import { DEFAULT_ANIM, DEFAULT_ENV, emptyWorldDoc, WORLD_KINDS } from "./types";

const PAD = 0.002;
const MAX_OBJECTS = 500;
const KIND_SET = new Set<string>(WORLD_KINDS);

function inBounds(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= GEO_BOUNDS.south - PAD &&
    lat <= GEO_BOUNDS.north + PAD &&
    lng >= GEO_BOUNDS.west - PAD &&
    lng <= GEO_BOUNDS.east + PAD
  );
}

function objectOk(raw: unknown): raw is WorldObject {
  if (!raw || typeof raw !== "object") return false;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id || typeof o.kind !== "string") return false;
  if (!KIND_SET.has(o.kind)) return false;

  if ("lat" in o || "lng" in o) {
    if (typeof o.lat !== "number" || typeof o.lng !== "number" || !inBounds(o.lat, o.lng)) {
      return false;
    }
  }
  if ("points" in o) {
    if (!Array.isArray(o.points) || o.points.length < 2) return false;
    for (const p of o.points) {
      if (!p || typeof p.lat !== "number" || typeof p.lng !== "number" || !inBounds(p.lat, p.lng)) {
        return false;
      }
    }
  }
  if (o.kind === "interior") {
    if (!Array.isArray(o.rooms) || o.rooms.length < 1) return false;
  }
  if (o.kind === "interaction") {
    if (typeof o.prompt !== "string" || !o.prompt) return false;
  }
  return true;
}

function clampEnv(env: Record<string, unknown>) {
  const e = { ...DEFAULT_ENV, ...env } as typeof DEFAULT_ENV & Record<string, unknown>;
  if (typeof e.fogNear === "number") e.fogNear = Math.max(1, Math.min(800, e.fogNear));
  if (typeof e.fogFar === "number") e.fogFar = Math.max(1, Math.min(800, e.fogFar));
  if (typeof e.fogNear === "number" && typeof e.fogFar === "number" && e.fogNear >= e.fogFar) {
    e.fogNear = Math.max(1, e.fogFar - 10);
  }
  if (typeof e.rainIntensity === "number") e.rainIntensity = Math.max(0, Math.min(5, e.rainIntensity));
  if (typeof e.sunIntensity === "number") e.sunIntensity = Math.max(0, Math.min(4, e.sunIntensity));
  if (typeof e.ambientIntensity === "number") {
    e.ambientIntensity = Math.max(0, Math.min(3, e.ambientIntensity));
  }
  return e as typeof DEFAULT_ENV;
}

function clampAnim(anim: Record<string, unknown>) {
  const a = { ...DEFAULT_ANIM, ...anim } as typeof DEFAULT_ANIM;
  if (typeof a.npcSpeed === "number") a.npcSpeed = Math.max(0.1, Math.min(3, a.npcSpeed));
  if (typeof a.playerWalkBob === "number") a.playerWalkBob = Math.max(0, Math.min(3, a.playerWalkBob));
  return a;
}

export type SanitizeReport = {
  dropped: string[];
  kept: number;
};

/** Sanitize unknown JSON into a safe WorldCraftDocument. */
export function sanitizeCraftDocument(raw: unknown): {
  doc: WorldCraftDocument;
  report: SanitizeReport;
} {
  if (!raw || typeof raw !== "object") {
    return { doc: emptyWorldDoc(), report: { dropped: ["<invalid-root>"], kept: 0 } };
  }
  const d = raw as Record<string, unknown>;
  if (d.version !== 1 || !Array.isArray(d.objects)) {
    return { doc: emptyWorldDoc(), report: { dropped: ["<bad-version-or-objects>"], kept: 0 } };
  }

  const dropped: string[] = [];
  const seen = new Set<string>();
  const objects: WorldObject[] = [];

  for (const item of d.objects.slice(0, MAX_OBJECTS)) {
    if (!objectOk(item)) {
      dropped.push(String((item as any)?.id ?? "<anon>"));
      continue;
    }
    if (seen.has(item.id)) {
      dropped.push(item.id);
      continue;
    }
    seen.add(item.id);
    objects.push(item);
  }

  return {
    doc: {
      version: 1,
      updatedAt: typeof d.updatedAt === "string" ? d.updatedAt : new Date().toISOString(),
      env: clampEnv((d.env || {}) as Record<string, unknown>),
      anim: clampAnim((d.anim || {}) as Record<string, unknown>),
      objects,
    },
    report: { dropped, kept: objects.length },
  };
}

export function isWorldKind(k: string): k is WorldObjectKind {
  return KIND_SET.has(k);
}
