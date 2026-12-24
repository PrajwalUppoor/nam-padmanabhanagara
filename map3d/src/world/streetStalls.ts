/**
 * Indian street stalls — Unity Asset Store pack export slots.
 * Pack: https://assetstore.unity.com/packages/3d/props/furniture/indian-street-stalls-216128
 * Drop GLBs into map3d/public/models/street-stalls/ (see README).
 */

export const STREET_STALLS_PUBLIC_DIR = "/models/street-stalls";
export const STREET_STALLS_MANIFEST_URL = `${STREET_STALLS_PUBLIC_DIR}/manifest.json`;

export type StallVariantId = "chai" | "panipuri" | "fruit" | "snack" | "juice";

export type StallVariantDef = {
  file: string;
  targetLength: number;
  label: string;
};

export type StallPlacement = {
  id: string;
  variant: StallVariantId | string;
  lat: number;
  lng: number;
  rotationY?: number;
  scale?: number;
  label?: string;
};

export type StreetStallsManifest = {
  version: number;
  unityPackUrl: string;
  unityPackName?: string;
  variants: Record<string, StallVariantDef>;
  placements: StallPlacement[];
};

export const DEFAULT_STALL_VARIANTS: Record<StallVariantId, StallVariantDef> = {
  chai: { file: "stall_chai.glb", targetLength: 2.8, label: "Chai" },
  panipuri: { file: "stall_panipuri.glb", targetLength: 3.0, label: "Pani puri" },
  fruit: { file: "stall_fruit.glb", targetLength: 3.2, label: "Fruit thela" },
  snack: { file: "stall_snack.glb", targetLength: 2.8, label: "Snack stall" },
  juice: { file: "stall_juice.glb", targetLength: 2.6, label: "Juice" },
};

export function stallGlbUrl(file: string): string {
  if (file.startsWith("/")) return file;
  return `${STREET_STALLS_PUBLIC_DIR}/${file}`;
}

/** Procedural canopy colors by variant (fallback when GLB missing). */
export const STALL_FALLBACK_COLORS: Record<string, { canopy: string; counter: string; accent: string }> = {
  chai: { canopy: "#1d4ed8", counter: "#78350f", accent: "#fbbf24" },
  panipuri: { canopy: "#dc2626", counter: "#44403c", accent: "#fef08a" },
  fruit: { canopy: "#16a34a", counter: "#a16207", accent: "#fb923c" },
  snack: { canopy: "#ea580c", counter: "#57534e", accent: "#fde68a" },
  juice: { canopy: "#0891b2", counter: "#78716c", accent: "#86efac" },
};
