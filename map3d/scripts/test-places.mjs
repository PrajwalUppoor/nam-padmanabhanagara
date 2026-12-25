import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildStreets, dressRoads, toWorld } from '../src/we4/streetBuilder.ts';
import { BUNK, FILLING, PLANTERS, bunkAt, onForecourt } from '../src/we4/bunk.ts';
import { PLACES, counterOffer } from '../src/we4/places.ts';
const read = p => JSON.parse(fs.readFileSync(new URL(p, import.meta.url)));
const tex = read('../src/we4/textures.json'), map = read('../public' + read('../public/data/world/manifest.json').url);
const city = buildStreets(map.buildings, map.roads, tex), R = 0.4;
const named = new Map(city.rooms.filter(r => r.place).map(r => [r.place.id, r]));
const missing = PLACES.filter(p => !named.has(p.id)).map(p => p.id); assert.deepEqual(missing, [], 'every named place can be entered');
const things = dressRoads(map.roads, city);
const line = (a, b, f) => { const L = Math.hypot(b.x - a.x, b.z - a.z); for (let d = 0; d <= L; d += .1) f(a.x + (b.x - a.x) * d / L, a.z + (b.z - a.z) * d / L); };
for (const r of city.rooms) {
  const name = r.place?.id ?? r.id, q = city.roads.nearest(r.door.x, r.door.z);
  assert(q.d - q.half < 17.3 || name === 'lakshmikantha_temple', `${name}: no road near the door`); // that temple stands inside the park
  // Walk: just off the road, straight to the door, then to the middle of the room.
  const out = { x: r.door.x + r.n.x * Math.max(.6, r.gap - 3), z: r.door.z + r.n.z * Math.max(.6, r.gap - 3) };
  for (const [a, b] of [[out, r.door], [r.door, r.spot]]) line(a, b, (x, z) => {
    assert(!city.walls.resolve(x, z, R), `${name}: blocked at the way in`);
    for (const t of things) assert(Math.hypot(t.x - x, t.z - z) > .55, `${name}: ${t.kind} in the doorway`);
  });
  assert(r.w * r.d >= 7, `${name}: room too small ${r.w.toFixed(1)}x${r.d.toFixed(1)}`);
  // The rest of the front wall still stops you.
  const p = { x: r.door.x + r.r.x * (r.opening / 2 + .15) - r.n.x * .1, z: r.door.z + r.r.z * (r.opening / 2 + .15) - r.n.z * .1 };
  assert(city.walls.resolve(p.x, p.z, .1), `${name}: wall beside the door is not solid`);
}
for (const p of PLACES) { assert(city.signs.some(s => s.id === p.id), `${p.id} has a sign`); assert(p.kn && p.name); }
// Each stands where the map pin is (looked up by hand, 25 Dec 2026), not on a lookalike down the road.
const PINS = { satvik: [12.91805, 77.55718], iyengar: [12.91795, 77.55653], choultry: [12.91568, 77.55679], jvvp: [12.91541, 77.55653], prarthana: [12.91449, 77.55885], hillside: [12.91626, 77.55898], royal: [12.9185, 77.55539], shoprite: [12.91968, 77.55983], yogananda: [12.91797, 77.55953], dg_hospital: [12.9207, 77.55983] };
for (const [id, [lat, lng]] of Object.entries(PINS)) { const r = named.get(id); assert(r, `${id} is missing`); const p = toWorld({ lat, lng }), d = Math.hypot(r.door.x - p.x, r.door.z - p.z); assert(d < 32, `${id}: ${Math.round(d)} m from its pin`); }
// The petrol bunk is open: no block where its canopy is, nothing parked at random, room to walk and drive in from Ring Road.
assert(!city.outlines.some(o => o.id === 'building_1302188292'), 'the bunk canopy is still a house');
for (const t of things) assert(!onForecourt(t.x, t.z), `${t.kind} on the bunk`);
line(bunkAt(0, 10), bunkAt(0, -5), (x, z) => assert(!city.walls.resolve(x, z, 1.35), 'the bunk is blocked')); for (const f of FILLING) assert(onForecourt(f.x, f.z) && !city.walls.resolve(f.x, f.z, .4)); for (const p of PLANTERS) assert(Math.hypot(p.x - BUNK.x, p.z - BUNK.z) > 14);
{ const s = city.signs.find(s => s.id === 'slv'), r = named.get('slv'); assert(s.w > r.w * .9, 'SLV has its long board'); }
const homes = city.rooms.filter(r => !r.place); assert(homes.length >= 80, `open homes ${homes.length}`);
assert(city.openGates > 60, `open gates ${city.openGates}`);
assert.match(counterOffer('slv', 8).reply, /in time/); assert.match(counterOffer('slv', 12).reply, /over/);
console.log(`PASS places: ${named.size} named places and ${homes.length} homes can be walked into, ${city.openGates} open gates`);
