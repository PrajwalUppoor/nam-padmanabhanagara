import { ShapeUtils, Vector2 } from "three";
import { project } from "../game/geo.ts";
import { roadCarriagewayWidth } from "../game/roadWidth.ts";
import { onForecourt } from "./bunk.ts";
import { AREA, inKitBounds, isInWe4Area, onOpenPlot, PARKS, parseGeometry, WE4_ROAD_IDS, type LatLng } from "./area.ts";
import { FLOOR_M, layoutFacade } from "./facade.ts";
import { pick, seeded } from "./random.ts";
import { Face, FIT, Mesher, WHITE, type Chunk, type TextureInfo } from "./mesher.ts";
import { PLACES, type Place } from "./places.ts";
import { FRONTS, type Glass } from "./fronts.ts";
import { carve, findRoom, furnish, isOpenHome, type Room, type Sign } from "./rooms.ts";
import { insidePolygon, nearestOnSegment, WallIndex, type P, type Wall } from "./walls.ts";

export type Front = { a: P; r: P; n: P; w: number; gap: number; compound: number; id: string };
export type City = { /** Sheets of real glass on the hand-drawn fronts. */ glass: Glass[]; houses: number; compounds: number; chunks: Chunk[]; walls: WallIndex; roads: RoadIndex; fronts: Front[]; ids: Set<string>; tex: TextureInfo; rooms: Room[]; /** Ground outline of every house, after trimming. */ outlines: { id: string; pts: P[] }[]; signs: Sign[]; openGates: number; kerbs: Kerb[] };
/** One metre of painted kerb or road divider. */
export type Kerb = { x: number; z: number; yaw: number; w: number; h: number; tint: number[]; end: boolean; /** Which side the footpath is on, in the kerb's own space. */ path?: 1 | -1 };
export type { TextureInfo, Chunk };
export type ThingKind = "tree" | "pole" | "scooter" | "car" | "pots";
/** clearance = metres from the nearest road's centre line to the object's near side. */
export type Thing = { kind: ThingKind; x: number; z: number; yaw: number; size: number; seed: number; clearance: number; /** Pink trumpet (1) or golden trumpet (2) tree: flowers in the blossom season. */ bloom?: 1 | 2 };

export const FOOT_ROADS = ["footway", "path", "steps", "cycleway", "pedestrian"];
export const toWorld = (p: LatLng): P => { const q = project(p.lat, p.lng); return { x: q.x, z: -q.y }; };

export class RoadIndex {
  private cells = new Map<string, { a: P; b: P; half: number }[]>();
  add(a: P, b: P, half = 2.75) {
    const pad = 20 + half, C = 20;
    for (let cx = Math.floor((Math.min(a.x, b.x) - pad) / C); cx <= Math.floor((Math.max(a.x, b.x) + pad) / C); cx++)
      for (let cz = Math.floor((Math.min(a.z, b.z) - pad) / C); cz <= Math.floor((Math.max(a.z, b.z) + pad) / C); cz++) {
        const k = `${cx}_${cz}`, l = this.cells.get(k); if (l) l.push({ a, b, half }); else this.cells.set(k, [{ a, b, half }]);
      }
  }
  /** Map footprints sometimes overlap the tarmac: cut them back from each road, `lane` metres from its centre or a footpath's width from its edge. */
  trim(pts: P[], lane: number): P[] {
    for (let pass = 0; pass < 20 && pts.length >= 3; pass++) {
      let worst = -0.02, seg: { a: P; b: P; half: number } | null = null;
      const seen = new Set<{ a: P; b: P; half: number }>();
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
        d -= Math.max(lane, s.half + 0.9);
        if (d < worst) { worst = d; seg = s; }
      }
      if (!seg) break;
      const keep = Math.max(lane, seg.half + 0.9), L = Math.hypot(seg.b.x - seg.a.x, seg.b.z - seg.a.z), nx = -(seg.b.z - seg.a.z) / L, nz = (seg.b.x - seg.a.x) / L, o = seg.a;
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
  /** Metres from the edge of the tarmac; negative means standing on it. */
  edge(x: number, z: number) {
    let best = Infinity;
    for (const s of this.cells.get(`${Math.floor(x / 20)}_${Math.floor(z / 20)}`) ?? []) best = Math.min(best, nearestOnSegment(x, z, s.a, s.b).d - s.half);
    return best;
  }
  /** The road whose tarmac is closest. `gap` is the distance as if every road were an ordinary 5.5 m lane, so a wide road leaves the same room at the door. */
  nearest(x: number, z: number) {
    let best = { x: 0, z: 0, d: Infinity, half: 2.75, gap: Infinity };
    for (const s of this.cells.get(`${Math.floor(x / 20)}_${Math.floor(z / 20)}`) ?? []) {
      const q = nearestOnSegment(x, z, s.a, s.b); const gap = q.d - Math.max(0, s.half - 2.75); if (gap < best.gap) best = { ...q, half: s.half, gap };
    }
    return best;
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

export function buildStreets(buildings: any[], roads: any[], tex: TextureInfo, options: { base?: number; isAuthored?: (id: string) => boolean; /** Build exactly the buildings given, wherever they are: the streets past the finished area, without rooms to enter. */ anywhere?: boolean } = {}): City {
  const base = options.base ?? 0, m = new Mesher(tex), walls = new WallIndex(), index = new RoadIndex(), ids = new Set<string>();
  for (const road of roads) {
    if (FOOT_ROADS.includes(road.road_type)) continue;
    // Roads just past the edge count too: the last houses must not stand in them.
    const pts = parseGeometry(road.geometry).map(toWorld); for (let i = 1; i < pts.length; i++) if (options.anywhere || (Math.max(pts[i - 1].x, pts[i].x) > lo.x - 60 && Math.min(pts[i - 1].x, pts[i].x) < hi.x + 60 && Math.max(pts[i - 1].z, pts[i].z) > hi.z - 60 && Math.min(pts[i - 1].z, pts[i].z) < lo.z + 60)) index.add(pts[i - 1], pts[i], roadCarriagewayWidth(road) / 2);
  }
  const homes: { b: any; pts: P[]; levels: number; solid: Wall }[] = [];
  for (const b of buildings) {
    if (!options.anywhere && !inMargin(b.geometry)) continue;
    let pts = footprint(b.geometry); if (pts.length < 3) continue;
    const r = seeded(`${b.id}:h`), given = Math.max(1, Math.min(options.anywhere ? 24 : 7, Math.round(Number(b.levels) || 2)));
    // The map lists nearly every house as an estimated 3 floors; vary those so the skyline is not a flat line.
    const named = options.anywhere ? undefined : PLACES.find((p) => p.buildingId === String(b.id)), drawn = named && FRONTS[named.id];
    const levels = drawn ? drawn.floors : b.height_source === "estimate" && given === 3 ? pick(r, [2, 2, 2, 3, 3, 3, 4]) : given;
    const inKit = options.anywhere || inKitBounds(b.geometry);
    if (!inKit) continue;
    ids.add(String(b.id));
    if (onOpenPlot(b.geometry)) continue;
    pts = index.trim(pts, 3.4);
    if (pts.length < 3 || Math.abs(ShapeUtils.area(pts.map((p) => new Vector2(p.x, p.z)))) < 12) continue;
    const solid = walls.addPolygon(pts, base + levels * FLOOR_M + 1);
    if (!options.isAuthored?.(String(b.id))) homes.push({ b, pts, levels, solid });
  }

  const fronts: Front[] = [], rooms: Room[] = [], signs: Sign[] = [], glass: Glass[] = []; let compounds = 0, openGates = 0;
  const ways: { a: P; b: P; id: string }[] = [];
  const carved: { solid: Wall; pts: P[] }[] = [];
  for (const { b, pts, levels, solid } of homes) {
    const id = String(b.id), place = options.anywhere ? undefined : PLACES.find((p) => p.buildingId === id), r = seeded(`${id}:body`), es = edges(pts), H = levels * FLOOR_M;
    m.at(pts[0].x, pts[0].z);
    const shade = 0.88 + r() * 0.16, tint = [shade * (0.97 + r() * 0.06), shade, shade * (0.94 + r() * 0.08)];

    const own = place && FRONTS[place.id]; if (own) tint.splice(0, 3, ...own.wall);
    let front: (typeof es)[number] | null = null, gap = Infinity;
    for (const e of es) {
      if (e.w < 2) continue;
      const q = index.nearest(e.mx, e.mz); if (q.gap > 17 || q.gap >= gap) continue;
      const dx = (q.x - e.mx) / (q.d || 1), dz = (q.z - e.mz) / (q.d || 1); if (dx * e.n.x + dz * e.n.z < 0.6) continue;
      let open = true;
      for (let s = 0.5; s < q.d && open; s += 0.8) if (walls.resolve(e.mx + dx * s, e.mz + dz * s, 0.05)) open = false;
      if (open) { front = e; gap = q.gap; }
    }

    // A place standing in a park has no road at its door: open it on its widest free side.
    if (!front && place) for (const e of [...es].sort((a, b) => b.w - a.w)) {
      if ([1, 2, 3, 4].some((d) => walls.resolve(e.mx + e.n.x * d, e.mz + e.n.z * d, 0.5))) continue;
      front = e; gap = 5; break;
    }
    // Houses you can walk into: the room is cut out of the solid block behind a real doorway.
    let room = front && !options.anywhere && (place || isOpenHome(id)) ? findRoom(pts, front, gap, id, place) : null;
    if (room) {
      // Neighbours' outlines sometimes overlap on the map: only open up if you could really get in.
      const cut = carve(pts, front!, room), step = { x: room.door.x + room.n.x * Math.max(0.6, gap - 3), z: room.door.z + room.n.z * Math.max(0.6, gap - 3) };
      let clear = true; solid.pts = cut;
      for (const [p, q] of [[step, room.door], [room.door, room.spot]]) {
        const L = Math.hypot(q.x - p.x, q.z - p.z);
        for (let d = 0; d <= L && clear; d += 0.1) if (walls.resolve(p.x + ((q.x - p.x) * d) / L, p.z + ((q.z - p.z) * d) / L, 0.42)) clear = false;
      }
      solid.pts = pts; if (clear) ways.push({ a: step, b: room.spot, id }); else room = null;
    }
    if (room) { rooms.push(room); carved.push({ solid, pts: carve(pts, front!, room) }); }

    let wallTex = "";
    for (const e of es) {
      const face = new Face(m, e.a, e.r, e.n, base);
      const pieces = layoutFacade({ id, widthM: Math.max(e.w, 0.5), levels, open: e === front && !!room });
      wallTex = own ? "wall_white" : pieces[0].tex;
      if (e === front && room) {
        const o0 = room.o0, o1 = o0 + room.opening, oh = room.height;
        face.part(0, 0, o0, oh, wallTex, tint, 0.55, 0.95); face.part(o1, 0, e.w - o1, oh, wallTex, tint, 0.55, 0.95); face.part(0, oh, e.w, H + 0.85 - oh, wallTex, tint, 0.95, 0.9);
        const solid = (pts: P[], top: number) => { walls.addPolygon(pts, base + top); };
        furnish(m, base, room, signs, wallTex, tint, solid);
        if (own) { own.draw({ m, f: face, W: e.w, q: room, signs, glass, solid }); continue; }
      } else face.paint(e.w, H + 0.85, wallTex, tint);
      if (e !== front) {
        // Side and back walls: uneven rows of plain windows and a line at each floor, where there is room to see them.
        if (e.w > 4 && !walls.resolve(e.mx + e.n.x * 1.4, e.mz + e.n.z * 1.4, 0.05)) {
          const r = seeded(`${id}:${Math.round(e.mx * 10)}`), n = Math.max(1, Math.min(16, Math.floor(e.w / 4.4))), cw = e.w / n, tex = r() < 0.5 ? "win_white" : "win_slide";
          for (let c = 0; c < n; c++) { const gone = n > 1 && r() < 0.22; for (let f = 0; f < levels; f++) if (!gone && r() > 0.12) face.photo((c + 0.5) * cw - 0.6, f * FLOOR_M + 1, 1.2, 1.2, 0.05, tex, 0.85); }
          if (e.w > 9) for (let f = 1; f <= levels; f++) face.box(0, f * FLOOR_M - 0.1, e.w, 0.12, 0, 0.06, wallTex, [0.74, 0.7, 0.68]);
        }
        continue;
      }
      const reach = Math.max(0.3, Math.min(1.05, gap - 3.6));
      for (const p of pieces) {
        if (p.kind === "wall" || (place && room && p.kind === "balcony" && p.y < FLOOR_M * 2 - 0.1)) continue;
        const under = pieces.some((q) => q.kind === "balcony" && q.y > p.y && q.y - p.y < FLOOR_M + 0.1 && p.x < q.x + q.w && p.x + p.w > q.x);
        if (p.kind === "balcony") {
          face.box(p.x, p.y - 0.14, p.w, 0.2, 0, reach + 0.06, wallTex, [0.85, 0.83, 0.8]);
          face.box(p.x, p.y + 0.06, p.w, p.h - 0.06, reach - 0.06, reach, wallTex, tint, 1, p.tex, true);
          for (const x of [p.x, p.x + p.w - 0.06]) face.box(x, p.y + 0.06, 0.06, p.h - 0.06, 0, reach - 0.06, wallTex, tint, 0.9);
          continue;
        }
        face.photo(p.x, p.y, p.w, p.h, 0.05, p.tex, under ? 0.68 : 1);
        if (p.kind === "window" && !under && seeded(`${id}:shade`)() < 0.4) {
          // Clay-tile shade with a white edge, as over so many windows here.
          const x0 = p.x - 0.18, x1 = p.x + p.w + 0.18, y1 = p.y + p.h + 0.42, y0 = p.y + p.h + 0.1, q = [face.p(x0, y0, 0.62), face.p(x1, y0, 0.62), face.p(x1, y1, 0.02), face.p(x0, y1, 0.02)];
          m.quad(q, [0, 0.9, 0.5, 0.1], "wall_white", 0.75, 1.05, [0.78, 0.33, 0.22]); m.quad([q[1], q[0], q[3], q[2]], [0, 0.9, 0.5, 0.1], "wall_white", 0.4, 0.5, [0.5, 0.42, 0.36]);
          m.quad([face.p(x0, y0 - 0.09, 0.625), face.p(x1, y0 - 0.09, 0.625), face.p(x1, y0, 0.625), face.p(x0, y0, 0.625)], [0, 0.9, 0.5, 0.1], "wall_white", 1, 1, [1.15, 1.13, 1.08]);
        } else if (p.kind === "window" && !under) face.box(p.x - 0.15, p.y + p.h + 0.08, p.w + 0.3, 0.09, 0, 0.45, wallTex, [0.8, 0.78, 0.76]);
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
    const entry = room;
    const f: Front = { a: front.a, r: front.r, n: front.n, w: front.w, gap, compound: 0, id };
    fronts.push(f);
    // Compound wall and gate, only where the plot really leaves room before the footpath.
    let yard = 3.2;
    for (let s = 0; s <= 1.001; s += 0.125) {
      const x = front.a.x + front.r.x * front.w * s, z = front.a.z + front.r.z * front.w * s;
      for (let d = 0; d <= 3.3; d += 0.3) if (index.nearest(x + front.n.x * d, z + front.n.z * d).gap < 4.5) { yard = Math.min(yard, d - 0.3); break; }
    }
    if (yard < 0.8 || front.w < 3 || place || (entry && (yard < 1.1 || front.w * 0.55 < 1.3))) continue;
    const at = (x: number, d: number): P => ({ x: front!.a.x + front!.r.x * x + front!.n.x * d, z: front!.a.z + front!.r.z * x + front!.n.z * d });
    let free = true;
    for (let s = 0; s <= 1.001 && free; s += 0.1) for (const d of [yard * 0.6, yard]) { const p = at(front.w * s, d); if (walls.resolve(p.x, p.z, 0.05) || ways.some((w) => w.id !== id && nearestOnSegment(p.x, p.z, w.a, w.b).d < 0.9)) { free = false; break; } }
    if (!free) continue;
    f.compound = yard; compounds++;
    const W = front.w, gw = Math.min(3.2, W * 0.55), side0 = r() < 0.5 ? 0.3 : W - gw - 0.3;
    // An open house has its gate in line with the door.
    const gx = entry ? Math.max(0.3, Math.min(W - gw - 0.3, entry.o0 + entry.opening / 2 - gw / 2)) : side0;
    const ajar = gw >= 1.3 && yard >= 1.1 && (!!entry || seeded(`${id}:gate`)() < 0.35);
    const gate = pick(r, ["gate_slat", "gate_jali", "gate_scroll", "gate_white", "gate_stud", "gate_pink"]), comp = pick(r, ["comp_cream", "comp_arch", "comp_blue", "comp_cream", "comp_wood"]);
    const o = at(0, yard), wall = new Face(m, o, front.r, front.n, base), h = 1.35 + r() * 0.25;
    for (const [x0, x1] of [[0, gx - 0.28], [gx + gw + 0.28, W]]) if (x1 - x0 > 0.15) wall.box(x0, 0, x1 - x0, h, -0.16, 0, wallTex, tint, 1, x1 - x0 > 1.2 ? comp : undefined, true);
    for (const x of [Math.max(0, gx - 0.28), Math.min(W - 0.28, gx + gw)]) wall.box(x, 0, 0.28, h + 0.35, -0.24, 0.06, wallTex, tint, 1, undefined, true);
    if (ajar) {
      // Gate swung back against the inside of the wall: you can walk or hide in here.
      const leaf = Math.min(gw, yard - 0.25), hinge = gx + 0.02;
      for (const s of [0, 1]) { const q = [at(hinge, yard - 0.1), at(hinge, yard - 0.1 - leaf)], [u, v] = s ? [q[1], q[0]] : q; m.quad([[u.x, base + 0.08, u.z], [v.x, base + 0.08, v.z], [v.x, base + h + 0.23, v.z], [u.x, base + h + 0.23, u.z]], FIT, gate, 0.7, 0.95, WHITE); }
      openGates++;
      if (gx > 0.05) walls.addSegment(at(0, yard - 0.08), at(gx, yard - 0.08), 0.09, base + h);
      if (W - gx - gw > 0.05) walls.addSegment(at(gx + gw, yard - 0.08), at(W, yard - 0.08), 0.09, base + h);
    } else {
      wall.rect(gx, 0.08, gw, h + 0.15, -0.08, gate, FIT, 0.8, 1);
      m.quad([wall.p(gx + gw, 0.08, -0.09), wall.p(gx, 0.08, -0.09), wall.p(gx, h + 0.23, -0.09), wall.p(gx + gw, h + 0.23, -0.09)], FIT, gate, 0.6, 0.8, WHITE);
      walls.addSegment(at(0, yard - 0.08), at(W, yard - 0.08), 0.09, base + h);
    }
    for (const x of [0.08, W - 0.08]) {
      const side = new Face(m, at(x, 0), front.n, { x: -front.r.x, z: -front.r.z }, base);
      side.box(0, 0, yard - 0.1, h, -0.07, 0.07, wallTex, tint, 0.9, undefined, true);
      walls.addSegment(at(x, 0), at(x, yard), 0.08, base + h);
    }
  }
  // Only now, so that while fronts were being chosen every house still counted as solid.
  for (const c of carved) c.solid.pts = c.pts;
  return { outlines: homes.map((h) => ({ id: String(h.b.id), pts: h.pts })), houses: homes.length, compounds, chunks: [...m.chunks.values()], walls, roads: index, fronts, ids, tex, rooms, signs, glass, openGates, kerbs: [] };
}

const RADIUS: Record<ThingKind, number> = { tree: 0.25, pole: 0.16, scooter: 0.38, car: 0.85, pots: 0.22 };
const HALF_LENGTH: Record<ThingKind, number> = { tree: 0, pole: 0, scooter: 0.7, car: 1.9, pots: 0.4 };

type Inside = (x: number, z: number, margin?: number) => boolean;
const YELLOW = [1.25, 0.95, 0.16], LANE_GREEN = [0.1, 0.36, 0.24], BLACK = [0.13, 0.13, 0.14], WHITE_PAINT = [1.2, 1.2, 1.16], MEDIAN = "road_731726457";
/** Yellow and black kerb stones on some lanes, and the black and white divider down Uttarahalli Main Road. */
function paintKerbs(roads: any[], city: City, ways: { a: P; b: P; half: number }[], isInside: Inside): Kerb[] {
  const out: Kerb[] = [], lines = roads.filter((r) => !FOOT_ROADS.includes(r.road_type)).map((r) => ({ id: String(r.id), r, pts: parseGeometry(r.geometry).map(toWorld) }));
  for (const { id, r, pts } of lines) {
    const median = id === MEDIAN, main = !median && ["primary", "secondary", "tertiary"].includes(r.road_type); if (!median && !main && !(r.road_type === "residential" && seeded(`${id}:kerb`)() < 0.4)) continue;
    // Junctions stay open: no stones where another road runs through.
    const box = { x0: Math.min(...pts.map((p) => p.x)) - 9, x1: Math.max(...pts.map((p) => p.x)) + 9, z0: Math.min(...pts.map((p) => p.z)) - 9, z1: Math.max(...pts.map((p) => p.z)) + 9 }, near: [P, P][] = [];
    for (const o of lines) if (o.id !== id) for (let i = 1; i < o.pts.length; i++) { const a = o.pts[i - 1], b = o.pts[i]; if (Math.max(a.x, b.x) > box.x0 && Math.min(a.x, b.x) < box.x1 && Math.max(a.z, b.z) > box.z0 && Math.min(a.z, b.z) < box.z1) near.push([a, b]); }
    const dark = seeded(`${id}:paint`)() < 0.3 ? LANE_GREEN : BLACK; // some lanes are painted yellow and green
    const half = roadCarriagewayWidth(r) / 2 + 0.1, open = median ? 6.5 : half + 2.2; let n = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.z - a.z), tx = (b.x - a.x) / L, tz = (b.z - a.z) / L;
      for (let d = 0.5; d < L; d += 1, n++) for (const s of median ? [0] : [-1, 1]) {
        const x = a.x + tx * d - tz * half * s, z = a.z + tz * d + tx * half * s; if (!isInside(x, z)) continue;
        if (near.some(([p, q]) => nearestOnSegment(x, z, p, q).d < open) || ways.some((w) => nearestOnSegment(x, z, w.a, w.b).d < w.half + 0.6) || city.walls.resolve(x, z, 0.05)) continue;
        // The divider also breaks now and then so you can turn across.
        if (median && n % 45 > 38) continue;
        out.push({ x, z, yaw: Math.atan2(tx, tz), w: median ? 0.42 : 0.2, h: median ? 0.42 : 0.13, tint: n % 2 ? (median ? BLACK : dark) : median ? WHITE_PAINT : YELLOW, end: median, ...(main && { path: (s === 1 ? -1 : 1) as 1 | -1 }) });
        if (median) city.walls.addSegment({ x: x - tx * 0.5, z: z - tz * 0.5 }, { x: x + tx * 0.5, z: z + tz * 0.5 }, 0.21, 0.9);
      }
    }
  }
  return out;
}

/** `only` limits the work to one square of the wider neighbourhood; without it the finished area is dressed. */
export function dressRoads(roads: any[], city: City, only?: Inside): Thing[] {
  const isInside = only ?? inArea;
  const out: Thing[] = [], ways = city.rooms.map((q) => ({ a: q.spot, b: { x: q.door.x + q.n.x * q.gap, z: q.door.z + q.n.z * q.gap }, half: Math.min(1.6, q.opening / 2 + 0.5) }));
  // No tree may hide a front that was drawn by hand.
  const shown = city.rooms.filter((q) => q.place && FRONTS[q.place.id]).map((q) => ({ q, w: city.fronts.find((f) => f.id === q.id)?.w ?? q.w }));
  // Neighbours are looked up by 8 m square, so a bigger area does not slow this down.
  const near = new Map<string, Thing[]>(), cell = (v: number) => Math.floor(v / 8);
  const crowded = (x: number, z: number, reach: number) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of near.get(`${cell(x) + i}_${cell(z) + j}`) ?? []) if (Math.hypot(t.x - x, t.z - z) < reach + HALF_LENGTH[t.kind] + RADIUS[t.kind]) return true; return false; };
  const wayCells = new Map<string, typeof ways>(); for (const w of ways) { const pad = w.half + 1; for (let i = cell(Math.min(w.a.x, w.b.x) - pad); i <= cell(Math.max(w.a.x, w.b.x) + pad); i++) for (let j = cell(Math.min(w.a.z, w.b.z) - pad); j <= cell(Math.max(w.a.z, w.b.z) + pad); j++) { const k = `${i}_${j}`, l = wayCells.get(k); if (l) l.push(w); else wayCells.set(k, [w]); } }
  const put = (kind: ThingKind, x: number, z: number, yaw: number, size: number, seed: number, bloom?: 1 | 2) => {
    if (onForecourt(x, z)) return false;
    if (kind === "tree" && shown.some(({ q, w }) => { const dx = x - q.a.x, dz = z - q.a.z, u = dx * q.r.x + dz * q.r.z, d = dx * q.n.x + dz * q.n.z; return u > -1.2 && u < w + 1.2 && d > 0 && d < 8; })) return false;
    const half = HALF_LENGTH[kind], rad = RADIUS[kind]; let clearance = Infinity;
    // Checked at both ends as well as the middle, so nothing pokes into the road or a wall.
    for (const s of half ? [-1, 0, 1] : [0]) {
      const px = x + Math.sin(yaw) * half * s, pz = z + Math.cos(yaw) * half * s;
      if (city.walls.resolve(px, pz, rad)) return false;
      // Keep every way in clear.
      if (wayCells.get(`${cell(px)}_${cell(pz)}`)?.some((w) => nearestOnSegment(px, pz, w.a, w.b).d < rad + w.half)) return false;
      clearance = Math.min(clearance, city.roads.edge(px, pz) - rad);
    }
    if (clearance < 0) return false;
    if (crowded(x, z, half + rad + 0.3)) return false;
    const t: Thing = { kind, x, z, yaw, size, seed, clearance, ...(bloom && { bloom }) }, k = `${cell(x)}_${cell(z)}`, l = near.get(k); if (l) l.push(t); else near.set(k, [t]);
    out.push(t); return true;
  };
  for (const road of roads) {
    if (FOOT_ROADS.includes(road.road_type)) continue;
    const g = parseGeometry(road.geometry); if (!only && !g.some((p) => isInWe4Area(p.lat, p.lng))) continue;
    const pts = g.map(toWorld), r = seeded(`${road.id}:dress`), main = ['primary', 'secondary', 'tertiary'].includes(road.road_type), leafy = main ? 0.95 : WE4_ROAD_IDS.includes(String(road.id)) ? 0.8 : 0.5;
    let along = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.z - a.z); if (L < 0.5) continue;
      const tx = (b.x - a.x) / L, tz = (b.z - a.z) / L, yaw = Math.atan2(tx, tz);
      for (let d = 1; d < L; d += 2.4, along++) {
        const side = r() < 0.5 ? -1 : 1, seed = Math.floor(r() * 1e6), roll = r();
        const kind: ThingKind = along % 13 === 0 ? "pole" : along % 4 === 1 && roll < leafy ? "tree" : roll < 0.15 ? "scooter" : roll < 0.24 ? "car" : roll < 0.5 ? "pots" : "tree";
        if (kind === "tree" && along % 4 !== 1) continue;
        const start = roadCarriagewayWidth(road) / 2 + 0.05 + RADIUS[kind];
        for (const s of [side, -side]) {
          let done = false;
          for (const off of [start + r() * 0.5, start]) {
            const x = a.x + tx * d - tz * off * s, z = a.z + tz * d + tx * off * s;
            if (!isInside(x, z, HALF_LENGTH[kind] + RADIUS[kind] + 0.2)) continue;
            if ((done = put(kind, x, z, kind === "scooter" ? yaw + (r() - 0.5) * 0.5 : yaw + (r() < 0.5 ? Math.PI : 0), 0.85 + r() * 0.4, seed, kind === "tree" && (main || seed % 7 === 0) ? (seed % 9 === 0 ? 2 : 1) : undefined))) break;
          }
          if (done) break;
        }
      }
    }
  }
  city.kerbs = paintKerbs(roads, city, ways, isInside).filter((k) => !onForecourt(k.x, k.z, 1));
  if (!only) for (const park of PARKS) {
    const c = toWorld(park), r = seeded(`park:${park.lat}`), planted: P[] = [];
    for (let k = 0; k < 400 && planted.length < park.trees; k++) {
      // Denser towards the edge, leaving the middle open for walking and dandiya.
      const a = r() * Math.PI * 2, d = park.radiusM * Math.sqrt(0.25 + 0.75 * r()), p = { x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d };
      if (planted.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 5) || !put("tree", p.x, p.z, r() * 6.28, 0.95 + r() * 0.45, Math.floor(r() * 1e6))) continue;
      planted.push(p);
    }
  }
  return out;
}
const lo = toWorld({ lat: AREA.south, lng: AREA.west }), hi = toWorld({ lat: AREA.north, lng: AREA.east });
/** Inside the finished area. */
export function inArea(x: number, z: number) { return x > lo.x && x < hi.x && z < lo.z && z > hi.z; }
