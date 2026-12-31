import { FLOOR_M } from "./facade.ts";
import { Face, WHITE, type Mesher } from "./mesher.ts";
import { FRONTS } from "./fronts.ts";
import type { Place, RoomKind } from "./places.ts";
import { pick, seeded } from "./random.ts";
import type { P } from "./walls.ts";

type Edge = { a: P; r: P; n: P; w: number };
/** A room behind the front wall. `r` runs along the front, `n` points out to the street. */
export type Room = {
  id: string; place?: Place; kind: RoomKind; a: P; r: P; n: P; gap: number;
  /** Left end along the front, width and depth in metres (`t` = wall thickness). */
  x0: number; w: number; d: number; t: number; o0: number; opening: number; height: number;
  door: P; spot: P; counter: P;
};
export type Sign = { id: string; name: string; kn: string; bg: string; fg: string; knColor?: string; p: number[]; n: P; w: number; h: number };

const T = 0.25;
const SIZE: Record<RoomKind, { w: number; d: number; open: number; h: number }> = {
  hotel: { w: 11, d: 9, open: 5, h: 2.5 }, bakery: { w: 8, d: 6, open: 4, h: 2.5 }, shop: { w: 11, d: 11, open: 3, h: 2.5 },
  temple: { w: 10, d: 10, open: 2.4, h: 2.5 }, hall: { w: 16, d: 16, open: 3.2, h: 2.6 }, school: { w: 9, d: 8, open: 1.8, h: 2.4 },
  clinic: { w: 9, d: 8, open: 2.2, h: 2.4 }, office: { w: 6, d: 6, open: 1.6, h: 2.3 }, home: { w: 6, d: 6, open: 1.4, h: 2.2 },
};
/** About one ordinary house in six keeps its front door open. */
export const isOpenHome = (id: string) => seeded(`${id}:open`)() < 0.17;

/** Homes without a table at the back have room for a doll display there. */
export const hasTable = (id: string) => seeded(`${id}:table`)() < 0.55;

/** The biggest straight-sided room that fits behind the front wall, or null. */
export function findRoom(pts: P[], e: Edge, gap: number, id: string, place?: Place): Room | null {
  const kind = place?.kind ?? "home", size = SIZE[kind];
  const L = pts.map((p) => ({ x: (p.x - e.a.x) * e.r.x + (p.z - e.a.z) * e.r.z, d: -((p.x - e.a.x) * e.n.x + (p.z - e.a.z) * e.n.z) }));
  // How far back you can go at this distance along the front.
  const depthAt = (x: number) => {
    let best = Infinity;
    for (let i = 0; i < L.length; i++) {
      const a = L[i], b = L[(i + 1) % L.length]; if (a.x > x === b.x > x) continue;
      const d = a.d + ((b.d - a.d) * (x - a.x)) / (b.x - a.x); if (d > 0.05 && d < best) best = d;
    }
    return best === Infinity ? 0 : best;
  };
  const step = 0.25, cols: number[] = [];
  for (let x = T; x <= e.w - T + 1e-6; x += step) cols.push(Math.min(depthAt(x), depthAt(x - 0.2), depthAt(x + 0.2), ...L.filter((p) => p.d > 0.05 && Math.abs(p.x - x) < 0.35).map((p) => p.d)) - T);
  let room = { x0: 0, w: 0, d: 0 };
  for (let i = 0; i < cols.length; i++) {
    let d = size.d + T;
    for (let j = i; j < cols.length && (j - i) * step <= size.w; j++) {
      d = Math.min(d, cols[j]); const w = (j - i) * step; if (d < 2.6) break;
      if (w >= 2.5 && w * (d - T) > room.w * room.d) room = { x0: T + i * step, w, d: d - T };
    }
  }
  if (room.w * room.d < 7) return null;
  const opening = Math.min((place && FRONTS[place.id]?.open) || size.open, room.w - 0.4), o0 = room.x0 + (room.w - opening) / 2;
  const at = (x: number, d: number): P => ({ x: e.a.x + e.r.x * x - e.n.x * d, z: e.a.z + e.r.z * x - e.n.z * d }), mid = o0 + opening / 2;
  const back = kind === "hotel" || kind === "bakery" ? 2.9 : kind === "clinic" ? 2.6 : room.d / 2;
  return {
    id, place, kind, a: e.a, r: e.r, n: e.n, gap, ...room, t: T, o0, opening, height: size.h,
    door: at(mid, 0), spot: at(mid, T + Math.max(0.8, Math.min(room.d / 2, room.d - back))), counter: at(mid, T + Math.max(0.8, room.d - back)),
  };
}

/** The house outline with the room and doorway cut out of it, so walls stop you but the way in does not. */
export function carve(pts: P[], e: Edge, q: Room): P[] {
  const at = (x: number, d: number): P => ({ x: e.a.x + e.r.x * x - e.n.x * d, z: e.a.z + e.r.z * x - e.n.z * d });
  const x1 = q.x0 + q.w, o1 = q.o0 + q.opening, back = q.t + q.d;
  const cut = [at(q.o0, 0), at(q.o0, q.t), at(q.x0, q.t), at(q.x0, back), at(x1, back), at(x1, q.t), at(o1, q.t), at(o1, 0)];
  const same = (p: P, s: P) => Math.hypot(p.x - s.x, p.z - s.z) < 0.01, end = at(e.w, 0), out: P[] = [];
  pts.forEach((p, i) => {
    out.push(p); const next = pts[(i + 1) % pts.length];
    if (same(p, e.a) && same(next, end)) out.push(...cut); else if (same(p, end) && same(next, e.a)) out.push(...[...cut].reverse());
  });
  return out;
}

const STEEL = [0.72, 0.74, 0.76], WOOD = [0.46, 0.3, 0.2], DARK = [0.16, 0.14, 0.15], PALE = [0.95, 0.92, 0.84];
const GOODS = [[0.8, 0.2, 0.18], [0.9, 0.7, 0.15], [0.2, 0.45, 0.75], [0.25, 0.6, 0.3], [0.9, 0.88, 0.8], [0.75, 0.35, 0.6], [0.9, 0.45, 0.15]];

export function furnish(m: Mesher, base: number, q: Room, signs: Sign[], wallTex: string, tint: number[], solid: (pts: P[], top: number) => void) {
  const { r, n, w: W, d: D, kind, place } = q, rnd = seeded(`${q.id}:room`), plain = "wall_white", ceiling = FLOOR_M - 0.12;
  const at = (x: number, d: number): P => ({ x: q.a.x + r.x * x - n.x * d, z: q.a.z + r.z * x - n.z * d });
  const neg = (v: P) => ({ x: -v.x, z: -v.z }), x1 = q.x0 + W, back = q.t + D, y0 = base + 0.05, H = ceiling - 0.05;
  const walls = kind === "hotel" ? [0.93, 0.9, 0.8] : kind === "clinic" ? [0.8, 0.92, 0.86] : kind === "school" ? [0.92, 0.86, 0.62] : kind === "temple" ? [0.95, 0.8, 0.5] : pick(rnd, [[0.95, 0.88, 0.72], [0.75, 0.88, 0.9], [0.93, 0.78, 0.74], [0.82, 0.9, 0.76]]);
  const floor = kind === "home" || kind === "temple" ? [0.5, 0.2, 0.16] : [0.66, 0.64, 0.6];
  const inner = (o: P, dir: P, normal: P, len: number) => { const f = new Face(m, o, dir, normal, y0); f.part(0, 0, len, 0.9, plain, walls.map((c) => c * 0.8), 0.6, 0.8); f.part(0, 0.9, len, H - 0.9, plain, walls, 0.85, 0.95); return f; };
  const rear = inner(at(q.x0, back), r, n, W); inner(at(q.x0, q.t), neg(n), r, D); inner(at(x1, back), n, neg(r), D);
  const inFront = new Face(m, at(x1, q.t), neg(r), neg(n), y0), o1 = q.o0 + q.opening;
  inFront.part(0, 0, x1 - o1, H, plain, walls, 0.6, 0.8); inFront.part(x1 - q.o0, 0, q.o0 - q.x0, H, plain, walls, 0.6, 0.8); inFront.part(x1 - o1, q.height, q.opening, H - q.height, plain, walls, 0.7, 0.8);
  const flat = (x: number, d: number, w: number, dep: number, y: number, up: boolean, t: number[], tex = plain) => {
    const c = [at(x, d), at(x + w, d), at(x + w, d + dep), at(x, d + dep)].map((p) => [p.x, y, p.z]), [mw, mh] = m.size(tex);
    m.quad(up ? c : [c[3], c[2], c[1], c[0]], [0, 0, w / mw, dep / mh], tex, up ? 1 : 0.6, up ? 0.8 : 0.6, t);
  };
  flat(q.x0, q.t, W, D, y0, true, floor); flat(q.x0, q.t, W, D, base + ceiling, false, [0.9, 0.9, 0.88]);
  flat(q.o0, 0, q.opening, q.t, y0, true, [0.4, 0.38, 0.36]); flat(q.o0, 0, q.opening, q.t, base + q.height, false, tint, wallTex);
  // Sides of the doorway.
  new Face(m, at(q.o0, 0), neg(n), r, base).part(0, 0, q.t, q.height, wallTex, tint, 0.6, 0.8);
  new Face(m, at(o1, q.t), n, neg(r), base).part(0, 0, q.t, q.height, wallTex, tint, 0.6, 0.8);

  // Furniture: x from the room's left wall, d back from its front wall.
  const g = new Face(m, at(q.x0, q.t), r, n, y0), mid = q.o0 + q.opening / 2 - q.x0;
  const box = (x: number, y: number, d: number, w: number, h: number, dep: number, t: number[], light = 0.95) => g.box(x, y, w, h, -(d + dep), -d, plain, t, light, undefined, true);
  const stop = (x: number, d: number, w: number, dep: number, h: number) => solid([at(q.x0 + x, q.t + d), at(q.x0 + x + w, q.t + d), at(q.x0 + x + w, q.t + d + dep), at(q.x0 + x, q.t + d + dep)], h);
  const block = (x: number, d: number, w: number, h: number, dep: number, t: number[]) => { box(x, 0, d, w, h, dep, t); stop(x, d, w, dep, h + 0.05); };
  const shelf = (x: number, d: number, w: number, dep: number, rows: number, alongDepth: boolean) => {
    block(x, d, w, 0.12, dep, WOOD); stop(x, d, w, dep, rows * 0.45 + 0.2);
    for (let k = 0; k < rows; k++) {
      box(x, k * 0.45 + 0.1, d, w, 0.04, dep, WOOD);
      const run = alongDepth ? dep : w;
      for (let s = 0.05; s < run - 0.45; s += 0.55) { const h = 0.2 + rnd() * 0.16, c = pick(rnd, GOODS); if (alongDepth) box(x + 0.05, k * 0.45 + 0.14, d + s, w - 0.1, h, 0.48, c); else box(x + s, k * 0.45 + 0.14, d + 0.05, 0.48, h, dep - 0.1, c); }
    }
  };
  const sign = (id: string, name: string, kn: string, c: Place["sign"], face: Face, x: number, y: number, out: number, w: number, h: number, facing: P) => signs.push({ id, name, kn, bg: c.bg, fg: c.fg, knColor: c.kn, p: face.p(x + w / 2, y + h / 2, out), n: facing, w, h });

  if (kind === "hotel" || kind === "bakery") {
    const cd = D - 2, cw = W - 1.3;
    if (kind === "hotel") {
      block(0.1, cd, cw, 1.05, 0.55, STEEL); box(0.3, 1.05, cd + 0.1, 0.5, 0.35, 0.35, STEEL); box(1, 1.05, cd + 0.1, 0.35, 0.45, 0.35, STEEL);
      block(0.1, D - 0.75, W - 0.2, 0.9, 0.65, [0.3, 0.3, 0.32]); for (let x = 0.5; x < W - 1; x += 1.1) box(x, 0.9, D - 0.65, 0.6, 0.12, 0.45, DARK);
      for (let d = 1.1; d < cd - 1.2; d += 1.7) for (let x = 0.9; x < W - 0.5; x += 1.7) { if (Math.abs(x - mid) < 1) continue; box(x - 0.05, 0, d - 0.05, 0.1, 1.05, 0.1, STEEL); box(x - 0.35, 1.05, d - 0.35, 0.7, 0.04, 0.7, STEEL); stop(x - 0.3, d - 0.3, 0.6, 0.6, 1.05); }
    } else {
      block(0.1, cd, cw, 0.45, 0.6, WOOD); box(0.1, 0.45, cd + 0.1, cw, 0.03, 0.45, PALE); for (let x = 0.2; x < cw - 0.4; x += 0.45) box(x, 0.48, cd + 0.15, 0.36, 0.12 + rnd() * 0.1, 0.35, pick(rnd, [[0.75, 0.5, 0.25], [0.9, 0.8, 0.6], [0.45, 0.22, 0.14], [0.85, 0.3, 0.4]]));
      box(0.1, 1.05, cd, cw, 0.05, 0.6, STEEL); stop(0.1, cd, cw, 0.6, 1.1); shelf(0.1, D - 0.55, W - 0.2, 0.45, 4, false);
    }
    const c = place?.sign ?? { bg: "#333333", fg: "#ffffff" };
    if (W > 3) sign(`${q.id}:board`, place?.id === "slv" ? "IDLI  VADE  MASALA DOSE" : kind === "hotel" ? "DOSE  IDLI  COFFEE" : "CAKES  BUNS  JUICE", place?.id === "slv" ? "ಇಡ್ಲಿ  ವಡೆ  ಮಸಾಲೆ ದೋಸೆ" : kind === "hotel" ? "ದೋಸೆ  ಇಡ್ಲಿ  ಕಾಫಿ" : "ಕೇಕ್  ಬನ್  ಜ್ಯೂಸ್", c, rear, W / 2 - Math.min(W - 0.4, 3.6) / 2, 2, 0.03, Math.min(W - 0.4, 3.6), 0.7, n);
  } else if (kind === "shop") {
    if (W > 9) { block(W - 2.9, 0.75, 1.5, 0.95, 0.55, PALE); box(W - 2.4, 0.95, 0.85, 0.4, 0.28, 0.3, DARK); } // till
    shelf(0, 1.2, 0.45, D - 1.3, 4, true); shelf(W - 0.45, 1.2, 0.45, D - 1.3, 4, true); shelf(0.6, D - 0.45, W - 1.2, 0.45, 4, false);
    if (W > 5.5) for (const x of W > 8.5 ? [mid - 2.3, mid + 1.6] : [mid + 1]) if (x > 1.3 && x + 0.7 < W - 1.3) shelf(x, 2, 0.7, D - 4, 3, true);
  } else if (kind === "temple") {
    // Sanctum at the back with a lit lamp; the deity itself is left to the dark, not drawn.
    const sw = Math.min(3, W - 1), sx = (W - sw) / 2, sd = D - 1.7;
    block(sx, sd, 0.4, 2.4, 1.6, [0.7, 0.68, 0.62]); block(sx + sw - 0.4, sd, 0.4, 2.4, 1.6, [0.7, 0.68, 0.62]); box(sx - 0.1, 2.4, sd - 0.05, sw + 0.2, 0.3, 1.6, [0.85, 0.6, 0.15]);
    block(sx + 0.4, sd + 0.5, sw - 0.8, 0.5, 1, DARK); box(sx + 0.4, 0.5, sd + 1.45, sw - 0.8, 1.9, 0.05, [0.12, 0.07, 0.05]); box(sx + sw / 2 - 0.08, 0.5, sd + 0.6, 0.16, 0.45, 0.16, [1, 0.75, 0.25], 1.2);
    for (let x = sx + 0.4; x < sx + sw - 0.45; x += 0.2) box(x, 2.05 + 0.12 * Math.abs(Math.sin(x * 5)), sd - 0.02, 0.14, 0.3, 0.08, rnd() < 0.5 ? [0.95, 0.6, 0.1] : [0.95, 0.9, 0.8]);
    for (const x of [0.6, W - 0.85]) for (let d = 1.4; d < sd - 0.8; d += 2.4) { block(x, d, 0.25, 2.8, 0.25, [0.72, 0.7, 0.64]); }
  } else if (kind === "hall") {
    block(0.6, D - 2.6, W - 1.2, 0.6, 2.4, [0.5, 0.12, 0.14]); box(0.6, 0.6, D - 0.25, W - 1.2, 2.1, 0.05, [0.75, 0.15, 0.2]);
    for (const x of [0.5, W - 1.3]) for (let d = 1; d < D - 4.6; d += 2.3) { if (Math.abs(x + 0.4 - mid) < q.opening / 2 + 0.6) continue; block(x, d, 0.8, 0.8, 1.7, pick(rnd, GOODS)); for (let s = 0.1; s < 1.5; s += 0.4) box(x + 0.15 + rnd() * 0.2, 0.8, d + s, 0.25, 0.1 + rnd() * 0.3, 0.25, pick(rnd, GOODS)); }
  } else if (kind === "school") {
    rear.box(W / 2 - 1.5, 1, 3, 1.2, 0, 0.05, plain, [0.1, 0.22, 0.16], 1); block(Math.min(W - 1.4, mid + 1), D - 1.5, 1.1, 0.8, 0.6, WOOD);
    for (let d = 1.3; d < D - 2.4; d += 1.2) for (const [x, w] of [[0.3, mid - 1], [mid + 0.7, W - mid - 1]]) if (w > 0.7) { box(x, 0.42, d + 0.4, w, 0.05, 0.3, WOOD); block(x, d, w, 0.72, 0.35, WOOD); }
  } else if (kind === "clinic") {
    block(0.1, D - 1.8, Math.max(1.4, W * 0.45), 1.05, 0.5, PALE); for (let d = 0.9; d < D - 2.6; d += 0.65) { box(0.15, 0.4, d, 0.45, 0.05, 0.45, [0.2, 0.4, 0.6]); box(0.1, 0.45, d, 0.05, 0.45, 0.45, [0.2, 0.4, 0.6]); }
    block(W - 1.1, D - 2.2, 0.9, 0.55, 2, WHITE); box(W - 1.1, 0.55, D - 0.6, 0.9, 0.1, 0.4, [0.7, 0.85, 0.95]);
  } else if (kind === "office") {
    block(0.4, D - 1.7, Math.min(1.8, W - 1.4), 0.75, 0.7, WOOD); shelf(0.1, D - 0.4, W - 0.2, 0.35, 4, false);
  } else {
    const cloth = pick(rnd, [[0.4, 0.2, 0.2], [0.25, 0.35, 0.5], [0.45, 0.4, 0.28], [0.3, 0.42, 0.3]]), len = Math.min(1.9, D - 1.6);
    block(0.08, 1, 0.75, 0.42, len, cloth); box(0.05, 0.42, 1, 0.2, 0.45, len, cloth);
    if (W > 3) { block(W - 0.45, 1.1, 0.4, 0.5, Math.min(1.4, D - 1.6), WOOD); box(W - 0.2, 0.62, 1.3, 0.06, 0.6, Math.min(1, D - 2), DARK); }
    if (D > 3.6 && hasTable(q.id)) { block(Math.max(0.2, W / 2 - 0.6), D - 1.1, 1.2, 0.75, 0.75, WOOD); for (let k = 0; k < 4; k++) box(Math.max(0.2, W / 2 - 0.6) + 0.12 + k * 0.26, 0.75, D - 0.85, 0.18, 0.08, 0.18, STEEL); }
    rear.box(W / 2 - 0.4, 1.5, 0.8, 0.6, 0, 0.04, plain, pick(rnd, GOODS), 0.9);
  }

  if (!place || FRONTS[place.id]) return; // those draw their own
  const front = new Face(m, q.a, r, n, base), sw = place.long ? W + 0.3 : Math.min(W + 0.4, Math.max(q.opening + 0.8, 4)), sx = place.long ? q.x0 - 0.15 : q.o0 + q.opening / 2 - sw / 2;
  front.box(sx, q.height + 0.1, sw, 0.85, 0, 0.14, plain, DARK, 1);
  sign(place.id, place.name, place.kn, place.sign, front, sx + 0.04, q.height + 0.14, 0.16, sw - 0.08, 0.77, n);
  if (kind === "temple") for (let k = 0; k < 4; k++) front.box(sx + 0.3 + k * 0.45, q.height + 0.95 + k * 0.5, sw - 0.6 - k * 0.9, 0.46, 0, 0.6 - k * 0.1, plain, pick(rnd, [[0.85, 0.55, 0.2], [0.35, 0.55, 0.6], [0.8, 0.4, 0.35]]), 1);
  // Steel tables to stand at with your plate, and a yellow rail between them and the road.
  if (place.long && q.gap > 3.4) for (const [x0, x1] of [[q.x0 + 0.3, q.o0 - 0.5], [q.o0 + q.opening + 0.5, q.x0 + W - 0.3]]) if (x1 - x0 > 1.2) {
    const yellow = [1.25, 0.86, 0.1]; for (let x = x0 + 0.45; x < x1 - 0.2; x += 1.15) { front.box(x - 0.04, 0, 0.08, 1.05, 0.96, 1.04, plain, STEEL, 1); front.box(x - 0.32, 1.05, 0.64, 0.04, 0.68, 1.32, plain, STEEL, 1); front.box(x - 0.2, 0, 0.4, 0.04, 0.8, 1.2, plain, STEEL, 1); front.box(x - 0.14, 1.09, 0.22, 0.02, 0.86, 1.1, plain, WHITE, 1); solid([at(x - 0.26, -0.74), at(x + 0.26, -0.74), at(x + 0.26, -1.26), at(x - 0.26, -1.26)], 1.05); }
    for (const y of [0.45, 0.92]) front.box(x0, y, x1 - x0, 0.06, 2, 2.06, plain, yellow, 1); for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 2) front.box(x - 0.03, 0, 0.06, 0.98, 2, 2.06, plain, yellow, 1); solid([at(x0, -1.98), at(x1, -1.98), at(x1, -2.08), at(x0, -2.08)], 0.98);
  }
  const reach = place.long ? 1.5 : Math.min(1.3, q.gap - 3.5);
  if (place.railing && q.gap > 4.2) for (const x of [q.o0 - 0.9, q.o0 + 0.75]) {
    const out = Math.min(1.7, q.gap - 3.2), yellow = [1.25, 0.86, 0.1]; for (const y of [0.45, 0.92]) front.box(x, y, 1.6, 0.06, out, out + 0.06, plain, yellow, 1);
    for (const px of [x, x + 1.54]) front.box(px, 0, 0.06, 0.98, out, out + 0.06, plain, yellow, 1);
  }
  if (place.awning && reach > 0.4) {
    const stripes = Math.round(sw / 0.4), s = sw / stripes;
    for (let k = 0; k < stripes; k++) {
      const x = sx + k * s, t = place.awning[k % 2], c = [front.p(x, q.height - 0.3, reach), front.p(x + s, q.height - 0.3, reach), front.p(x + s, q.height + 0.12, 0.1), front.p(x, q.height + 0.12, 0.1)];
      m.quad(c, [0, 0, 0.2, 0.2], plain, 1, 0.85, t); m.quad([c[1], c[0], c[3], c[2]], [0, 0, 0.2, 0.2], plain, 0.5, 0.5, t);
    }
  }
}
