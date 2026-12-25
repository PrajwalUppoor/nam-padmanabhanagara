import * as THREE from "three";

/** Vehicle files hold hundreds of parts and up to 4K pictures. Shown as they are, the game freezes for half a second.
 *  This makes one light copy per file, a little each frame, and hands it over only when the graphics card already has it. */
const MAX_PICTURE = 1024, BUDGET_MS = 3;
const MAPS = ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap", "alphaMap"] as const;
const done = new WeakMap<THREE.Object3D, Promise<THREE.Group>>();
let queue: Promise<unknown> = Promise.resolve();
const frame = () => new Promise<number>((r) => requestAnimationFrame(r));

let offscreen: THREE.WebGLRenderTarget | null = null;
/** Gets the graphics card ready for something before it is first shown. The world is drawn into an off-screen picture (see PostFX),
 *  and three.js makes different programs for that than for the screen, so the same kind of target must be set here. */
export function warm(what: THREE.Object3D, gl: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene) {
  offscreen ??= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const was = gl.getRenderTarget(); gl.setRenderTarget(offscreen);
  try { return gl.compileAsync(what, camera, scene); } finally { gl.setRenderTarget(was); }
}

export function easeIn(source: THREE.Object3D, gl: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene): Promise<THREE.Group> {
  let job = done.get(source);
  // One model at a time, so two cars turning up together do not double the work.
  if (!job) { job = queue.then(() => prepare(source, gl, camera, scene)); queue = job.catch(() => {}); done.set(source, job); }
  return job;
}

async function prepare(source: THREE.Object3D, gl: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene) {
  source.updateMatrixWorld(true);
  const inverse = source.matrixWorld.clone().invert(), parts = new Map<THREE.Material, THREE.Mesh[]>();
  source.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || !m.visible) return; const mat = Array.isArray(m.material) ? m.material[0] : m.material, l = parts.get(mat); if (l) l.push(m); else parts.set(mat, [m]); });
  const pictures = new Map<THREE.Texture, THREE.Texture>(), out = new THREE.Group();
  for (const [from, meshes] of parts) {
    const material = from.clone() as THREE.MeshStandardMaterial;
    for (const slot of MAPS) {
      const t = material[slot]; if (!t) continue;
      let small = pictures.get(t); if (!small) { small = await shrink(t); pictures.set(t, small); gl.initTexture(small); await frame(); }
      material[slot] = small;
    }
    const mesh = new THREE.Mesh(await merge(meshes, inverse), material); out.add(mesh); await frame();
  }
  await warm(out, gl, camera, scene);
  return out;
}

async function shrink(t: THREE.Texture) {
  const img = t.image as ImageBitmap | HTMLImageElement, big = Math.max(img?.width ?? 0, img?.height ?? 0); if (big <= MAX_PICTURE) return t;
  const k = MAX_PICTURE / big, small = t.clone();
  // Resized off the main thread. The source keeps its own picture: the player's car may be using it.
  small.source = new THREE.Source(await createImageBitmap(img, { resizeWidth: Math.max(1, Math.round(img.width * k)), resizeHeight: Math.max(1, Math.round(img.height * k)), resizeQuality: "high" }));
  small.needsUpdate = true; return small;
}

async function merge(meshes: THREE.Mesh[], inverse: THREE.Matrix4) {
  let verts = 0, count = 0; for (const m of meshes) { const n = m.geometry.attributes.position.count; verts += n; count += m.geometry.index?.count ?? n; }
  const position = new Float32Array(verts * 3), normal = new Float32Array(verts * 3), uv = new Float32Array(verts * 2), index = new Uint32Array(count);
  const tinted = meshes.some((m) => m.geometry.attributes.color), color = tinted ? new Float32Array(verts * 3).fill(1) : null;
  const v = new THREE.Vector3(), mat = new THREE.Matrix4(), nm = new THREE.Matrix3(); let at = 0, i = 0, start = performance.now();
  for (const m of meshes) {
    const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color;
    mat.multiplyMatrices(inverse, m.matrixWorld); nm.getNormalMatrix(mat); const flip = mat.determinant() < 0;
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k).applyMatrix4(mat).toArray(position, (at + k) * 3);
      if (n) v.fromBufferAttribute(n, k).applyMatrix3(nm).normalize().toArray(normal, (at + k) * 3);
      if (u) { uv[(at + k) * 2] = u.getX(k); uv[(at + k) * 2 + 1] = u.getY(k); }
      if (c && color) { color[(at + k) * 3] = c.getX(k); color[(at + k) * 3 + 1] = c.getY(k); color[(at + k) * 3 + 2] = c.getZ(k); }
      if ((k & 1023) === 1023 && performance.now() - start > BUDGET_MS) { await frame(); start = performance.now(); }
    }
    const total = g.index?.count ?? p.count;
    // A mirrored part needs its triangles turned round, or it shows inside out.
    for (let k = 0; k < total; k++) { const q = flip ? k - (k % 3) + [0, 2, 1][k % 3] : k; index[i++] = at + (g.index ? g.index.getX(q) : q); }
    at += p.count;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(position, 3)); g.setAttribute("normal", new THREE.BufferAttribute(normal, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); if (color) g.setAttribute("color", new THREE.BufferAttribute(color, 3));
  g.setIndex(new THREE.BufferAttribute(index, 1)); if (!meshes[0].geometry.attributes.normal) g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
