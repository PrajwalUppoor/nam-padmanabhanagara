import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { project } from "@/game/geo";
import { seeded } from "./random";

/** Street trees outside the finished streets: the same leaf pictures on cards, instead of green balls. */
let shared: { trunk: THREE.BufferGeometry; crown: THREE.BufferGeometry; bark: THREE.Material; leaves: THREE.MeshStandardMaterial } | null = null;
function parts() {
  if (shared) return shared; const r = seeded("leafy"), limbs: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.14, 0.27, 3.8, 7).translate(0, 1.9, 0)];
  for (let i = 0; i < 4; i++) limbs.push(new THREE.CylinderGeometry(0.04, 0.11, 2.4, 5).translate(0, 1.2, 0).rotateX(0.75).rotateY(i * 1.6 + r()).translate(0, 3.6, 0));
  const position: number[] = [], normal: number[] = [], uv: number[] = [], color: number[] = [], index: number[] = [], N = 30, R = 2.7;
  for (let i = 0; i < N; i++) {
    const a = i * 2.4 + r(), q = Math.sqrt((i + 0.5) / N) * R, lift = r(), cx = Math.sin(a) * q, cz = Math.cos(a) * q, cy = 4 + lift * R * Math.sqrt(Math.max(0.12, 1 - (q / R) ** 2 * 0.85)), s = 1.05 + r() * 0.5, ya = r() * 3.14, tilt = (r() - 0.5) * 1.7, tile = Math.floor(r() * 4), b = position.length / 3, l = Math.hypot(cx, 1.4, cz);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { position.push(cx + Math.cos(ya) * s * u - Math.sin(ya) * Math.sin(tilt) * s * v, cy + Math.cos(tilt) * s * v, cz + Math.sin(ya) * s * u + Math.cos(ya) * Math.sin(tilt) * s * v); normal.push(cx / l, 1.4 / l, cz / l); uv.push((tile + 0.5 + u * 0.49) / 4, 0.5 + v * 0.49); const g = (0.5 + 0.6 * lift) * (v > 0 ? 1.1 : 0.8); color.push(g, g * 1.06, g * 0.88); }
    index.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const crown = new THREE.BufferGeometry(), f = (x: number[], n: number) => new THREE.Float32BufferAttribute(x, n); crown.setAttribute("position", f(position, 3)); crown.setAttribute("normal", f(normal, 3)); crown.setAttribute("uv", f(uv, 2)); crown.setAttribute("color", f(color, 3)); crown.setIndex(index);
  const leaves = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, alphaTest: 0.5, color: "#47603a" });
  new THREE.TextureLoader().load("/we4/foliage.webp", (t) => { t.colorSpace = THREE.SRGBColorSpace; leaves.map = t; leaves.color.setRGB(1.7, 1.65, 1.35); leaves.needsUpdate = true; }, undefined, () => {});
  return (shared = { trunk: mergeGeometries(limbs)!, crown, bark: new THREE.MeshStandardMaterial({ color: "#6b5a48", roughness: 0.95 }), leaves });
}
export default function LeafyTrees({ trees }: { trees: { lat: number; lng: number }[] }) {
  const meshes = useMemo(() => {
    const p = parts(), o = new THREE.Object3D(), out = [new THREE.InstancedMesh(p.trunk, p.bark, trees.length), new THREE.InstancedMesh(p.crown, p.leaves, trees.length)];
    trees.forEach((t, i) => { const q = project(t.lat, t.lng), v = Math.abs(Math.sin(t.lat * 127.1 + t.lng * 311.7)); o.position.set(q.x, 0, -q.y); o.rotation.y = v * 6.28; o.scale.set(1 + v * 0.35, 0.95 + v * 0.4, 1 + v * 0.35); o.updateMatrix(); for (const m of out) m.setMatrixAt(i, o.matrix); });
    for (const m of out) { m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); } return out;
  }, [trees]);
  useEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes]);
  return <>{meshes.map((m, i) => <primitive key={i} object={m} />)}</>;
}
