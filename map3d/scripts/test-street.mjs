import assert from 'node:assert/strict';
import fs from 'node:fs';
import { layoutFacade, FLOOR_M } from '../src/we4/facade.ts';
import { WallIndex } from '../src/we4/walls.ts';
import { buildStreets, dressRoads } from '../src/we4/streetBuilder.ts';
import { meshThings } from '../src/we4/dressing.ts';
import { CHUNK_M, HOUSES_M, THINGS_M } from '../src/we4/mesher.ts';
import { AREA, onOpenPlot, WE4_ROAD_IDS, isInWe4Area, inKitBounds } from '../src/we4/area.ts';
import { moodAt, sunAt } from '../src/we4/mood.ts';
import { roadCarriagewayWidth } from '../src/game/roadWidth.ts';
import { project } from '../src/game/geo.ts';
const tex = JSON.parse(fs.readFileSync(new URL('../src/we4/textures.json', import.meta.url)));
const names = new Set(tex.layers.map(l => l.name));

// Facades
const walls = new Set();
for (let i = 0; i < 400; i++) {
  const input = { id: `building_${1000 + i}`, widthM: 2 + (i % 23), levels: 1 + (i % 6) }, ps = layoutFacade(input);
  assert.deepEqual(ps, layoutFacade(input), 'same building, same facade');
  assert(ps.some(p => p.y < FLOOR_M && ['door', 'gate', 'stairs'].includes(p.kind)), 'a way in at street level');
  for (const p of ps) {
    assert(names.has(p.tex), `unknown texture ${p.tex}`);
    assert(p.x >= -1e-6 && p.x + p.w <= input.widthM + 1e-6 && p.y >= 0 && p.y + p.h <= input.levels * FLOOR_M + 1e-6, `inside facade ${JSON.stringify(p)}`);
  }
  const solid = ps.filter(p => p.kind !== 'wall');
  for (let a = 0; a < solid.length; a++) for (let b = a + 1; b < solid.length; b++) {
    const p = solid[a], q = solid[b];
    assert(p.x + p.w <= q.x + 1e-6 || q.x + q.w <= p.x + 1e-6 || p.y + p.h <= q.y + 1e-6 || q.y + q.h <= p.y + 1e-6, `overlap ${JSON.stringify([p, q])}`);
  }
  if (i < 20) walls.add(ps.find(p => p.kind === 'wall').tex);
}
assert(walls.size >= 6, `20 neighbours need 6+ walls, got ${walls.size}`);
console.log('PASS facades: stable, inside bounds, no overlaps, varied, always a way in');

// Collision against slanted houses and thin walls
const idx = new WallIndex();
idx.addPolygon([{ x: 0, z: 0 }, { x: 10, z: 4 }, { x: 6, z: 14 }, { x: -4, z: 10 }]);
idx.addSegment({ x: 30, z: 0 }, { x: 30, z: 10 }, .1);
assert.equal(idx.resolve(9.5, .5, .4), null, 'open air beside a slanted house must be walkable');
const inside = idx.resolve(3, 7, .4); assert(inside, 'inside a house is pushed out'); assert.equal(idx.resolve(inside.x, inside.z, .39), null);
const near = idx.resolve(30.2, 5, .4); assert(near && near.x >= 30.49, 'thin wall holds'); assert.equal(idx.resolve(31, 5, .4), null);
console.log('PASS collision follows real wall angles');

assert(idx.blocksView(3, 7, .3)); assert(!idx.blocksView(20, 7, .3));
assert(sunAt(8)[0] > 0 && sunAt(17)[0] < 0, 'sun rises in the east and sets in the west');
for (let h = 0; h < 24; h += .25) for (const v of Object.values(moodAt(h)).flat()) assert(Number.isFinite(v) && v >= 0, `light at ${h}`);

// The real area
const manifest = JSON.parse(fs.readFileSync(new URL('../public/data/world/manifest.json', import.meta.url)));
const map = JSON.parse(fs.readFileSync(new URL('../public' + manifest.url, import.meta.url)));
const ids = new Set(map.roads.map(r => r.id)); for (const id of WE4_ROAD_IDS) assert(ids.has(id), id);
assert(isInWe4Area(12.9185, 77.5565)); assert(!isInWe4Area(12.905, 77.54));
const t0 = performance.now(), city = buildStreets(map.buildings, map.roads, tex), ms = performance.now() - t0;
let tris = 0; for (const c of city.chunks) { tris += c.index.length / 3; assert(c.position.every(Number.isFinite)); assert.equal(c.position.length / 3, c.layer.length); }
assert(city.houses > 300, `houses ${city.houses}`); assert(city.compounds > 60, `compound walls ${city.compounds}`); 
assert(tris < 700000, `triangles ${tris}`);
// Streets must stay open: walk every story road's centre line.
let blocked = 0, steps = 0;
for (const id of WE4_ROAD_IDS) { const pts = map.roads.find(r => r.id === id).geometry.map(p => { const q = project(p.lat, p.lng); return { x: q.x, z: -q.y }; });
  for (let i = 1; i < pts.length; i++) { const L = Math.hypot(pts[i].x - pts[i-1].x, pts[i].z - pts[i-1].z); for (let d = 0; d < L; d += 1) { steps++; if (city.walls.resolve(pts[i-1].x + (pts[i].x - pts[i-1].x) * d / L, pts[i-1].z + (pts[i].z - pts[i-1].z) * d / L, 1.35)) blocked++; } } }
assert.equal(blocked, 0, `${blocked}/${steps} m of story road blocked`);
// No house may reach over any lane in the area, not just the story roads.
for (const f of city.fronts) assert(f.gap > 3.2, `${f.id} front ${f.gap} m from the centre line`);
const things = dressRoads(map.roads, city);
// (checked again below against the drawn tarmac)
// Measured here from the raw map and the width each road is really drawn at, not from the builder's own numbers.
const tarmac = []; for (const r of map.roads) { if (['footway', 'path', 'steps', 'cycleway', 'pedestrian'].includes(r.road_type)) continue; const g = (typeof r.geometry === 'string' ? JSON.parse(r.geometry) : r.geometry).map(p => { const q = project(p.lat, p.lng); return { x: q.x, z: -q.y }; }), half = roadCarriagewayWidth(r) / 2; for (let i = 1; i < g.length; i++) tarmac.push([g[i - 1], g[i], half]); }
const offTarmac = (x, z) => { let m = Infinity; for (const [a, b, half] of tarmac) { const dx = b.x - a.x, dz = b.z - a.z, k = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(a.x + dx * k - x, a.z + dz * k - z) - half); } return m; };
// Every house, whichever way it faces, stands clear of the tarmac as it is drawn.
{ const inRoad = new Set(); for (const c of city.outlines) for (let i = 0; i < c.pts.length; i++) { const a = c.pts[i], b = c.pts[(i + 1) % c.pts.length], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z))); for (let k = 0; k < n; k++) if (offTarmac(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n) < 0.3) inRoad.add(c.id); }
  assert.equal(inRoad.size, 0, `${inRoad.size} houses stand in the road, first ${[...inRoad][0]}`); }
const onRoad = things.filter(t => offTarmac(t.x, t.z) < 0); assert.equal(onRoad.length, 0, `${onRoad.length} things stand on the tarmac, first ${JSON.stringify(onRoad[0])}`);
if (process.env.HOUSES) { const h = city.chunks.length && map.buildings.filter(b => city.ids.has(b.id)), bad = {}; for (const f of city.fronts) { const w = f.gap; bad[w < 5 ? '<5' : w < 11 ? '5-11' : '11+'] = (bad[w < 5 ? '<5' : w < 11 ? '5-11' : '11+'] ?? 0) + 1; } console.log('fronts by gap', bad, h.length); }
for (const t of things) { assert(!city.walls.resolve(t.x, t.z, .1), `${t.kind} inside a wall`); }
for (const f of city.fronts) assert(!onOpenPlot(map.buildings.find(b => b.id === f.id).geometry), 'open grounds stay open');
const dressed = meshThings(city, things);
let all = 0; for (const c of [...city.chunks, ...dressed.props]) { all += c.index.length / 3; assert(c.position.every(Number.isFinite) && c.color.every(Number.isFinite)); }
for (const c of dressed.foliage) { all += c.index.length / 3; assert(c.position.every(Number.isFinite)); }
// What matters is what is drawn at once: stand anywhere in the area and count the blocks in range.
let most = 0, calls = 0;
const inRange = (list, x, z, far) => list.filter(c => { const [a, b] = c.key.split('_').map(Number); return Math.hypot((a + .5) * CHUNK_M - x, (b + .5) * CHUNK_M - z) < far + CHUNK_M * .7; });
for (const f of city.fronts.filter((_, i) => i % 40 === 0)) {
  const seen = [...inRange(city.chunks, f.a.x, f.a.z, HOUSES_M), ...inRange(dressed.props, f.a.x, f.a.z, THINGS_M), ...inRange(dressed.foliage, f.a.x, f.a.z, THINGS_M + 40)];
  most = Math.max(most, seen.reduce((n, c) => n + c.index.length / 3, 0)); calls = Math.max(calls, seen.length);
}
assert(most < 700000, `triangles in range ${most}`); assert(calls <= 100, `blocks in range ${calls}`); assert(dressed.wires.length > 100);
console.log(`PASS dressing: ${Math.round(all / 1000)}k triangles in all, at most ${Math.round(most / 1000)}k and ${calls} blocks in range`);
const kinds = Object.fromEntries([...new Set(things.map(t => t.kind))].map(k => [k, things.filter(t => t.kind === k).length]));
for (const k of ['tree', 'pole', 'scooter', 'car', 'pots']) assert(kinds[k] > 8, `${k}: ${kinds[k]}`);
console.log(`PASS real streets: ${city.houses} houses, ${city.compounds} compound walls, ${Math.round(tris / 1000)}k triangles, ${city.chunks.length} chunks, ${Math.round(ms)} ms, story roads clear`, kinds);
