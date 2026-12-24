import { ShapeUtils, Vector2 } from "three";
import { project } from "../game/geo.ts";
import { AREA, inKitBounds, isInWe4Area, onOpenPlot, parseGeometry, WE4_ROAD_IDS, type LatLng } from "./area.ts";
import { FLOOR_M, layoutFacade } from "./facade.ts";
import { pick, seeded } from "./random.ts";
import { insidePolygon, nearestOnSegment, WallIndex, type P } from "./walls.ts";

export type TextureInfo = { layers: { name: string; layer: number; m: number[]; color: string }[] };
export type Chunk = { key: string; position: number[]; normal: number[]; uv: number[]; layer: number[]; color: number[]; index: number[] };
export type Front = { a: P; r: P; n: P; w: number; gap: number; compound: number; id: string };
export type City = { houses: number; compounds: number; chunks: Chunk[]; walls: WallIndex; roads: RoadIndex; fronts: Front[]; ids: Set<string>; mesher: Mesher };
export type ThingKind = "tree" | "pole" | "scooter" | "car" | "pots";
/** clearance = metres from the nearest road's centre line to the object's near side. */
export type Thing = { kind: ThingKind; x: number; z: number; yaw: number; size: number; seed: number; clearance: number };

const CHUNK_M = 130;
const FOOT_ROADS = ["footway", "path", "steps", "cycleway", "pedestrian"];
export const toWorld = (p: LatLng): P => { const q = project(p.lat, p.lng); return { x: q.x, z: -q.y }; };

class RoadIndex {
  private cells = new Map<string, { a: P; b: P }[]>();
  add(a: P, b: P) {
    const pad = 20, C = 20;
    for (let cx = Math.floor((Math.min(a.x, b.x) - pad) / C); cx <= Math.floor((Math.max(a.x, b.x) + pad) / C); cx++)
      for (let cz = Math.floor((Math.min(a.z, b.z) - pad) / C); cz <= Math.floor((Math.max(a.z, b.z) + pad) / C); cz++) {
        const k = `${cx}_${cz}`, l = this.cells.get(k); if (l) l.push({ a, b }); else this.cells.set(k, [{ a, b }]);
      }
  }
  /** Map footprints sometimes overlap the tarmac: cut them back to `keep` metres from each centre line. */
  trim(pts: P[], keep: number): P[] {
    for (let pass = 0; pass < 8 && pts.length >= 3; pass++) {
      let worst = keep - 0.02, seg: { a: P; b: P } | null = null;
      const seen = new Set<{ a: P; b: P }>();
      for (const p of pts) for (const s of this.cells.get(`${Math.floor(p.x / 20)}_${Math.floor(p.z / 20)}`) ?? []) seen.add(s);
      for (const s of seen) {
        const L = Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z), n = Math.max(1, Math.ceil(L));
        let d = Infinity;
        for (let k = 0; k <= n; k++) {
          const x = s.a.x + ((s.b.x - s.a.x) * k) / n, z = s.a.z + ((s.b.z - s.a.z) * k) / n;
          if (insidePolygon(x, z, pts)) { d = 0; break; }
        }
        for (let i = 0; i < pts.length && d > 0; i++) {
          d = Math.min(d, nearestOnSegment(pts[i].x, pts[i].z, s.a, s.b).d);
          for (const e of [s.a, s.b]) d = Math.min(d, nearestOnSegment(e.x, e.z, pts[i], pts[(i + 1) % pts.length]).d);
        }
        if (d < worst) { worst = d; seg = s; }
      }
      if (!seg) break;
      const L = Math.hypot(seg.b.x - seg.a.x, seg.b.z - seg.a.z), nx = -(seg.b.z - seg.a.z) / L, nz = (seg.b.x - seg.a.x) / L, o = seg.a;
      const side = pts.reduce((t, p) => t + (p.x - o.x) * nx + (p.z - o.z) * nz, 0) >= 0 ? 1 : -1;
      const f = (p: P) => ((p.x - o.x) * nx + (p.z - o.z) * nz) * side - keep, next: P[] = [];
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length], fp = f(p), fq = f(q);
        if (fp >= 0) next.push(p);
        if (fp >= 0 !== fq >= 0) { const t = fp / (fp - fq); next.push({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }); }
      });
      pts = next.filter((p, i) => { const q = next[(i + 1) % next.length]; return Math.hypot(p.x - q.x, p.z - q.z) > 0.15; });
    }
    return pts;
  }
  /** Nearest road centre line within 20 m. */
  nearest(x: number, z: number) {
    let best = { x: 0, z: 0, d: Infinity };
    for (const s of this.cells.get(`${Math.floor(x / 20)}_${Math.floor(z / 20)}`) ?? []) {
      const q = nearestOnSegment(x, z, s.a, s.b); if (q.d < best.d) best = q;
    }
    return best;
  }
}

export class Mesher {
  chunks = new Map<string, Chunk>(); private c!: Chunk;
  private info = new Map<string, { layer: number; m: number[] }>();
  constructor(tex: TextureInfo) { for (const l of tex.layers) this.info.set(l.name, l); }
  at(x: number, z: number) {
    const key = `${Math.floor(x / CHUNK_M)}_${Math.floor(z / CHUNK_M)}`;
    let c = this.chunks.get(key);
    if (!c) this.chunks.set(key, (c = { key, position: [], normal: [], uv: [], layer: [], color: [], index: [] }));
    this.c = c;
  }
  size(tex: string) { return this.info.get(tex)!.m; }
  /** Corners go bottom-left, bottom-right, top-right, top-left as seen from the front. */
  quad(p: number[][], uv: number[], tex: string, lo: number, hi: number, tint: number[]) {
    const c = this.c, i = c.position.length / 3, [a, b, , d] = p;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map((q) => q / l);
    const layer = this.info.get(tex)!.layer, us = [uv[0], uv[2], uv[2], uv[0]], vs = [uv[1], uv[1], uv[3], uv[3]];
    for (let k = 0; k < 4; k++) {
      c.position.push(...p[k]); c.normal.push(...n); c.uv.push(us[k], vs[k]); c.layer.push(layer);
      const s = k < 2 ? lo : hi; c.color.push(tint[0] * s, tint[1] * s, tint[2] * s);
    }
    c.index.push(i, i + 1, i + 2); if (p[2] !== p[3]) c.index.push(i, i + 2, i + 3);
  }
  triangles(points: number[][], faces: number[][], tex: string, tint: number[]) {
    const c = this.c, i = c.position.length / 3, { layer, m } = this.info.get(tex)!;
    for (const p of points) { c.position.push(...p); c.normal.push(0, 1, 0); c.uv.push(p[0] / m[0], p[2] / m[1]); c.layer.push(layer); c.color.push(...tint); }
    for (const f of faces) {
      const [a, b, d] = f.map((k) => points[k]);
      const up = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]) > 0;
      c.index.push(i + f[0], i + (up ? f[1] : f[2]), i + (up ? f[2] : f[1]));
    }
  }
}

const WHITE = [1, 1, 1];
const FIT = [0.006, 0.994, 0.994, 0.006];

/** A flat drawing surface standing on the street: x runs right, y up, `out` towards the viewer. */
class Face {
  m: Mesher; o: P; r: P; n: P; base: number;
  constructor(m: Mesher, o: P, r: P, n: P, base = 0) { this.m = m; this.o = o; this.r = r; this.n = n; this.base = base; }
  p(x: number, y: number, out: number) { return [this.o.x + this.r.x * x + this.n.x * out, this.base + y, this.o.z + this.r.z * x + this.n.z * out]; }
  rect(x: number, y: number, w: number, h: number, out: number, tex: string, uv: number[], lo: number, hi: number, tint = WHITE) {
    this.m.quad([this.p(x, y, out), this.p(x + w, y, out), this.p(x + w, y + h, out), this.p(x, y + h, out)], uv, tex, lo, hi, tint);
  }
  photo(x: number, y: number, w: number, h: number, out: number, tex: string, light = 1, tint = WHITE) { this.rect(x, y, w, h, out, tex, FIT, light * 0.9, light, tint); }
  /** Repeating wall paint, dirtier near the ground and under the roof line. */
  paint(w: number, h: number, tex: string, tint: number[]) {
    const [mw, mh] = this.m.size(tex), bands = [[0, 0.8, 0.5, 0.9], [0.8, Math.max(0.9, h - 0.6), 0.9, 1], [Math.max(0.9, h - 0.6), h, 1, 0.78]];
    for (const [y0, y1, lo, hi] of bands) if (y1 - y0 > 0.01) this.rect(0, y0, w, y1 - y0, 0, tex, [0, -y0 / mh, w / mw, -y1 / mh], lo, hi, tint);
  }
  /** Box sticking out of the surface; `front` overrides the front face picture. */
  box(x: number, y: number, w: number, h: number, from: number, to: number, tex: string, tint: number[], light = 1, front?: string, back = false) {
    const d = to - from, [mw, mh] = this.m.size(tex), q = (a: number[][], ww: number, hh: number, lo: number, hi: number, t = tex, uv?: number[]) =>
      this.m.quad(a, uv ?? [0, 0, ww / mw, -hh / mh], t, lo * light, hi * light, t === tex ? tint : WHITE);
    const P = (a: number, b: number, c: number) => this.p(x + a, y + b, c);
    const [fw] = front ? this.m.size(front) : [1], fuv = front ? [0, 0.994, Math.max(1, Math.round(w / fw)), 0.006] : undefined;
    q([P(0, 0, to), P(w, 0, to), P(w, h, to), P(0, h, to)], w, h, 0.82, 1, front ?? tex, fuv);
    q([P(0, 0, from), P(0, 0, to), P(0, h, to), P(0, h, from)], d, h, 0.62, 0.82);
    q([P(w, 0, to), P(w, 0, from), P(w, h, from), P(w, h, to)], d, h, 0.62, 0.82);
    q([P(0, h, to), P(w, h, to), P(w, h, from), P(0, h, from)], w, d, 1, 0.9);
    if (y > 0.05) q([P(0, 0, from), P(w, 0, from), P(w, 0, to), P(0, 0, to)], w, d, 0.4, 0.5);
    if (back) q([P(w, 0, from), P(0, 0, from), P(0, h, from), P(w, h, from)], w, h, 0.6, 0.85);
  }
}

function footprint(raw: unknown): P[] {
  const pts: P[] = [];
  for (const g of parseGeometry(raw)) { const p = toWorld(g), q = pts[pts.length - 1]; if (!q || Math.hypot(p.x - q.x, p.z - q.z) > 0.15) pts.push(p); }
  while (pts.length > 1 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z) < 0.15) pts.pop();
  return pts;
}

/** Edges in drawing order: `r` runs left to right for somebody outside looking at the wall. */
function edges(pts: P[]) {
  return pts.map((a, i) => {
    let b = pts[(i + 1) % pts.length]; const w = Math.hypot(b.x - a.x, b.z - a.z);
    let r = { x: (b.x - a.x) / w, z: (b.z - a.z) / w }, n = { x: -r.z, z: r.x };
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    if (insidePolygon(mx + n.x * 0.05, mz + n.z * 0.05, pts)) { [a, b] = [b, a]; r = { x: -r.x, z: -r.z }; n = { x: -n.x, z: -n.z }; }
    return { a, r, n, w, mx, mz };
  });
}

const inMargin = (raw: unknown) => { const g = parseGeometry(raw)[0], e = 0.0004; return !!g && g.lat > AREA.south - e && g.lat < AREA.north + e && g.lng > AREA.west - e && g.lng < AREA.east + e; };

export function buildStreets(buildings: any[], roads: any[], tex: TextureInfo, options: { base?: number; isAuthored?: (id: string) => boolean } = {}): City {
  const base = options.base ?? 0, m = new Mesher(tex), walls = new WallIndex(), index = new RoadIndex(), ids = new Set<string>();
  for (const road of roads) {
    if (FOOT_ROADS.includes(road.road_type)) continue;
    const g = parseGeometry(road.geometry); if (!g.some((p) => isInWe4Area(p.lat, p.lng))) continue;
    const pts = g.map(toWorld); for (let i = 1; i < pts.length; i++) index.add(pts[i - 1], pts[i]);
  }
  const homes: { b: any; pts: P[]; levels: number }[] = [];
  for (const b of buildings) {
    if (!inMargin(b.geometry)) continue;
    let pts = footprint(b.geometry); if (pts.length < 3) continue;
    const r = seeded(`${b.id}:h`), given = Math.max(1, Math.min(7, Math.round(Number(b.levels) || 2)));
    // The map lists nearly every house as an estimated 3 floors; vary those so the skyline is not a flat line.
    const levels = b.height_source === "estimate" && given === 3 ? pick(r, [2, 2, 2, 3, 3, 3, 4]) : given;
    const inKit = inKitBounds(b.geometry);
    if (!inKit) continue;
    ids.add(String(b.id));
    if (onOpenPlot(b.geometry)) continue;
    pts = index.trim(pts, 3.4);
    if (pts.length < 3 || Math.abs(ShapeUtils.area(pts.map((p) => new Vector2(p.x, p.z)))) < 12) continue;
    walls.addPolygon(pts, base + levels * FLOOR_M + 1); 
    if (!options.isAuthored?.(String(b.id))) homes.push({ b, pts, levels });
  }

  const fronts: Front[] = []; let compounds = 0;
  for (const { b, pts, levels } of homes) {
    const id = String(b.id), r = seeded(`${id}:body`), es = edges(pts), H = levels * FLOOR_M;
    m.at(pts[0].x, pts[0].z);
    const shade = 0.88 + r() * 0.16, tint = [shade * (0.97 + r() * 0.06), shade, shade * (0.94 + r() * 0.08)];

    let front: (typeof es)[number] | null = null, gap = Infinity;
    for (const e of es) {
      if (e.w < 2) continue;
      const q = index.nearest(e.mx, e.mz); if (q.d > 17 || q.d >= gap) continue;
      const dx = (q.x - e.mx) / (q.d || 1), dz = (q.z - e.mz) / (q.d || 1); if (dx * e.n.x + dz * e.n.z < 0.6) continue;
      let open = true;
      for (let s = 0.5; s < q.d && open; s += 0.8) if (walls.resolve(e.mx + dx * s, e.mz + dz * s, 0.05)) open = false;
      if (open) { front = e; gap = q.d; }
    }

    let wallTex = "";
    for (const e of es) {
      const face = new Face(m, e.a, e.r, e.n, base);
      const pieces = layoutFacade({ id, widthM: Math.max(e.w, 0.5), levels });
      wallTex = pieces[0].tex; face.paint(e.w, H + 0.85, wallTex, tint);
      if (e !== front) {
        // Side and back walls: one plain window a floor, where there is room to see it.
        if (e.w > 4 && !walls.resolve(e.mx + e.n.x * 1.4, e.mz + e.n.z * 1.4, 0.05)) for (let f = 0; f < levels; f++) face.photo(e.w / 2 - 0.6, f * FLOOR_M + 1, 1.2, 1.2, 0.05, "win_white", 0.85);
        continue;
      }
      const reach = Math.max(0.3, Math.min(1.05, gap - 3.6));
      for (const p of pieces) {
        if (p.kind === "wall") continue;
        const under = pieces.some((q) => q.kind === "balcony" && q.y > p.y && q.y - p.y < FLOOR_M + 0.1 && p.x < q.x + q.w && p.x + p.w > q.x);
        if (p.kind === "balcony") {
          face.box(p.x, p.y - 0.14, p.w, 0.2, 0, reach + 0.06, wallTex, [0.85, 0.83, 0.8]);
          face.box(p.x, p.y + 0.06, p.w, p.h - 0.06, reach - 0.06, reach, wallTex, tint, 1, p.tex, true);
          for (const x of [p.x, p.x + p.w - 0.06]) face.box(x, p.y + 0.06, 0.06, p.h - 0.06, 0, reach - 0.06, wallTex, tint, 0.9);
          continue;
        }
        face.photo(p.x, p.y, p.w, p.h, 0.05, p.tex, under ? 0.68 : 1);
        if (p.kind === "window" && !under) face.box(p.x - 0.15, p.y + p.h + 0.08, p.w + 0.3, 0.09, 0, 0.45, wallTex, [0.8, 0.78, 0.76]);
      }
      // Floor line and roof edge.
      for (let f = 1; f <= levels; f++) face.box(0, f * FLOOR_M - 0.12, e.w, 0.14, 0, 0.09, wallTex, [0.72, 0.68, 0.66]);
    }

    const faces = ShapeUtils.triangulateShape(pts.map((p) => new Vector2(p.x, p.z)), []);
    m.triangles(pts.map((p) => [p.x, base + H, p.z]), faces, "wall_stain", [0.62, 0.6, 0.58]);
    const c = { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, z: pts.reduce((s, p) => s + p.z, 0) / pts.length };
    if (insidePolygon(c.x, c.z, pts)) {
      const e = es[0], roof = new Face(m, { x: c.x, z: c.z }, e.r, e.n, base + H);
      if (r() < 0.55 && Math.min(...es.map((q) => nearestOnSegment(c.x, c.z, q.a, { x: q.a.x + q.r.x * q.w, z: q.a.z + q.r.z * q.w }).d)) > 1.7) {
        roof.box(-1.2, 0, 2.4, 2.3, -1.2, 1.2, wallTex, tint, 1, undefined, true); // stair room
        roof.box(-0.55, 2.3, 1.1, 1.2, -0.55, 0.55, "wall_slate", [0.4, 0.4, 0.42], 1, undefined, true); // water tank
      }
    }

    if (!front) continue;
    const f: Front = { a: front.a, r: front.r, n: front.n, w: front.w, gap, compound: 0, id };
    fronts.push(f);
    // Compound wall and gate, only where the plot really leaves room before the footpath.
    let room = 3.2;
    for (let s = 0; s <= 1.001; s += 0.125) {
      const x = front.a.x + front.r.x * front.w * s, z = front.a.z + front.r.z * front.w * s;
      for (let d = 0; d <= 3.3; d += 0.3) if (index.nearest(x + front.n.x * d, z + front.n.z * d).d < 4.5) { room = Math.min(room, d - 0.3); break; }
    }
    if (room < 0.8 || front.w < 3) continue;
    const at = (x: number, d: number): P => ({ x: front!.a.x + front!.r.x * x + front!.n.x * d, z: front!.a.z + front!.r.z * x + front!.n.z * d });
    let free = true;
    for (let s = 0; s <= 1.001 && free; s += 0.1) for (const d of [room * 0.6, room]) { const p = at(front.w * s, d); if (walls.resolve(p.x, p.z, 0.05)) { free = false; break; } }
    if (!free) continue;
    f.compound = room; compounds++;
    const W = front.w, gw = Math.min(3.2, W * 0.55), gx = r() < 0.5 ? 0.3 : W - gw - 0.3;
    const gate = pick(r, ["gate_slat", "gate_jali", "gate_scroll", "gate_white", "gate_stud", "gate_pink"]), comp = pick(r, ["comp_cream", "comp_arch", "comp_blue", "comp_cream", "comp_wood"]);
    const o = at(0, room), wall = new Face(m, o, front.r, front.n, base), h = 1.35 + r() * 0.25;
    for (const [x0, x1] of [[0, gx - 0.28], [gx + gw + 0.28, W]]) if (x1 - x0 > 0.15) wall.box(x0, 0, x1 - x0, h, -0.16, 0, wallTex, tint, 1, x1 - x0 > 1.2 ? comp : undefined, true);
    for (const x of [Math.max(0, gx - 0.28), Math.min(W - 0.28, gx + gw)]) wall.box(x, 0, 0.28, h + 0.35, -0.24, 0.06, wallTex, tint, 1, undefined, true);
    wall.rect(gx, 0.08, gw, h + 0.15, -0.08, gate, FIT, 0.8, 1);
    m.quad([wall.p(gx + gw, 0.08, -0.09), wall.p(gx, 0.08, -0.09), wall.p(gx, h + 0.23, -0.09), wall.p(gx + gw, h + 0.23, -0.09)], FIT, gate, 0.6, 0.8, WHITE);
    walls.addSegment(at(0, room - 0.08), at(W, room - 0.08), 0.09, base + h);
    for (const x of [0.08, W - 0.08]) {
      const side = new Face(m, at(x, 0), front.n, { x: -front.r.x, z: -front.r.z }, base);
      side.box(0, 0, room - 0.1, h, -0.07, 0.07, wallTex, tint, 0.9, undefined, true);
      walls.addSegment(at(x, 0), at(x, room), 0.08, base + h);
    }
  }
  return { houses: homes.length, compounds, chunks: [...m.chunks.values()], walls, roads: index, fronts, ids, mesher: m };
}

const RADIUS: Record<ThingKind, number> = { tree: 0.25, pole: 0.16, scooter: 0.38, car: 0.85, pots: 0.22 };
const HALF_LENGTH: Record<ThingKind, number> = { tree: 0, pole: 0, scooter: 0.7, car: 1.9, pots: 0.4 };

export function dressRoads(roads: any[], city: City): Thing[] {
  const out: Thing[] = [];
  const put = (kind: ThingKind, x: number, z: number, yaw: number, size: number, seed: number) => {
    const half = HALF_LENGTH[kind], rad = RADIUS[kind]; let clearance = Infinity;
    // Checked at both ends as well as the middle, so nothing pokes into the road or a wall.
    for (const s of half ? [-1, 0, 1] : [0]) {
      const px = x + Math.sin(yaw) * half * s, pz = z + Math.cos(yaw) * half * s;
      if (city.walls.resolve(px, pz, rad)) return false;
      clearance = Math.min(clearance, city.roads.nearest(px, pz).d - rad);
    }
    if (clearance < 2.75) return false;
    if (out.some((t) => Math.hypot(t.x - x, t.z - z) < half + HALF_LENGTH[t.kind] + rad + RADIUS[t.kind] + 0.3)) return false;
    out.push({ kind, x, z, yaw, size, seed, clearance }); return true;
  };
  for (const road of roads) {
    if (FOOT_ROADS.includes(road.road_type)) continue;
    const g = parseGeometry(road.geometry); if (!g.some((p) => isInWe4Area(p.lat, p.lng))) continue;
    const pts = g.map(toWorld), r = seeded(`${road.id}:dress`), leafy = WE4_ROAD_IDS.includes(String(road.id)) ? 0.8 : 0.5;
    let along = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.z - a.z); if (L < 0.5) continue;
      const tx = (b.x - a.x) / L, tz = (b.z - a.z) / L, yaw = Math.atan2(tx, tz);
      for (let d = 1; d < L; d += 2.4, along++) {
        const side = r() < 0.5 ? -1 : 1, seed = Math.floor(r() * 1e6), roll = r();
        const kind: ThingKind = along % 13 === 0 ? "pole" : along % 4 === 1 && roll < leafy ? "tree" : roll < 0.15 ? "scooter" : roll < 0.24 ? "car" : roll < 0.5 ? "pots" : "tree";
        if (kind === "tree" && along % 4 !== 1) continue;
        const start = 2.8 + RADIUS[kind];
        for (const s of [side, -side]) {
          let done = false;
          for (const off of [start + r() * 0.5, start]) {
            const x = a.x + tx * d - tz * off * s, z = a.z + tz * d + tx * off * s;
            if (!isInside(x, z)) continue;
            if ((done = put(kind, x, z, kind === "scooter" ? yaw + (r() - 0.5) * 0.5 : yaw + (r() < 0.5 ? Math.PI : 0), 0.85 + r() * 0.4, seed))) break;
          }
          if (done) break;
        }
      }
    }
  }
  return out;
}
const lo = toWorld({ lat: AREA.south, lng: AREA.west }), hi = toWorld({ lat: AREA.north, lng: AREA.east });
function isInside(x: number, z: number) { return x > lo.x && x < hi.x && z < lo.z && z > hi.z; }
export type { RoadIndex };
