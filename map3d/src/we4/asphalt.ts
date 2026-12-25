import * as THREE from "three";

/** Scanned asphalt (Poly Haven asphalt_02, CC0) with relief and roughness. Keeps the drawn asphalt until it has loaded. */
export function dressAsphalt(tileM: number, base: THREE.MeshStandardMaterialParameters) {
  const mat = new THREE.MeshStandardMaterial(base), loader = new THREE.TextureLoader(), repeat = tileM / 3;
  const load = (url: string, srgb: boolean) => loader.loadAsync(url).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; });
  Promise.all([load("/we4/asphalt.webp", true), load("/we4/asphalt_normal.webp", false), load("/we4/asphalt_arm.webp", false)])
    .then(([map, normalMap, roughnessMap]) => { Object.assign(mat, { map, normalMap, roughnessMap, roughness: 1 }); mat.color.set("#c9c4bd"); mat.normalScale.set(1.2, 1.2); mat.needsUpdate = true; })
    .catch(() => console.warn("Asphalt scan not loaded, keeping the drawn one."));
  return mat;
}
