import type { Chunk, TextureInfo } from "./mesher.ts";
import { buildStreets, dressRoads, FOOT_ROADS, inArea, RoadIndex, toWorld, type Thing } from "./streetBuilder.ts";
import { meshThings, type CardChunk, type Lamp } from "./dressing.ts";
import { parseGeometry } from "./area.ts";
import { roadCarriagewayWidth } from "../game/roadWidth.ts";
import type { P } from "./walls.ts";

/** The neighbourhood outside the finished area is built one square at a time, as you come near. */
export const TILE_M = 150;
type Packed<T> = { [K in keyof T]: K extends "index" ? Uint32Array : T[K] extends number[] ? Float32Array : T[K] };
export type Post = { a: P; b: P; half: number; top: number };
export type OuterTile = { key: string; chunks: Packed<Chunk>[]; solids: { id: string; pts: P[]; top: number }[]; /** Kerbs, poles and pots; leaves; and what else stands along the road. */ props: Packed<Chunk>[]; foliage: Packed<CardChunk>[]; wires: Float32Array; shadows: number[]; lamps: Lamp[]; things: Thing[]; posts: Post[] };

/** Joins blocks into one, so a whole square costs a single draw. */
function join<T extends { key: string; index: number[] }>(key: string, list: T[]): T[] {
  if (list.length < 2) return list; const out: any = { key };
  for (const name of Object.keys(list[0])) if (name !== "key") out[name] = [];
  for (const c of list as any[]) { const from = out.position.length / 3; for (const name of Object.keys(out)) if (name !== "key") for (const v of c[name]) out[name].push(name === "index" ? v + from : v); }
  return [out];
}
const pack = <T extends { key: string }>(c: T): Packed<T> => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, !Array.isArray(v) ? v : k === "index" ? Uint32Array.from(v) : Float32Array.from(v)])) as Packed<T>;

/** `around`: outlines of houses just outside the square; `trees`: trees the map already has. Nothing new is put on either. */
export function buildOuterTile(key: string, buildings: any[], roads: any[], tex: TextureInfo, base: number, around: P[][] = [], trees: P[] = []): OuterTile {
  const city = buildStreets(buildings, roads, tex, { base, anywhere: true }), solids = city.outlines.map((o) => ({ ...o, top: 60 })), [gx, gz] = key.split("_").map(Number), x0 = gx * TILE_M, z0 = gz * TILE_M;
  for (const pts of around) city.walls.addPolygon(pts);
  for (const t of trees) city.walls.addPolygon([{ x: t.x - 0.4, z: t.z - 0.4 }, { x: t.x + 0.4, z: t.z - 0.4 }, { x: t.x, z: t.z + 0.5 }]);
  const things = dressRoads(roads, city, (x, z, m = 0) => x >= x0 + m && x < x0 + TILE_M - m && z >= z0 + m && z < z0 + TILE_M - m && !inArea(x, z)), d = meshThings(city, things, base);
  return { key, chunks: city.chunks.map(pack), solids, props: join(key, d.props).map(pack), foliage: join(key, d.foliage).map(pack), wires: Float32Array.from(d.wires), shadows: d.shadows, lamps: d.lamps, things, posts: city.walls.segments.map((w) => ({ a: w.pts[0], b: w.pts[1], half: w.half, top: w.top })) };
}
/** What is parked outside the finished area right now, square by square (drawn by ParkedVehicles). */
export const parkedOutside = new Map<string, Thing[]>();
/** Finds the outlines of houses that stand just outside a square but near enough to matter. */
export function neighbours(buildings: any[]) {
  const homes = new Map<string, { pts: P[]; x0: number; x1: number; z0: number; z1: number }[]>();
  for (const b of buildings) {
    const pts = parseGeometry(b.geometry).map(toWorld); if (pts.length < 3) continue; const x = pts.map((p) => p.x), z = pts.map((p) => p.z);
    const h = { pts, x0: Math.min(...x), x1: Math.max(...x), z0: Math.min(...z), z1: Math.max(...z) }, k = tileOf(pts), l = homes.get(k); if (l) l.push(h); else homes.set(k, [h]);
  }
  return (key: string, pad = 3) => {
    const [gx, gz] = key.split("_").map(Number), x = gx * TILE_M, z = gz * TILE_M, out: P[][] = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i || j) for (const h of homes.get(`${gx + i}_${gz + j}`) ?? []) if (h.x1 > x - pad && h.x0 < x + TILE_M + pad && h.z1 > z - pad && h.z0 < z + TILE_M + pad) out.push(h.pts);
    return out;
  };
}
export const tileOf = (pts: P[]) => `${Math.floor(pts.reduce((s, p) => s + p.x, 0) / pts.length / TILE_M)}_${Math.floor(pts.reduce((s, p) => s + p.z, 0) / pts.length / TILE_M)}`;
/** Finds the roads that touch a square, long straight ones included. */
export function roadFinder(roads: any[]) {
  const all = roads.map((r) => { const g = parseGeometry(r.geometry).map(toWorld), x = g.map((p) => p.x), z = g.map((p) => p.z); return { r: { id: r.id, geometry: r.geometry, road_type: r.road_type, width: r.width, width_source: r.width_source, lanes: r.lanes, name: r.name }, x0: Math.min(...x), x1: Math.max(...x), z0: Math.min(...z), z1: Math.max(...z) }; });
  return (key: string, pad = 40) => { const [gx, gz] = key.split("_").map(Number), x = gx * TILE_M, z = gz * TILE_M; return all.filter((q) => q.x1 > x - pad && q.x0 < x + TILE_M + pad && q.z1 > z - pad && q.z0 < z + TILE_M + pad).map((q) => q.r); };
}
/** Moves something that the map puts on the tarmac to the roadside, or returns null if there is no room for it. */
export function roadside(roads: any[], clear = 0.9) {
  const index = new RoadIndex(); for (const r of roads) if (!FOOT_ROADS.includes(r.road_type)) { const g = parseGeometry(r.geometry).map(toWorld); for (let i = 1; i < g.length; i++) index.add(g[i - 1], g[i], roadCarriagewayWidth(r) / 2); }
  return (p: P): P | null => {
    if (index.edge(p.x, p.z) >= clear) return p;
    const q = index.nearest(p.x, p.z), d = Math.max(q.d, 1e-3), nx = q.d < 1e-3 ? 1 : (p.x - q.x) / d, nz = q.d < 1e-3 ? 0 : (p.z - q.z) / d, reach = q.half + clear + 0.05;
    for (const s of [1, -1]) { const at = { x: q.x + nx * reach * s, z: q.z + nz * reach * s }; if (index.edge(at.x, at.z) >= clear) return at; }
    return null;
  };
}
