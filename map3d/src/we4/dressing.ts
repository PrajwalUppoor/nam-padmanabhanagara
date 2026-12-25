import { seeded } from "./random.ts";
import { Mesher, type Chunk } from "./mesher.ts";
import type { City, Thing } from "./streetBuilder.ts";

export type CardChunk = { key: string; position: number[]; normal: number[]; uv: number[]; color: number[]; index: number[]; /** Per corner: 0 leaf only, 1 pink, 2 gold in blossom season. */ bloom: number[] };
/** wires: pairs of points. shadows: soft patches on the ground as x, z, half width, half length, yaw, leafy(1)/plain(0). */
export type Lamp = { x: number; y: number; z: number };
export type Dressing = { lamps: Lamp[]; props: Chunk[]; foliage: CardChunk[]; wires: number[]; shadows: number[]; things: Thing[] };
const NEUTRAL = "wall_white";

export type Parked = "car" | "auto" | "scooter";
/** What stands here as a real vehicle (drawn by ParkedVehicles). */
export const parkedAs = (t: Pick<Thing, "kind" | "seed">): Parked | null => (t.kind === "scooter" ? "scooter" : t.kind !== "car" ? null : t.seed % 5 === 0 ? "auto" : "car");

export function meshThings(city: City, things: Thing[], base = 0): Dressing {
  const m = new Mesher(city.tex), cards = new Map<string, CardChunk>(), wires: number[] = [], shadows: number[] = [], lamps: Lamp[] = [];
  for (const t of things) {
    m.at(t.x, t.z);
    const r = seeded(`t${t.seed}`), s = Math.sin(t.yaw), c = Math.cos(t.yaw);
    /** Local space: x right, y up, z forwards. */
    const w = (x: number, y: number, z: number): [number, number, number] => [t.x + c * x + s * z, base + y, t.z - s * x + c * z];
    const face = (a: number[][], tint: number[], lo = 1, hi = 1, tex = NEUTRAL, uv = [0, 0.99, 1, 0.01]) => m.quad(a, uv, tex, lo, hi, tint);
    const tube = (a: number[], b: number[], ra: number, rb: number, n: number, tint: number[], tex = NEUTRAL, lo = 0.75) => {
      for (let i = 0; i < n; i++) {
        const p = (i / n) * Math.PI * 2, q = ((i + 1) / n) * Math.PI * 2, at = (o: number[], rad: number, g: number) => w(o[0] + Math.sin(g) * rad, o[1], o[2] + Math.cos(g) * rad);
        face([at(a, ra, p), at(a, ra, q), at(b, rb, q), at(b, rb, p)], tint, lo * (0.8 + 0.2 * Math.cos(p)), 1, tex, [i / n, 3, (i + 1) / n, 0]);
      }
    };
    if (t.kind === "tree") {
      const H = (3.1 + r() * 1.3) * t.size, lx = (r() - 0.5) * 1.1, lz = (r() - 0.5) * 1.1, top = [lx, H, lz], brown = [1.35, 1.2, 1.05];
      tube([0, -0.05, 0], [lx * 0.45, H * 0.5, lz * 0.45], 0.24 * t.size, 0.17 * t.size, 6, brown, "bark", 0.55); tube([lx * 0.45, H * 0.5, lz * 0.45], top, 0.17 * t.size, 0.12 * t.size, 6, brown, "bark", 0.9);
      const R = (2.1 + r() * 1.2) * t.size, key = `${Math.floor(t.x / 130)}_${Math.floor(t.z / 130)}`;
      let k = cards.get(key); if (!k) cards.set(key, (k = { key, position: [], normal: [], uv: [], color: [], index: [], bloom: [] }));
      for (let i = 0; i < 4; i++) { const a = i * 1.6 + r(); tube(top, [top[0] + Math.sin(a) * R * 0.7, H + 0.7 + r() * R * 0.7, top[2] + Math.cos(a) * R * 0.7], 0.1 * t.size, 0.04, 4, brown, "bark"); }
      const warm = r(), hue = [0.95 + warm * 0.35, 1.05 + warm * 0.12, 0.9 - warm * 0.15];
      const CARDS = 26;
      for (let i = 0; i < CARDS; i++) {
        const a = i * 2.4 + r(), lift = r(), q = Math.sqrt((i + 0.5) / CARDS) * R, cx = top[0] + Math.sin(a) * q, cz = top[2] + Math.cos(a) * q, cy = H + 0.35 + lift * R * 1.05 * Math.sqrt(Math.max(0.12, 1 - (q / R) ** 2 * 0.85));
        const size = (0.95 + r() * 0.5) * t.size, ya = r() * Math.PI, tilt = (r() - 0.5) * 1.7, tile = Math.floor(r() * 4);
        const ux = Math.cos(ya) * size, uz = Math.sin(ya) * size, vx = -Math.sin(ya) * Math.sin(tilt) * size, vy = Math.cos(tilt) * size, vz = Math.cos(ya) * Math.sin(tilt) * size, b0 = k.position.length / 3;
        const nl = Math.hypot(cx - top[0], 1.4, cz - top[2]), light = 0.5 + 0.55 * lift + 0.1 * (q / R);
        for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          k.position.push(...w(cx + ux * su + vx * sv, cy + vy * sv, cz + uz * su + vz * sv)); k.uv.push((tile + 0.5 + su * 0.49) / 4, 0.5 + sv * 0.49);
          const nx = (cx - top[0]) / nl, nz = (cz - top[2]) / nl; k.normal.push(c * nx + s * nz, 1.4 / nl, -s * nx + c * nz);
          const g = light * (sv > 0 ? 1.1 : 0.8); k.color.push(hue[0] * g, hue[1] * g, hue[2] * g); k.bloom.push(t.bloom ?? 0);
        }
        k.index.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
      }
      shadows.push(t.x, t.z, R * 1.25, R * 1.25, r() * 6, 1);
      city.walls.addSegment({ x: t.x, z: t.z }, { x: t.x, z: t.z }, 0.25, base + H);
    } else if (t.kind === "pole") {
      const lean = (r() - 0.5) * 0.5, grey = [1, 0.98, 0.95]; tube([0, -0.1, 0], [lean, 7.6, 0], 0.15, 0.1, 6, grey, "wall_stain", 0.6);
      for (const y of [6.6, 7.2]) { const x = lean * (y / 7.6); face([w(x - 0.75, y, 0.07), w(x + 0.75, y, 0.07), w(x + 0.75, y + 0.1, 0.07), w(x - 0.75, y + 0.1, 0.07)], [0.4, 0.36, 0.32]); face([w(x + 0.75, y, -0.07), w(x - 0.75, y, -0.07), w(x - 0.75, y + 0.1, -0.07), w(x + 0.75, y + 0.1, -0.07)], [0.4, 0.36, 0.32]); }
      if (t.seed % 3 === 0) {
        // The grey meter box and loops of spare cable found on so many poles.
        const x = lean * 0.2, g = [0.62, 0.64, 0.64], b = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number) => { const q = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; q.forEach(([ax, az], i) => { const [bx, bz] = q[(i + 1) % 4]; face([w(ax, y0, az), w(bx, y0, bz), w(bx, y1, bz), w(ax, y1, az)], g, 0.7, 1); }); face([w(x0, y1, z1), w(x1, y1, z1), w(x1, y1, z0), w(x0, y1, z0)], g); };
        b(x - 0.24, x + 0.24, 0.13, 0.36, 1.35, 1.95); for (let i = 0; i < 3; i++) tube([x - 0.05 + i * 0.05, 4.1 - i * 0.22, 0.16], [x + 0.05 - i * 0.05, 4.75 + i * 0.12, 0.19], 0.05, 0.05, 5, [0.1, 0.1, 0.11]);
      }
      if (t.seed % 5 < 3) {
        const q = city.roads.nearest(t.x, t.z), L = Math.hypot(q.x - t.x, q.z - t.z) || 1, dx = (q.x - t.x) / L, dz = (q.z - t.z) / L, lx = c * dx - s * dz, lz = s * dx + c * dz, x0 = lean * 0.78, iron = [0.42, 0.44, 0.45];
        const arm = (d: number, y: number) => [x0 + lx * d, y, lz * d]; tube(arm(0, 5.7), arm(0.8, 6.35), 0.035, 0.03, 5, iron); tube(arm(0.8, 6.35), arm(1.75, 6.45), 0.03, 0.028, 5, iron); tube(arm(1.6, 6.45), arm(2.25, 6.42), 0.1, 0.07, 6, [0.5, 0.52, 0.53]);
        tube([x0 - 0.02, 5.6, 0], [x0 + 0.01, 5.82, 0], 0.15, 0.15, 6, iron); const [x, y, z] = w(...(arm(1.93, 6.36) as [number, number, number])); lamps.push({ x, y, z });
      }
      city.walls.addSegment({ x: t.x, z: t.z }, { x: t.x, z: t.z }, 0.15, base + 7);
      shadows.push(t.x, t.z, 0.45, 0.45, 0, 0);
    } else if (t.kind === "scooter") {
      shadows.push(t.x, t.z, 0.4, 1.1, t.yaw, 0);
      city.walls.addSegment({ x: t.x + s * 0.7, z: t.z + c * 0.7 }, { x: t.x - s * 0.7, z: t.z - c * 0.7 }, 0.2, base + 1);
    } else if (t.kind === "car") {
      shadows.push(t.x, t.z, 1.2, 2.3, t.yaw, 0);
      city.walls.addSegment({ x: t.x + s * 1.2, z: t.z + c * 1.2 }, { x: t.x - s * 1.2, z: t.z - c * 1.2 }, 0.78, base + 1.4);
    } else {
      const key = `${Math.floor(t.x / 130)}_${Math.floor(t.z / 130)}`; let k = cards.get(key); if (!k) cards.set(key, (k = { key, position: [], normal: [], uv: [], color: [], index: [], bloom: [] }));
      for (let i = 0; i < 2 + (t.seed % 2); i++) {
        const z = (i - 0.8) * 0.42, h = 0.24 + r() * 0.12, clay = [1.15, 0.52, 0.36], tile = Math.floor(r() * 4); tube([0, 0, z], [0, h, z], 0.11, 0.17, 7, clay, NEUTRAL, 0.6);
        for (const a of [r() * 3, r() * 3 + 1.5]) {
          const R = 0.26 + r() * 0.16, b0 = k.position.length / 3;
          for (const [su, sv] of [[-1, 0], [1, 0], [1, 2], [-1, 2]]) { k.position.push(...w(Math.cos(a) * R * su, h - 0.08 + sv * R, z + Math.sin(a) * R * su)); k.uv.push((tile + 0.5 + su * 0.45) / 4, 0.05 + sv * 0.45); k.normal.push(0, 1, 0); const g = sv ? 1.5 : 0.8; k.color.push(g, g * 1.1, g * 0.85); k.bloom.push(0); }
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
    // Granite slabs behind the kerb: the footpath, every stone a little different.
    if (k.path) { const r = seeded(`${Math.round(k.x * 9)}:${Math.round(k.z * 9)}`), o = k.path, x0 = o > 0 ? a : -a - 1.5, x1 = o > 0 ? a + 1.5 : -a; for (const [z0, z1] of [[-l, 0], [0, l]]) for (const [q0, q1] of [[x0, (x0 + x1) / 2], [(x0 + x1) / 2, x1]]) { const y = 0.055 + r() * 0.012, g = 0.5 + r() * 0.2, e = 0.012; m.quad([w(q0 + e, y, z1 - e), w(q1 - e, y, z1 - e), w(q1 - e, y, z0 + e), w(q0 + e, y, z0 + e)], [0, 0.9, 0.3, 0.1], "wall_stain", 1, 1, [g * 1.02, g, g * 0.97]); } }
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
  return { lamps, props: [...m.chunks.values()], foliage: [...cards.values()], wires, shadows, things };
}
