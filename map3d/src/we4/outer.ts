import type { Chunk, TextureInfo } from "./mesher.ts";
import { buildStreets, FOOT_ROADS, RoadIndex, toWorld } from "./streetBuilder.ts";
import { parseGeometry } from "./area.ts";
import { roadCarriagewayWidth } from "../game/roadWidth.ts";
import type { P } from "./walls.ts";

/** The neighbourhood outside the finished area is built one square at a time, as you come near. */
export const TILE_M = 150;
export type OuterTile = { key: string; chunks: (Omit<Chunk, "position" | "normal" | "uv" | "layer" | "color" | "index"> & { position: Float32Array; normal: Float32Array; uv: Float32Array; layer: Float32Array; color: Float32Array; index: Uint32Array })[]; solids: { id: string; pts: P[]; top: number }[] };

export function buildOuterTile(key: string, buildings: any[], roads: any[], tex: TextureInfo, base: number): OuterTile {
  const city = buildStreets(buildings, roads, tex, { base, anywhere: true }), f = (a: number[]) => Float32Array.from(a);
  return { key, chunks: city.chunks.map((c) => ({ key: c.key, position: f(c.position), normal: f(c.normal), uv: f(c.uv), layer: f(c.layer), color: f(c.color), index: Uint32Array.from(c.index) })), solids: city.outlines.map((o) => ({ ...o, top: 60 })) };
}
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
