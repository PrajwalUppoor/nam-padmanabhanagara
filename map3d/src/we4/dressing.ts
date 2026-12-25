import { seeded } from "./random.ts";
import { Mesher, type Chunk } from "./mesher.ts";
import type { City, Thing } from "./streetBuilder.ts";

export type CardChunk = { key: string; position: number[]; normal: number[]; uv: number[]; color: number[]; index: number[] };
/** wires: pairs of points. shadows: soft patches on the ground as x, z, half width, half length, yaw, leafy(1)/plain(0). */
export type Dressing = { props: Chunk[]; foliage: CardChunk[]; wires: number[]; shadows: number[]; things: Thing[] };
const SCOOTERS = [[0.75, 0.75, 0.78], [0.12, 0.12, 0.14], [0.5, 0.07, 0.07], [0.1, 0.2, 0.42], [0.7, 0.62, 0.42]];
const COVERS = [[0.78, 0.8, 0.86], [0.62, 0.62, 0.6], [0.16, 0.24, 0.5], [0.13, 0.17, 0.34], [0.72, 0.66, 0.55]];
const NEUTRAL = "wall_white";

export function meshThings(city: City, things: Thing[], base = 0): Dressing {
  const m = new Mesher(city.tex), cards = new Map<string, CardChunk>(), wires: number[] = [], shadows: number[] = [];
  for (const t of things) {
    m.at(t.x, t.z);
    const r = seeded(`t${t.seed}`), s = Math.sin(t.yaw), c = Math.cos(t.yaw);
    /** Local space: x right, y up, z forwards. */
    const w = (x: number, y: number, z: number) => [t.x + c * x + s * z, base + y, t.z - s * x + c * z];
    const face = (a: number[][], tint: number[], lo = 1, hi = 1, tex = NEUTRAL, uv = [0, 0.99, 1, 0.01]) => m.quad(a, uv, tex, lo, hi, tint);
    const tube = (a: number[], b: number[], ra: number, rb: number, n: number, tint: number[], tex = NEUTRAL, lo = 0.75) => {
      for (let i = 0; i < n; i++) {
        const p = (i / n) * Math.PI * 2, q = ((i + 1) / n) * Math.PI * 2, at = (o: number[], rad: number, g: number) => w(o[0] + Math.sin(g) * rad, o[1], o[2] + Math.cos(g) * rad);
        face([at(a, ra, p), at(a, ra, q), at(b, rb, q), at(b, rb, p)], tint, lo * (0.8 + 0.2 * Math.cos(p)), 1, tex, [i / n, 3, (i + 1) / n, 0]);
      }
    };
    /** Side outline (z, y) given a width: used for scooter panels and covered cars. */
    const slab = (line: number[][], half: (k: number) => number, tint: number[], sideTint = tint) => {
      const n = line.length;
      for (let k = 0; k < n; k++) {
        const [z0, y0] = line[k], [z1, y1] = line[(k + 1) % n], h0 = half(k), h1 = half((k + 1) % n);
        face([w(-h0, y0, z0), w(h0, y0, z0), w(h1, y1, z1), w(-h1, y1, z1)], tint, 0.95, 1);
      }
      const cz = line.reduce((q, p) => q + p[0], 0) / n, cy = line.reduce((q, p) => q + p[1], 0) / n, hm = Math.max(...line.map((_, k) => half(k)));
      for (let k = 0; k < n; k++) {
        const [z0, y0] = line[k], [z1, y1] = line[(k + 1) % n], h0 = half(k), h1 = half((k + 1) % n), mid0 = [(z0 + cz) / 2, (y0 + cy) / 2], mid1 = [(z1 + cz) / 2, (y1 + cy) / 2];
        for (const g of [1, -1]) {
          const a = w(g * h0, y0, z0), b = w(g * h1, y1, z1), d = w(g * hm, mid1[1], mid1[0]), e = w(g * hm, mid0[1], mid0[0]), o = w(g * hm, cy, cz);
          const lo = 0.6 + 0.35 * Math.min(1, Math.min(y0, y1));
          face(g > 0 ? [b, a, e, d] : [a, b, d, e], sideTint, lo, 0.92); face(g > 0 ? [d, e, o, o] : [e, d, o, o], sideTint, 0.92, 0.92);
        }
      }
    };
    if (t.kind === "tree") {
      const H = (3.1 + r() * 1.3) * t.size, lx = (r() - 0.5) * 1.1, lz = (r() - 0.5) * 1.1, top = [lx, H, lz], brown = [1.35, 1.2, 1.05];
      tube([0, -0.05, 0], [lx * 0.45, H * 0.5, lz * 0.45], 0.24 * t.size, 0.17 * t.size, 6, brown, "bark", 0.55); tube([lx * 0.45, H * 0.5, lz * 0.45], top, 0.17 * t.size, 0.12 * t.size, 6, brown, "bark", 0.9);
      const R = (2.1 + r() * 1.2) * t.size, key = `${Math.floor(t.x / 130)}_${Math.floor(t.z / 130)}`;
      let k = cards.get(key); if (!k) cards.set(key, (k = { key, position: [], normal: [], uv: [], color: [], index: [] }));
      for (let i = 0; i < 4; i++) { const a = i * 1.6 + r(); tube(top, [top[0] + Math.sin(a) * R * 0.7, H + 0.7 + r() * R * 0.7, top[2] + Math.cos(a) * R * 0.7], 0.1 * t.size, 0.04, 4, brown, "bark"); }
      const warm = r(), hue = [0.95 + warm * 0.35, 1.05 + warm * 0.12, 0.9 - warm * 0.15];
      for (let i = 0; i < 15; i++) {
        const a = i * 2.4 + r(), lift = r(), q = Math.sqrt((i + 0.5) / 15) * R, cx = top[0] + Math.sin(a) * q, cz = top[2] + Math.cos(a) * q, cy = H + 0.5 + lift * R * 0.95 * (1.1 - (q / R) * 0.55);
        const size = (1.15 + r() * 0.55) * t.size, ya = r() * Math.PI, tilt = (r() - 0.5) * 1.7, tile = Math.floor(r() * 4);
        const ux = Math.cos(ya) * size, uz = Math.sin(ya) * size, vx = -Math.sin(ya) * Math.sin(tilt) * size, vy = Math.cos(tilt) * size, vz = Math.cos(ya) * Math.sin(tilt) * size, b0 = k.position.length / 3;
        const nl = Math.hypot(cx - top[0], 1.4, cz - top[2]), light = 0.62 + 0.5 * lift;
        for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          k.position.push(...w(cx + ux * su + vx * sv, cy + vy * sv, cz + uz * su + vz * sv)); k.uv.push((tile + 0.5 + su * 0.49) / 4, 0.5 + sv * 0.49);
          const nx = (cx - top[0]) / nl, nz = (cz - top[2]) / nl; k.normal.push(c * nx + s * nz, 1.4 / nl, -s * nx + c * nz);
          const g = light * (sv > 0 ? 1.1 : 0.8); k.color.push(hue[0] * g, hue[1] * g, hue[2] * g);
        }
        k.index.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
      }
      shadows.push(t.x, t.z, R * 1.25, R * 1.25, r() * 6, 1);
      city.walls.addSegment({ x: t.x, z: t.z }, { x: t.x, z: t.z }, 0.25, base + H);
    } else if (t.kind === "pole") {
      const lean = (r() - 0.5) * 0.5, grey = [1, 0.98, 0.95]; tube([0, -0.1, 0], [lean, 7.6, 0], 0.15, 0.1, 6, grey, "wall_stain", 0.6);
      for (const y of [6.6, 7.2]) { const x = lean * (y / 7.6); face([w(x - 0.75, y, 0.07), w(x + 0.75, y, 0.07), w(x + 0.75, y + 0.1, 0.07), w(x - 0.75, y + 0.1, 0.07)], [0.4, 0.36, 0.32]); face([w(x + 0.75, y, -0.07), w(x - 0.75, y, -0.07), w(x - 0.75, y + 0.1, -0.07), w(x + 0.75, y + 0.1, -0.07)], [0.4, 0.36, 0.32]); }
      city.walls.addSegment({ x: t.x, z: t.z }, { x: t.x, z: t.z }, 0.15, base + 7);
      shadows.push(t.x, t.z, 0.45, 0.45, 0, 0);
    } else if (t.kind === "scooter") {
      const paint = SCOOTERS[t.seed % SCOOTERS.length].map((q) => q * 1.4), black = [0.12, 0.12, 0.13];
      for (const z of [-0.6, 0.62]) for (const g of [0.05, -0.05]) for (let i = 0; i < 8; i++) {
        const p = (i / 8) * 6.2832, q = ((i + 1) / 8) * 6.2832, R = 0.24, a = w(g, 0.24 + Math.cos(p) * R, z + Math.sin(p) * R), b = w(g, 0.24 + Math.cos(q) * R, z + Math.sin(q) * R), o = w(g, 0.24, z);
        face(g > 0 ? [b, a, o, o] : [a, b, o, o], [0.14, 0.14, 0.15]);
        if (g > 0) face([a, b, w(-g, 0.24 + Math.cos(q) * R, z + Math.sin(q) * R), w(-g, 0.24 + Math.cos(p) * R, z + Math.sin(p) * R)], black);
      }
      slab([[-0.95, 0.62], [-0.72, 0.36], [-0.2, 0.24], [0.02, 0.26], [0.02, 0.66], [-0.5, 0.76]], () => 0.16, paint); // body
      slab([[-0.86, 0.72], [-0.5, 0.74], [0.04, 0.66], [0.04, 0.78], [-0.45, 0.85], [-0.86, 0.83]], () => 0.14, black); // seat
      slab([[0.0, 0.2], [0.42, 0.2], [0.42, 0.28], [0.0, 0.28]], () => 0.17, black); // floorboard
      slab([[0.36, 0.24], [0.46, 0.24], [0.36, 0.95], [0.27, 0.95]], (k) => (k < 2 ? 0.2 : 0.13), paint); // shield
      slab([[0.36, 0.42], [0.9, 0.36], [0.82, 0.5], [0.42, 0.56]], () => 0.08, paint); // mudguard
      slab([[0.24, 0.92], [0.42, 0.94], [0.34, 1.06], [0.24, 1.04]], () => 0.11, paint); // head
      slab([[0.22, 0.99], [0.27, 0.99], [0.27, 1.03], [0.22, 1.03]], () => 0.33, black); // handlebar
      shadows.push(t.x, t.z, 0.4, 1.1, t.yaw, 0);
      city.walls.addSegment({ x: t.x + s * 0.7, z: t.z + c * 0.7 }, { x: t.x - s * 0.7, z: t.z - c * 0.7 }, 0.2, base + 1);
    } else if (t.kind === "car") {
      const tint = COVERS[t.seed % COVERS.length].map((q) => q * 1.25), j = () => (r() - 0.5) * 0.06;
      slab([[-1.85, 0.12], [1.85, 0.12], [1.88, 0.62 + j()], [1.7, 0.86 + j()], [0.95, 0.98 + j()], [0.4, 1.4 + j()], [-0.4, 1.47 + j()], [-1.2, 1.4 + j()], [-1.72, 0.98 + j()], [-1.9, 0.6]], (k) => (k < 2 ? 0.86 : k < 4 ? 0.74 : k === 4 || k === 8 ? 0.7 : 0.54), tint);
      shadows.push(t.x, t.z, 1.2, 2.3, t.yaw, 0);
      city.walls.addSegment({ x: t.x + s * 1.2, z: t.z + c * 1.2 }, { x: t.x - s * 1.2, z: t.z - c * 1.2 }, 0.78, base + 1.4);
    } else {
      const key = `${Math.floor(t.x / 130)}_${Math.floor(t.z / 130)}`; let k = cards.get(key); if (!k) cards.set(key, (k = { key, position: [], normal: [], uv: [], color: [], index: [] }));
      for (let i = 0; i < 2 + (t.seed % 2); i++) {
        const z = (i - 0.8) * 0.42, h = 0.24 + r() * 0.12, clay = [1.15, 0.52, 0.36], tile = Math.floor(r() * 4); tube([0, 0, z], [0, h, z], 0.11, 0.17, 7, clay, NEUTRAL, 0.6);
        for (const a of [r() * 3, r() * 3 + 1.5]) {
          const R = 0.26 + r() * 0.16, b0 = k.position.length / 3;
          for (const [su, sv] of [[-1, 0], [1, 0], [1, 2], [-1, 2]]) { k.position.push(...w(Math.cos(a) * R * su, h - 0.08 + sv * R, z + Math.sin(a) * R * su)); k.uv.push((tile + 0.5 + su * 0.45) / 4, 0.05 + sv * 0.45); k.normal.push(0, 1, 0); const g = sv ? 1.5 : 0.8; k.color.push(g, g * 1.1, g * 0.85); }
          k.index.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
        }
      }
      shadows.push(t.x, t.z, 0.35, 0.7, t.yaw, 0);
    }
  }
  for (const k of city.kerbs) {
    m.at(k.x, k.z); const s = Math.sin(k.yaw), c = Math.cos(k.yaw), h = k.h, a = k.w / 2, l = 0.5, w = (x: number, y: number, z: number) => [k.x + c * x + s * z, base + y, k.z - s * x + c * z], t = k.tint;
    m.quad([w(-a, h, l), w(a, h, l), w(a, h, -l), w(-a, h, -l)], [0, 0.9, 0.3, 0.1], NEUTRAL, 1, 1, t);
    m.quad([w(a, 0, l), w(a, 0, -l), w(a, h, -l), w(a, h, l)], [0, 0.9, 0.3, 0.1], NEUTRAL, 0.65, 0.95, t); m.quad([w(-a, 0, -l), w(-a, 0, l), w(-a, h, l), w(-a, h, -l)], [0, 0.9, 0.3, 0.1], NEUTRAL, 0.65, 0.95, t);
    if (k.end) for (const g of [1, -1]) m.quad([w(-a * g, 0, l * g), w(a * g, 0, l * g), w(a * g, h, l * g), w(-a * g, h, l * g)], [0, 0.9, 0.3, 0.1], NEUTRAL, 0.65, 0.95, t);
  }
  // Sagging wires between neighbouring poles.
  const poles = things.filter((t) => t.kind === "pole");
  poles.forEach((p, i) => {
    const near = poles.slice(i + 1).map((q) => ({ q, d: Math.hypot(q.x - p.x, q.z - p.z) })).filter((e) => e.d > 8 && e.d < 42).sort((a, b) => a.d - b.d).slice(0, 2);
    for (const { q, d } of near) for (const [o, y] of [[-0.6, 7.3], [0.6, 7.3], [-0.6, 6.7], [0.1, 6.2]]) for (let k = 0; k < 7; k++) for (const e of [k, k + 1]) {
      const f = e / 7, ox = Math.cos(p.yaw) * o, oz = -Math.sin(p.yaw) * o;
      wires.push(p.x + (q.x - p.x) * f + ox, base + y - Math.sin(f * Math.PI) * d * 0.03, p.z + (q.z - p.z) * f + oz);
    }
  });
  return { props: [...m.chunks.values()], foliage: [...cards.values()], wires, shadows, things };
}
