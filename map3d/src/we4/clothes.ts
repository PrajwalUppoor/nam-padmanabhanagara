import * as THREE from "three";

export type Robe = "saree" | "kurta" | "dhoti";
const lathe = (p: number[][], n: number) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), n);
/** Folds run round the cloth and deepen towards the feet; `front` gathers them into pleats at the front. */
function fold(g: THREE.BufferGeometry, top: number, count: number, depth: number, front: boolean) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(x, z), w = front ? Math.max(0.18, Math.exp(-a * a * 5)) : 1, k = 1 + Math.sin(a * count) * depth * w * Math.max(0, (top - p.getY(i)) / top); p.setX(i, x * k); p.setZ(i, z * k * 0.94); }
  g.computeVertexNormals(); return g;
}
/** A straight kurta: close to the body front and back, with a slit look where the sides hang. */
function slim(g: THREE.BufferGeometry) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), low = Math.min(1, Math.max(0, (1.1 - y) / 0.62)), a = Math.atan2(p.getX(i), p.getZ(i)); p.setX(i, p.getX(i) * (1 - low * 0.08)); p.setZ(i, p.getZ(i) * (0.84 - low * 0.1 + Math.sin(a * 9) * 0.05 * low)); }
  g.computeVertexNormals(); return g;
}
/** A flat band of cloth following a line over the body. */
function drape(line: number[][], half: number) {
  const curve = new THREE.CatmullRomCurve3(line.map((q) => new THREE.Vector3(q[0], q[1], q[2]))), n = 22, m = 4, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, c = curve.getPointAt(t), dir = curve.getTangentAt(t), out = new THREE.Vector3(c.x, 0, c.z).normalize(); if (c.y > 1.4) out.lerp(new THREE.Vector3(0, 1, 0), 0.8).normalize();
    const side = dir.clone().cross(out).normalize();
    for (let k = 0; k <= m; k++) { const u = (k / m - 0.5) * 2, q = c.clone().addScaledVector(side, u * half).addScaledVector(out, Math.sin(k * 2.2 + t * 3) * 0.007 - u * u * 0.012); pos.push(q.x, q.y, q.z); }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * (m + 1) + k; idx.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export type Cloth = { skirt: THREE.BufferGeometry; edge: THREE.BufferGeometry | null; top: THREE.BufferGeometry | null };
const made = new Map<Robe, Cloth>();
/** Shapes are built once and shared by everybody, cut for somebody 1.7 m tall. Never dispose them. */
export function clothFor(robe: Robe): Cloth {
  const known = made.get(robe); if (known) return known;
  const c: Cloth = robe === "saree" ? {
    skirt: fold(lathe([[0.15, 1.05], [0.178, 0.96], [0.2, 0.84], [0.198, 0.62], [0.205, 0.35], [0.225, 0.06]], 40), 1.05, 16, 0.07, true),
    edge: fold(lathe([[0.2125, 0.17], [0.227, 0.055]], 40), 1.05, 16, 0.07, true),
    top: drape([[-0.15, 0.98, 0.1], [-0.05, 1.12, 0.165], [0.07, 1.29, 0.16], [0.135, 1.405, 0.09], [0.145, 1.435, -0.01], [0.13, 1.35, -0.13], [0.11, 1.12, -0.165], [0.1, 0.88, -0.2], [0.1, 0.66, -0.225]], 0.085),
  } : robe === "kurta" ? { skirt: slim(lathe([[0.155, 1.1], [0.178, 0.97], [0.205, 0.83], [0.232, 0.6], [0.245, 0.48]], 28)), edge: null, top: null }
    : { skirt: fold(lathe([[0.15, 1.02], [0.19, 0.88], [0.2, 0.62], [0.205, 0.34], [0.215, 0.12]], 32), 1.02, 12, 0.06, true), edge: fold(lathe([[0.2135, 0.15], [0.217, 0.115]], 32), 1.02, 12, 0.06, true), top: null };
  made.set(robe, c); return c;
}
const dyes = new Map<string, THREE.MeshStandardMaterial>();
/** One material per colour, shared. */
export function dyeFor(color: string, gold = false) {
  const k = color + gold; let m = dyes.get(k); if (!m) dyes.set(k, (m = new THREE.MeshStandardMaterial({ color, roughness: gold ? 0.4 : 0.78, metalness: gold ? 0.3 : 0, side: THREE.DoubleSide }))); return m;
}
