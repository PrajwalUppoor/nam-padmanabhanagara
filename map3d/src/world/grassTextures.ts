import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";

/**
 * Grass / flower textures for parks.
 * Drop exports from Unity "Grass Flowers Pack Free" into:
 *   map3d/public/textures/nature/grass/
 * See README in that folder. Until then we use a procedural turf fallback.
 *
 * Pack: https://assetstore.unity.com/packages/2d/textures-materials/nature/grass-flowers-pack-free-138810
 */

export const GRASS_PUBLIC_DIR = "/textures/nature/grass";

/** Expected filenames after exporting from the Unity pack (rename to match). */
export const GRASS_PACK_FILES = {
  // Poly Haven "leafy_grass" (CC0), packed by scripts/we4/build_surfaces.py
  diffuse: "/we4/grass.webp",
  normal: "/we4/grass_normal.webp",
  rough: `${GRASS_PUBLIC_DIR}/grass_roughness.png`,
  flowerAtlas: `${GRASS_PUBLIC_DIR}/flowers_atlas.png`,
  manifest: `${GRASS_PUBLIC_DIR}/manifest.json`,
} as const;

function makeProceduralGrassTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, "#3f6212");
  g.addColorStop(0.45, "#4d7c0f");
  g.addColorStop(1, "#365314");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const h = 2 + Math.random() * 5;
    ctx.strokeStyle = Math.random() > 0.5 ? "#65a30d" : "#166534";
    ctx.globalAlpha = 0.35 + Math.random() * 0.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 2, y - h);
    ctx.stroke();
  }
  // tiny flower dots
  for (let i = 0; i < 40; i++) {
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = ["#fce7f3", "#fef08a", "#e0e7ff"][i % 3];
    ctx.beginPath();
    ctx.arc(Math.random() * size, Math.random() * size, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function loadTexture(url: string): Promise<THREE.Texture | null> {
  return new Promise((resolve) => {
    const loader = new THREE.TextureLoader();
    loader.load(
      url,
      (tex) => {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        resolve(tex);
      },
      undefined,
      () => resolve(null)
    );
  });
}

export type GrassTextures = {
  map: THREE.Texture;
  normalMap?: THREE.Texture | null;
  source: "unity-pack" | "procedural";
  flowerAtlas?: THREE.Texture | null;
};

let cached: Promise<GrassTextures> | null = null;

export function loadGrassTextures(): Promise<GrassTextures> {
  if (!cached) {
    cached = (async () => {
      const [diffuse, normal, flowers] = await Promise.all([
        loadTexture(GRASS_PACK_FILES.diffuse),
        loadTexture(GRASS_PACK_FILES.normal),
        loadTexture(GRASS_PACK_FILES.flowerAtlas),
      ]);
      if (diffuse) {
        diffuse.repeat.set(6, 6);
        if (normal) normal.repeat.set(6, 6);
        return {
          map: diffuse,
          normalMap: normal,
          flowerAtlas: flowers,
          source: "unity-pack",
        };
      }
      const procedural = makeProceduralGrassTexture();
      procedural.repeat.set(8, 8);
      return { map: procedural, normalMap: null, flowerAtlas: null, source: "procedural" };
    })();
  }
  return cached;
}

export function useGrassTextures(): GrassTextures | null {
  const [tex, setTex] = useState<GrassTextures | null>(null);
  useEffect(() => {
    let alive = true;
    loadGrassTextures().then((t) => {
      if (alive) setTex(t);
    });
    return () => {
      alive = false;
    };
  }, []);
  return tex;
}
