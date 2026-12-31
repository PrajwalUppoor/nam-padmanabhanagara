import { Face, WHITE, type Mesher } from "./mesher.ts";
import type { Room, Sign } from "./rooms.ts";
import type { P } from "./walls.ts";

/** Places whose whole street front is drawn by hand from what stands there (Street View, January 2026). */
export type Glass = number[][];
type Draw = { m: Mesher; f: Face; W: number; q: Room; signs: Sign[]; glass: Glass[]; solid: (pts: P[], top: number) => void };
export type Front = { floors: number; /** Width of the way in, metres. */ open: number; wall: number[]; draw: (d: Draw) => void };

const PLAIN = "wall_white", STEEL = [0.72, 0.74, 0.76], GREY = [0.36, 0.38, 0.4], BRICK = [0.62, 0.3, 0.24], CREAM = [1, 0.86, 0.6];

function tools({ m, f, signs, glass, solid }: Draw) {
  const box = (x: number, y: number, w: number, h: number, from: number, to: number, tint: number[], light = 1) => f.box(x, y, w, h, from, to, PLAIN, tint, light);
  return {
    box,
    /** A dark pane with steel bars, and a real sheet of glass in front to catch the sky. */
    pane(x: number, y: number, w: number, h: number, out: number, bars: number, tint = [0.2, 0.3, 0.3], frame = STEEL) {
      f.rect(x, y, w, h, out, PLAIN, [0, 0, 0.3, 0.3], 0.75, 1.15, tint);
      const g = out + 0.03; glass.push([f.p(x, y, g), f.p(x + w, y, g), f.p(x + w, y + h, g), f.p(x, y + h, g)]);
      for (let k = 0; k <= bars; k++) box(x + ((w - 0.06) * k) / bars, y, 0.06, h, out, out + 0.07, frame);
      for (const yy of [y, y + h - 0.06]) box(x, yy, w, 0.06, out, out + 0.07, frame);
    },
    board(q: Room, id: string, name: string, kn: string, c: { bg: string; fg: string; kn?: string }, x: number, y: number, w: number, h: number, out: number) {
      box(x, y, w, h, 0, out, [0.3, 0.28, 0.26]);
      signs.push({ id, name, kn, bg: c.bg, fg: c.fg, knColor: c.kn, p: f.p(x + w / 2, y + h / 2, out + 0.02), n: q.n, w: w - 0.08, h: h - 0.08 });
    }, // Lettering stays sharp only on boards up to about six times as wide as they are high.
    /** Cloth awning with a hanging edge. */
    awning(x: number, w: number, top: number, drop: number, reach: number, tint: number[]) {
      const y = top - drop, a = [f.p(x, y, reach), f.p(x + w, y, reach), f.p(x + w, top, 0.05), f.p(x, top, 0.05)], uv = [0, 0, 0.3, 0.3];
      m.quad(a, uv, PLAIN, 1, 0.88, tint); m.quad([a[1], a[0], a[3], a[2]], uv, PLAIN, 0.5, 0.5, tint);
      const e = [f.p(x, y - 0.16, reach), f.p(x + w, y - 0.16, reach), f.p(x + w, y, reach), f.p(x, y, reach)]; m.quad(e, uv, PLAIN, 0.95, 1, tint); m.quad([e[1], e[0], e[3], e[2]], uv, PLAIN, 0.5, 0.55, tint);
    },
    stop: (x0: number, x1: number, d0: number, d1: number, h: number) => solid([[x0, d0], [x1, d0], [x1, d1], [x0, d1]].map(([x, d]) => { const p = f.p(x, 0, d); return { x: p[0], z: p[2] }; }), h),
  };
}

export const FRONTS: Record<string, Front> = {
  shoprite: {
    floors: 4, open: 5, wall: [0.62, 0.63, 0.63],
    draw(d) {
      const { q, W, f } = d, t = tools(d), o1 = q.o0 + q.opening, place = q.place!, stall = o1 + 0.35, end = W - 0.3;
      // Street: a rolled-down shutter, the way in, and the fruit stall.
      for (let y = 0.05; y < 2.4; y += 0.16) t.box(0.35, y, q.o0 - 0.75, 0.13, 0.02, 0.07, [0.5, 0.53, 0.57]);
      f.rect(stall, 0.05, end - stall, 2.4, 0.03, PLAIN, [0, 0, 0.3, 0.3], 0.7, 0.8, [0.3, 0.2, 0.13]);
      const FRUIT = [[1, 0.5, 0.08], [0.85, 0.14, 0.1], [1, 0.82, 0.2], [0.42, 0.62, 0.18], [0.62, 0.12, 0.16], [0.95, 0.68, 0.12]];
      for (let row = 0; row < 3; row++) {
        const y = 0.5 + row * 0.3, back = 0.72 - row * 0.32, n = Math.max(2, Math.floor((end - stall) / 0.78)), w = (end - stall) / n;
        t.box(stall, 0, end - stall, y, back, back + 0.32, [0.86, 0.87, 0.88]);
        for (let c = 0; c < n; c++) { const tint = FRUIT[(c * 2 + row * 3) % FRUIT.length]; for (let k = 0; k < 4; k++) t.box(stall + c * w + 0.05 + (k * (w - 0.1)) / 4, y, (w - 0.1) / 4 - 0.02, 0.09 + 0.05 * ((c + k * 3 + row) % 3), back + 0.03, back + 0.29, tint); }
      }
      t.stop(stall, end, 0, 1.06, 0.95);
      t.board(q, "shoprite:fresh", "FRESH RITE", "ಹಣ್ಣು  ತರಕಾರಿ", { bg: "#15181a", fg: "#4fc24a", kn: "#f1efe6" }, stall + (end - stall) / 2 - 1.6, 2.72, 3.2, 0.55, 0.14); t.box(stall - 0.1, 2.72, end - stall + 0.2, 0.55, 0, 0.12, [0.085, 0.095, 0.105]);
      t.awning(q.o0 - 0.3, q.opening + 0.5, 2.95, 0.5, 1.4, CREAM); t.awning(stall - 0.1, end - stall + 0.3, 2.68, 0.36, 1.5, CREAM);
      f.box(0, 0.0, W, 0.02, 0, Math.min(2, q.gap - 1.4), PLAIN, BRICK, 1); // red paving
      // First floor: glass wall under the long yellow board.
      t.pane(0.25, 3.35, W - 0.5, 1.75, 0.06, 8);
      for (const [id, name, kn, x] of [["shoprite:kn", "", place.kn, 0.05], [place.id, place.name, "", W / 2]] as const) t.board(q, id, name, kn, { ...place.sign, kn: place.sign.fg }, x, 5.15, W / 2 - 0.05, 1.15, 0.42);
      // Second floor: a grey box pushed out over the board, then a terracotta panel.
      const bay = W * 0.74;
      t.box(0.1, 6.45, bay, 0.3, 0, 0.6, GREY); t.box(0.1, 8.9, bay, 0.3, 0, 0.6, GREY); for (const x of [0.1, bay - 0.1]) t.box(x, 6.75, 0.2, 2.15, 0, 0.6, GREY);
      t.pane(0.3, 6.75, bay * 0.4, 2.15, 0.35, 3, [0.16, 0.19, 0.2], GREY); f.rect(0.3 + bay * 0.4, 6.75, bay * 0.18, 2.15, 0.35, PLAIN, [0, 0, 0.3, 0.3], 0.9, 1, [0.8, 0.74, 0.58]); t.pane(0.3 + bay * 0.58, 6.75, bay * 0.42 - 0.4, 2.15, 0.35, 3, [0.16, 0.19, 0.2], GREY);
      f.rect(bay + 0.1, 6.35, W - bay - 0.1, 2.95, 0.04, PLAIN, [0, 0, 0.8, 0.8], 0.9, 1, [0.72, 0.27, 0.16]);
      // Top floor: pale green glass, a deep roof slab and a slatted shelter.
      t.pane(0.25, 9.45, W - 0.5, 2.5, 0.06, 7, [0.42, 0.6, 0.57]);
      t.box(-0.1, 12.1, W + 0.2, 0.32, 0, 1, [0.86, 0.85, 0.8]);
      for (let x = W * 0.3; x < W; x += (W * 0.7 - 0.12) / 4) t.box(x, 12.4, 0.12, 1.75, 0.1, 0.22, BRICK); for (let y = 13.3; y < 14.1; y += 0.2) t.box(W * 0.3, y, W * 0.7, 0.07, 0.12, 0.2, [0.72, 0.68, 0.62]); t.box(W * 0.27, 14.15, W * 0.74, 0.1, -2.5, 0.5, BRICK);
    },
  },
  yogananda: {
    floors: 5, open: 3.4, wall: [1.02, 1.01, 0.99],
    draw(d) {
      const { q, W, f } = d, t = tools(d), o1 = q.o0 + q.opening, place = q.place!, split = W * 0.54, WOOD = [0.27, 0.14, 0.1], ORANGE = [0.95, 0.38, 0.14];
      // Street: glass either side of the doors, under a dark wood edge.
      t.pane(0.4, 0.1, q.o0 - 0.6, 2.35, 0.05, 2, [0.14, 0.17, 0.18], [0.2, 0.15, 0.13]); t.pane(o1 + 0.2, 0.1, W - o1 - 0.6, 2.35, 0.05, 3, [0.14, 0.17, 0.18], [0.2, 0.15, 0.13]);
      t.box(0, q.height + 0.02, W, 0.62, 0, 0.75, WOOD);
      // The real steps are tall; the ground is level in the game, so these are only treads, with their rails and the red ramp.
      const deep = Math.min(1.5, q.gap - 2); for (const k of [0, 1]) t.box(q.o0 - 1.2, 0, q.opening + 2.4, 0.025 + k * 0.02, 0, deep * (k ? 0.55 : 1), k ? [0.56, 0.55, 0.54] : [0.42, 0.42, 0.43]);
      f.box(o1 + 1.6, 0, W - o1 - 1.7, 0.02, 0, deep + 0.3, PLAIN, BRICK, 1);
      for (const x of [q.o0 - 0.5, o1 + 0.45]) { for (const y of [0.45, 0.88]) t.box(x, y, 0.05, 0.05, 0.1, deep, STEEL); for (const z of [0.1, deep - 0.05]) t.box(x, 0, 0.05, 0.9, z, z + 0.05, STEEL); t.stop(x, x + 0.05, 0.1, deep, 0.95); }
      // First floor: the white name board, and dark wood slats round a coloured picture.
      t.board(q, place.id, place.name, place.kn, place.sign, 0.15, 3.3, split - 0.3, 3, 0.3);
      t.box(split, 3.14, W - split, 3.5, 0, 0.22, WOOD, 0.85); for (let y = 3.24; y < 6.55; y += 0.22) t.box(split + 0.05, y, W - split - 0.1, 0.13, 0.22, 0.26, [0.36, 0.19, 0.13]);
      const HUES = [[0.2, 0.55, 0.3], [0.75, 0.7, 0.2], [0.2, 0.35, 0.65], [0.6, 0.25, 0.6], [0.85, 0.45, 0.15], [0.15, 0.55, 0.55]], pw = (W - split - 1.6) / HUES.length;
      t.box(split + 0.7, 3.95, pw * 6 + 0.2, 1.9, 0.26, 0.32, [0.1, 0.1, 0.11]); HUES.forEach((tint, k) => f.rect(split + 0.8 + k * pw, 4.05, pw, 1.7, 0.34, PLAIN, [0, 0, 0.2, 0.2], 0.55, 1.1, tint));
      // Above: one tall blue window in an orange frame, small boxed windows round it.
      const x = W * 0.36, w = 1.75; t.pane(x, 7.1, w, 6.6, 0.05, 1, [0.12, 0.34, 0.6], [0.2, 0.3, 0.4]);
      for (const xx of [x - 0.22, x + w]) t.box(xx, 6.9, 0.22, 7, 0, 0.16, ORANGE); for (const y of [6.9, 10.3, 13.68]) t.box(x - 0.22, y, w + 0.44, 0.22, 0, 0.17, ORANGE);
      for (const cx of [W * 0.14, W * 0.75]) for (const y of [7.6, 10.9]) { f.photo(cx, y, 1.15, 1.15, 0.05, "win_white"); for (const xx of [cx - 0.14, cx + 1.15]) t.box(xx, y - 0.14, 0.14, 1.43, 0, 0.4, WHITE); for (const yy of [y - 0.14, y + 1.15]) t.box(cx - 0.14, yy, 1.43, 0.14, 0, 0.4, WHITE); }
      t.pane(W * 0.56, 14.2, W * 0.42, 1.5, 0.06, 4, [0.45, 0.58, 0.6]);
    },
  },
};
