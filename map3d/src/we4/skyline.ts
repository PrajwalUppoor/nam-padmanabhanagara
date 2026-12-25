import { project } from "../game/geo.ts";
import { seeded } from "./random.ts";
import type { P } from "./walls.ts";

/** Hanumagiri ridge with the four Promont towers, in metres from its middle: x east, y up, z south. */
const at = (lat: number, lng: number): P => { const q = project(lat, lng); return { x: q.x, z: -q.y }; };
export const PROMONT = at(12.9206, 77.5368);
/** Where each tower stands on the map, north to south, and its floors. Two round drums each. */
export const TOWERS = [{ id: "building_766650739", name: "Almora", x: 55, z: -105, floors: 25 }, { id: "building_766650740", name: "Elana", x: 31, z: -39, floors: 23 }, { id: "building_766650741", name: "Altezza", x: 5, z: 37, floors: 26 }, { id: "building_766650742", name: "Altura", x: -28, z: 113, floors: 24 }];
export const DRUMS = [{ dx: 0, dz: -8, r: 14.5, less: 0 }, { dx: -4, dz: 13, r: 12.5, less: 3 }];
const FLOOR_M = 3.35, RIDGE = 74, TOP = RIDGE + 10;
const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const bearingFrom = (p: P) => ((Math.atan2(PROMONT.x - p.x, -(PROMONT.z - p.z)) * 180) / Math.PI + 360) % 360;

/** How to draw it from a given distance. Far off it is moved closer and made smaller by the same amount, so it looks the same but
 *  stays inside the drawing range. The map is flat, so the hill is raised and everything is drawn larger from afar, the way a long lens
 *  sees it. All of that has gone by the time you walk up: then the towers have their true size and place. */
export function viewOf(d: number) { return { k: Math.min(1, 560 / Math.max(d, 1)), grow: 1 + 1.3 * smooth(700, 2050, d), lift: smooth(450, 1150, d) }; }
export function elevationOf(d: number, what: "foot" | "top", eye = 2) { const v = viewOf(d), y = RIDGE * v.lift + (what === "top" ? 10 + 26 * FLOOR_M : 0); return (Math.atan2(y * v.grow - eye, d) * 180) / Math.PI; }

export type Skin = { position: Float32Array; normal: Float32Array; color: Float32Array; uv: Float32Array; /** Height of the hill under this corner. */ base: Float32Array; /** 0 plain, 1 tower wall, 2 wall of windows. */ kind: Float32Array; index: Uint32Array };
class Skinner {
  p: number[] = []; n: number[] = []; c: number[] = []; u: number[] = []; b: number[] = []; k: number[] = []; i: number[] = [];
  at(x: number, y: number, z: number, n: number[], c: number[], u: number, v: number, base: number, kind: number) { this.p.push(x, y, z); this.n.push(...n); this.c.push(...c); this.u.push(u, v); this.b.push(base); this.k.push(kind); return this.b.length - 1; }
  box(x: number, y: number, z: number, w: number, h: number, d: number, yaw: number, c: number[], base: number, kind: number, cell = [3.2, 3.1]) {
    const s = Math.sin(yaw), q = Math.cos(yaw), put = (a: number, b: number) => [x + q * a + s * b, z - s * a + q * b];
    for (const [nx, nz, len, deep] of [[0, 1, w, d], [0, -1, w, d], [1, 0, d, w], [-1, 0, d, w]]) {
      const tx = nz, tz = -nx, m = [q * nx + s * nz, 0, -s * nx + q * nz], ids: number[] = [];
      for (const [e, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const [px, pz] = put((nx * deep + tx * e * len) / 2, (nz * deep + tz * e * len) / 2); ids.push(this.at(px, y + t * h, pz, m, c, ((e + 1) / 2) * Math.max(1, Math.round(len / cell[0])), t * Math.max(1, Math.round(h / cell[1])), base, kind)); }
      this.i.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
    }
    const lid = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => { const [px, pz] = put((a * w) / 2, (b * d) / 2); return this.at(px, y + h, pz, [0, 1, 0], c, 0, 0, base, 0); }); this.i.push(lid[0], lid[1], lid[2], lid[0], lid[2], lid[3]);
  }
  drum(x: number, z: number, r: number, y0: number, y1: number, c: number[], base: number, kind: number, rooms: number, floors: number, seg = 32) {
    const first = this.b.length; for (let s = 0; s <= seg; s++) { const a = (s / seg) * Math.PI * 2, nx = Math.sin(a), nz = Math.cos(a); this.at(x + nx * r, y0, z + nz * r, [nx, 0, nz], c, (s / seg) * rooms, 0, base, kind); this.at(x + nx * r, y1, z + nz * r, [nx, 0, nz], c, (s / seg) * rooms, floors, base, kind); }
    for (let s = 0; s < seg; s++) { const a = first + s * 2; this.i.push(a, a + 2, a + 3, a, a + 3, a + 1); }
    const mid = this.at(x, y1, z, [0, 1, 0], c, 0, 0, base, 0), rim = this.b.length; for (let s = 0; s <= seg; s++) { const a = (s / seg) * Math.PI * 2; this.at(x + Math.sin(a) * r, y1, z + Math.cos(a) * r, [0, 1, 0], c, 0, 0, base, 0); } for (let s = 0; s < seg; s++) this.i.push(mid, rim + s, rim + s + 1);
  }
  done(): Skin { const f = (a: number[]) => Float32Array.from(a); return { position: f(this.p), normal: f(this.n), color: f(this.c), uv: f(this.u), base: f(this.b), kind: f(this.k), index: Uint32Array.from(this.i) }; }
}
/** Smooth bumps, the same every time. */
function bumps(x: number, z: number) {
  const h = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5; return s - Math.floor(s); }, one = (u: number, v: number) => { const i = Math.floor(u), j = Math.floor(v), a = smooth(0, 1, u - i), b = smooth(0, 1, v - j); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
  return one(x / 90, z / 90) * 0.55 + one(x / 38 + 7, z / 38) * 0.3 + one(x / 15, z / 15 + 3) * 0.15 - 0.5;
}
/** Ground height of the hill: flat under the towers, a scrub slope to the east, a long shoulder falling away south, where the sun sets. */
export function hillAt(x: number, z: number) {
  const along = z > 0 ? 1 - 0.42 * smooth(150, 330, z) - 0.58 * smooth(380, 860, z) : 1 - 0.3 * smooth(-150, -320, z) - 0.7 * smooth(-340, -760, z);
  const across = x > 0 ? 1 - smooth(75, 370, x) : 1 - smooth(-90, -330, x), flat = smooth(70, 130, Math.max(Math.abs(x) - 10, 0)) + smooth(130, 200, Math.abs(z));
  return Math.max(0, RIDGE * along * across + bumps(x, z) * 20 * Math.min(1, flat) * Math.min(1, along * across * 3));
}
export function buildSkyline() {
  const t = new Skinner(), pale = [0.86, 0.83, 0.78], crown = [0.2, 0.19, 0.2];
  for (const q of TOWERS) for (const d of DRUMS) {
    const n = q.floors - d.less, x = q.x + d.dx, z = q.z + d.dz, y = TOP; t.drum(x, z, d.r, y - 10, y, pale, RIDGE, 0, 1, 1); t.drum(x, z, d.r, y, y + n * FLOOR_M, pale, RIDGE, 1, 18, n);
    t.drum(x, z, d.r - 0.8, y + n * FLOOR_M + 1.6, y + n * FLOOR_M + 2.5, crown, RIDGE, 0, 1, 1); t.drum(x, z, d.r * 0.5, y + n * FLOOR_M, y + n * FLOOR_M + 4.4, pale, RIDGE, 0, 1, 1, 16);
  }
  const h = new Skinner(), r = seeded("hanumagiri"), NX = 44, NZ = 96, X0 = -330, X1 = 430, Z0 = -780, Z1 = 880, gx = (i: number) => X0 + ((X1 - X0) * i) / NX, gz = (j: number) => Z0 + ((Z1 - Z0) * j) / NZ;
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const x = gx(i), z = gz(j), y = hillAt(x, z), nx = hillAt(x - 6, z) - hillAt(x + 6, z), nz = hillAt(x, z - 6) - hillAt(x, z + 6), l = Math.hypot(nx, 12, nz), g = bumps(x * 2.2 + 50, z * 2.2) + r() * 0.16;
    h.at(x, y, z, [nx / l, 12 / l, nz / l], g > 0.12 ? [0.42, 0.29, 0.19] : g > -0.02 ? [0.3, 0.27, 0.14] : [0.16, 0.2, 0.09], 0, 0, y, 0);
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; h.i.push(a, b, b + 1, a, b + 1, a + 1); }
  // The long white deck the towers stand on, on its columns, following the line of the towers.
  const yaw = Math.atan2(TOWERS[0].x - TOWERS[3].x, TOWERS[0].z - TOWERS[3].z), s = Math.sin(yaw), c = Math.cos(yaw), mx = 16, mz = 4, deck = [0.8, 0.77, 0.72];
  for (const y of [0, 4.6, 9.2]) h.box(mx + 12, RIDGE + y, mz, 34, 0.9, 296, yaw, deck, RIDGE, 0); h.box(mx + 8, RIDGE - 4, mz, 24, 13, 290, yaw, [0.24, 0.22, 0.22], RIDGE, 0);
  for (let i = -24; i <= 24; i++) h.box(mx + 12 + s * i * 6 + c * 16.4, RIDGE - 6, mz + c * i * 6 - s * 16.4, 0.9, 15, 0.9, yaw, deck, RIDGE, 0);
  // Scrub and small trees along the slope, so the edge against the sky is not smooth.
  for (let i = 0; i < 420; i++) { const x = -60 + r() * 400, z = -640 + r() * 1360, y = hillAt(x, z); if (y < 8 || (Math.abs(z) < 165 && x < 62)) continue; const w = 4 + r() * 6, k = 0.7 + r() * 0.5; h.drum(x, z, w / 2, y - 1, y + w * (0.45 + r() * 0.4), [0.13 * k, 0.17 * k, 0.075 * k], y, 0, 1, 1, 6); }
  // Grey five-floor flats in rows below, then the painted houses of the valley.
  for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) { const x = 318 + row * 38, z = -215 + i * 52 + row * 20, y = Math.min(hillAt(x - 9, z), hillAt(x + 9, z)); h.box(x, y - 2, z, 17, 17.5, 38, 0.06, [0.56, 0.56, 0.57], y, 2); h.box(x, y + 15.5, z + 8, 5, 3, 6, 0.06, [0.5, 0.5, 0.5], y, 0); }
  const paint = [[0.7, 0.44, 0.33], [0.42, 0.56, 0.48], [0.76, 0.7, 0.58], [0.62, 0.36, 0.32], [0.75, 0.64, 0.4], [0.46, 0.55, 0.66], [0.8, 0.77, 0.72], [0.66, 0.5, 0.54]];
  for (let i = 0; i < 190; i++) { const x = 392 + r() * 36, z = -760 + i * 8.6 + r() * 4, f = 2 + Math.floor(r() * 3); h.box(x, -2, z, 8 + r() * 5, 2 + f * 3.1, 8 + r() * 5, r() * 0.3, paint[Math.floor(r() * paint.length)], 0, 2); }
  return { towers: t.done(), hill: h.done() };
}
