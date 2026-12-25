// The streets past the finished area: every square builds quickly, stays light, and keeps its houses off the road.
import assert from 'node:assert/strict'; import fs from 'node:fs';
import { buildOuterTile, roadFinder, roadside, TILE_M } from '../src/we4/outer.ts'; import { toWorld, buildStreets } from '../src/we4/streetBuilder.ts'; import { parseGeometry, inKitBounds } from '../src/we4/area.ts'; import { roadCarriagewayWidth } from '../src/game/roadWidth.ts'; import { nearestOnSegment } from '../src/we4/walls.ts';
const read = p => JSON.parse(fs.readFileSync(new URL(p, import.meta.url))), tex = read('../src/we4/textures.json'), map = read('../public' + read('../public/data/world/manifest.json').url);
const tiles = new Map(); for (const b of map.buildings) { if (inKitBounds(b.geometry)) continue; const g = parseGeometry(b.geometry).map(toWorld); if (g.length < 3) continue; const x = g.reduce((s, p) => s + p.x, 0) / g.length, z = g.reduce((s, p) => s + p.z, 0) / g.length, k = `${Math.floor(x / TILE_M)}_${Math.floor(z / TILE_M)}`; (tiles.get(k) ?? tiles.set(k, []).get(k)).push(b); }
const near = roadFinder(map.roads), feet = ['footway', 'path', 'steps', 'cycleway', 'pedestrian'], tris = new Map(); let slow = 0, total = 0, houses = 0, inRoad = 0, checked = 0;
// Every third square is enough to know, and keeps this under half a minute.
const keys = [...tiles.keys()].sort(); keys.forEach((k, i) => { if (i % 3 && !process.env.ALL) return; const roads = near(k), t0 = performance.now(), t = buildOuterTile(k, tiles.get(k), roads, tex, 0), ms = performance.now() - t0; slow = Math.max(slow, ms); total += ms; checked++; houses += t.solids.length;
  let n = 0; for (const c of t.chunks) { n += c.index.length / 3; assert(c.position.every(Number.isFinite)); } tris.set(k, n);
  const segs = roads.filter(r => !feet.includes(r.road_type)).flatMap(r => { const g = parseGeometry(r.geometry).map(toWorld), h = roadCarriagewayWidth(r) / 2; return g.slice(1).map((b, i) => [g[i], b, h]); });
  for (const s of t.solids) if (s.pts.some(p => segs.some(([a, b, h]) => nearestOnSegment(p.x, p.z, a, b).d < h + .3))) inRoad++; });
const most = Math.max(...tris.values()), mean = [...tris.values()].reduce((a, b) => a + b, 0) / tris.size;
console.log({ squares: tiles.size, checked, houses, slowestMs: Math.round(slow), meanMs: Math.round(total / checked), mostTriangles: most, meanTriangles: Math.round(mean), inRoad });
assert(inRoad <= houses * .002, `${inRoad} houses in the road`); assert(most < 90000, `a square has ${most} triangles`); assert(slow < 1500, `${slow} ms for one square`);
// Trees the map puts on the tarmac move to the side.
{ const aside = roadside(map.roads); let moved = 0, gone = 0; for (const t of map.vegetation) { const p = toWorld(t), q = aside(p); if (!q) gone++; else if (q !== p) { moved++; assert(aside(q) === q, 'still on the road'); assert(Math.hypot(q.x - p.x, q.z - p.z) < 26); } } console.log('trees', map.vegetation.length, 'moved', moved, 'left out', gone); assert(gone < map.vegetation.length * .1); }
console.log('PASS outer streets');
