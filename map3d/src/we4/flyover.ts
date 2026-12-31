import { project } from "../game/geo.ts";
import type { P } from "./walls.ts";

/** Deve Gowda flyover: Ring Road's through lanes, raised over the 30th Main junction. The line runs midway between the
 *  two carriageways on the map; the side roads stay on the ground. */
const O = project(12.92218, 77.55995);
const LINE: P[] = [[-134, 3], [-65.5, -19], [-54, -22], [-33.5, -27], [11.5, -34], [47, -39.5], [69, -42.5], [91, -47], [135.5, -57]].map(([e, n]) => ({ x: O.x + e, z: -(O.y + n) }));
const RUN = LINE.map(() => 0); for (let i = 1; i < LINE.length; i++) RUN[i] = RUN[i - 1] + Math.hypot(LINE[i].x - LINE[i - 1].x, LINE[i].z - LINE[i - 1].z);
export const LENGTH = RUN[RUN.length - 1], HALF = 7.6, DECK_H = 5.7, SLAB = 0.9;
const UP: [number, number] = [6, 144], DOWN: [number, number] = [192, LENGTH - 3];
const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const heightAt = (s: number) => DECK_H * smooth(UP[0], UP[1], s) * (1 - smooth(DOWN[0], DOWN[1], s));
/** A point `lat` metres to the right of the middle (right when facing east), `s` metres along. */
export function deckPoint(s: number, lat = 0): P & { dx: number; dz: number } {
  let i = 1; while (i < LINE.length - 1 && RUN[i] < s) i++; const a = LINE[i - 1], b = LINE[i], L = RUN[i] - RUN[i - 1], t = (s - RUN[i - 1]) / L, d = (k: number) => { const p = LINE[Math.max(0, k - 1)], q = LINE[Math.min(LINE.length - 1, k)], l = Math.hypot(q.x - p.x, q.z - p.z) || 1; return { x: (q.x - p.x) / l, z: (q.z - p.z) / l }; };
  // Turn the cross line smoothly through each bend, so the edges have no steps.
  const c = d(i), e = t < 0.5 ? d(Math.max(1, i - 1)) : d(Math.min(LINE.length - 1, i + 1)), w = Math.abs(t - 0.5), x = c.x * (1 - w) + e.x * w, z = c.z * (1 - w) + e.z * w, l = Math.hypot(x, z) || 1, dx = x / l, dz = z / l;
  return { x: a.x + (b.x - a.x) * t - dz * lat, z: a.z + (b.z - a.z) * t + dx * lat, dx, dz };
}
const X0 = Math.min(...LINE.map((p) => p.x)) - 20, X1 = Math.max(...LINE.map((p) => p.x)) + 20, Z0 = Math.min(...LINE.map((p) => p.z)) - 20, Z1 = Math.max(...LINE.map((p) => p.z)) + 20;
/** Where a spot is relative to the flyover, or null when it is nowhere near. */
export function onLine(x: number, z: number): { s: number; lat: number } | null {
  if (x < X0 || x > X1 || z < Z0 || z > Z1) return null; let best = { s: 0, lat: 0, d: Infinity };
  for (let i = 1; i < LINE.length; i++) { const a = LINE[i - 1], b = LINE[i], L = RUN[i] - RUN[i - 1], ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, t = (x - a.x) * ux + (z - a.z) * uz, k = Math.max(0, Math.min(L, t)), d = Math.hypot(x - a.x - ux * k, z - a.z - uz * k); if (d < best.d) best = { s: RUN[i - 1] + k, lat: (x - a.x) * -uz + (z - a.z) * ux, d }; }
  return best.d < 14 && best.s > 0 && best.s < LENGTH ? best : null;
}
/** Height of the deck above the ground at a spot, or null off the deck. */
export function deckAt(x: number, z: number): number | null { const q = onLine(x, z); return q && Math.abs(q.lat) <= HALF ? heightAt(q.s) : null; }
/** What someone whose feet are `feet` above the ground stands on here: the deck, or the ground below it.
 *  Whoever was on the deck (`was` above the ground) stays on it, however long the last frame took. */
export function floorAt(x: number, z: number, feet: number, was = 0) { const h = deckAt(x, z); return h !== null && (feet >= h - 0.7 || (was > 0 && Math.abs(h - was) < 2)) ? h : 0; }
/** Keeps somebody up on the deck inside the parapets and off the middle barrier. */
export function holdOnDeck(x: number, z: number, radius: number): P | null {
  const q = onLine(x, z); if (!q || heightAt(q.s) < 0.3) return null; const side = q.lat < 0 ? -1 : 1, lat = side * Math.min(HALF - 0.35 - radius, Math.max(0.2 + radius, Math.abs(q.lat)));
  return Math.abs(lat - q.lat) < 1e-3 ? null : deckPoint(q.s, lat);
}
/** Which side of the middle a stretch of road from a to b runs on when it is one of the through lanes; 0 for any other road. */
export function throughSide(x: number, z: number, a: P, b: P): -1 | 0 | 1 {
  const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz); if (L < 0.01) return 0; const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (L * L))), q = onLine(a.x + dx * t, a.z + dz * t); if (!q || Math.abs(q.lat) > 6) return 0;
  const d = deckPoint(q.s); return Math.abs((dx * d.dx + dz * d.dz) / L) < 0.9 ? 0 : q.lat < 0 ? -1 : 1;
}
/** Traffic driving from a to b: its height, and on the flyover a lane that fits between barrier and parapet. */
export function rideAt(x: number, z: number, a?: P, b?: P): P & { y: number } {
  const side = a && b ? throughSide(x, z, a, b) : 0, q = side ? onLine(x, z) : null; if (!q) return { x, z, y: 0 }; const want = side * Math.max(1.9, Math.min(5.7, q.lat * side)), k = smooth(0, 18, q.s) * (1 - smooth(LENGTH - 18, LENGTH, q.s)), p = deckPoint(q.s, q.lat + (want - q.lat) * k);
  return { x: p.x, z: p.z, y: heightAt(q.s) };
}
/** Pillars, clear of the crossing roads. */
export const PIERS = [104, 122, 140, 192, 210, 226].map((s) => ({ s, ...deckPoint(s), h: heightAt(s) })).filter((p) => p.h > 2.9);
/** How far off the ground the player is standing; read by the vehicle they drive. */
export const heroLift = { y: 0 };
