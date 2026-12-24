import * as THREE from "three";

type Manifest = {
  mapping: Record<string, string | string[]>;
  assets: { id: string; url: string; kind: string }[];
};

const loader = new THREE.TextureLoader();
const cache = new Map<string, THREE.Texture>();
let manifest: Manifest | null = null;
let loadPromise: Promise<Manifest | null> | null = null;
const listeners = new Set<() => void>();

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function onPnagarReady(cb: () => void) {
  if (manifest?.assets?.length) {
    cb();
    return () => undefined;
  }
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function notifyReady() {
  listeners.forEach((cb) => {
    try { cb(); } catch { /* ignore */ }
  });
}

export function ensurePnagarManifest(): Promise<Manifest | null> {
  if (manifest) return Promise.resolve(manifest);
  if (loadPromise) return loadPromise;
  loadPromise = fetch("/textures/pnagar/manifest.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : null))
    .then((m) => {
      manifest = m;
      if (m?.assets?.length) notifyReady();
      return m;
    })
    .catch(() => null);
  return loadPromise;
}

if (typeof window !== "undefined") {
  ensurePnagarManifest();
}

function loadTex(url: string, mode: "facade" | "tile" = "facade"): THREE.Texture {
  const key = `${mode}:${url}`;
  if (cache.has(key)) return cache.get(key)!;
  const tex = loader.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (mode === "facade") {
    // One full shopfront / house face per wall — NOT skyscraper tiling
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(1, 1);
  } else {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  cache.set(key, tex);
  return tex;
}

export function getPnagarFacadeUrl(buildingId: string, category: string): string | null {
  if (!manifest?.mapping) return null;
  const key = category || "residential";
  let list = manifest.mapping[key];
  // Mix place-named shopfronts into commercial
  if (key === "commercial") {
    const places = (manifest.assets || [])
      .filter((a) => a.id.startsWith("facade_place_"))
      .map((a) => a.url);
    const base = Array.isArray(list) ? list : [];
    list = [...base, ...places];
  }
  const fallback = manifest.mapping.residential;
  const urls = Array.isArray(list) && list.length
    ? list
    : Array.isArray(fallback)
      ? fallback
      : [];
  if (!urls.length) return null;
  return urls[hash(buildingId) % urls.length];
}

export function getPnagarFacadeTexture(buildingId: string, category: string): THREE.Texture | null {
  const url = getPnagarFacadeUrl(buildingId, category);
  if (!url) return null;
  return loadTex(url, "facade");
}

/** Shared low-LOD atlas texture (residential mix) */
export function getPnagarLodTexture(): THREE.Texture | null {
  if (!manifest?.mapping) return null;
  const list = manifest.mapping.residential;
  const url = Array.isArray(list) && list.length ? list[0] : null;
  if (!url) return null;
  return loadTex(url, "facade");
}

export function getPnagarSharedTexture(
  kind: "asphalt" | "sidewalk" | "laterite" | "compound" | "roof"
): THREE.Texture | null {
  if (!manifest?.mapping) return null;
  const url = manifest.mapping[kind];
  if (typeof url !== "string") return null;
  const tex = loadTex(url, "tile");
  if (kind === "asphalt" || kind === "sidewalk" || kind === "laterite") {
    tex.repeat.set(6, 6);
  } else if (kind === "compound") {
    tex.repeat.set(2, 1);
  }
  return tex;
}

export function hasPnagarAssets(): boolean {
  return !!manifest?.assets?.length;
}

/** ExtrudeGeometry UV helper — each wall face gets the full 0..1 facade */
export const PNAGAR_WALL_UV = {
  generateTopUV(
    _geometry: THREE.ExtrudeGeometry,
    _vertices: number[],
    _indexA: number,
    _indexB: number,
    _indexC: number
  ) {
    return [new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), new THREE.Vector2(0.5, 1)];
  },
  generateSideWallUV(
    _geometry: THREE.ExtrudeGeometry,
    _vertices: number[],
    _indexA: number,
    _indexB: number,
    _indexC: number,
    _indexD: number
  ) {
    // Bottom-left, bottom-right, top-right, top-left of the wall quad
    return [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(1, 0),
      new THREE.Vector2(1, 1),
      new THREE.Vector2(0, 1),
    ];
  },
};
