import assert from 'node:assert/strict';
import fs from 'node:fs';
import { project, unproject, haversineMeters, GEO_SCALE, GEO_BOUNDS, REF_LAT, REF_LNG } from '../src/game/geo.ts';
import { savedPosition } from '../src/game/saveMigration.ts';
const a = project(REF_LAT, REF_LNG), b = project(REF_LAT + .001, REF_LNG);
assert(Math.abs(b.distanceTo(a) - 111.195) < .01, `0.001 deg should be 111.195 m, got ${b.distanceTo(a)}`);
for (const lat of [GEO_BOUNDS.south, REF_LAT, GEO_BOUNDS.north]) for (const lng of [GEO_BOUNDS.west, REF_LNG, GEO_BOUNDS.east]) {
  const p = project(lat, lng), back = unproject(p.x, p.y);
  assert(Math.abs(back.lat - lat) < 1e-9 && Math.abs(back.lng - lng) < 1e-9);
  const real = haversineMeters(REF_LAT, REF_LNG, lat, lng);
  if (real > 1) assert(Math.abs(p.length() / real - 1) < .005, 'world distance must match real metres');
}
const tools = fs.readFileSync(new URL('../../agent-engine/src/tools/gameTools.ts', import.meta.url), 'utf8');
assert.equal(Number(tools.match(/const GEO_SCALE = (\d+)/)[1]), GEO_SCALE, 'agent-engine must use the same scale');
console.log('PASS one world unit is one real metre, everywhere');
const spawn = { lat: 1, lng: 2 };
assert.deepEqual(savedPosition({ player: { lat: 12.9, lng: 77.5 } }, spawn), spawn, 'old-scale save must use the road spawn');
assert.deepEqual(savedPosition({ worldScaleVersion: 2, player: { lat: 12.9, lng: 77.5 } }, spawn), { lat: 12.9, lng: 77.5 });
assert.deepEqual(savedPosition({ worldScaleVersion: 2, player: { lat: NaN, lng: 77.5 } }, spawn), spawn, 'corrupt position must use the road spawn');
console.log('PASS old and damaged saves start on a road');
