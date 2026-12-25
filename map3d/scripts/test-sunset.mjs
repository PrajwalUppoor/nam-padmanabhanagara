import assert from 'node:assert/strict';
import { buildSkyline, viewOf, elevationOf, TOWERS, PROMONT, bearingFrom } from '../src/we4/skyline.ts';
import { PARK, SEATS, RAILS, TREES, LAMPS, inPark, SPOT, sceneAt, SCENE_S } from '../src/we4/banagiri.ts';
import { evaluateLocomotion, createLocomotionState } from '../src/game/animationEngine.ts';
import { sunAt } from '../src/we4/mood.ts';
const deg = r => r * 180 / Math.PI, turn = (a, b) => ((a - b + 540) % 360) - 180;
const dist = Math.hypot(PROMONT.x - SPOT.x, PROMONT.z - SPOT.z), dir = bearingFrom(SPOT);
assert(dist > 2200 && dist < 2500, `Promont is ${dist} m away`); assert(Math.abs(turn(dir, 264)) < 3, `Promont must be a little south of west, got ${dir}`);
// Shape
const s = buildSkyline(); assert.equal(TOWERS.length, 4);
for (const g of [s.towers, s.hill]) { const n = g.position.length / 3; assert(n > 500 && g.index.length / 3 < 40000); assert([...g.position].every(Number.isFinite)); assert(Math.max(...g.index) < n); for (const k of ['normal', 'color']) assert.equal(g[k].length, n * 3); assert.equal(g.uv.length, n * 2); assert.equal(g.base.length, n); }
// From the park everything is above the roofs; up close it is true size on the ground.
const far = viewOf(dist), near = viewOf(120); const foot = elevationOf(dist, 'foot'), top = elevationOf(dist, 'top');
assert(foot > 3.4 && foot < 6.5, `deck at ${foot}`); assert(top > 7.5 && top < 13, `tops at ${top}`);
assert.equal(near.grow, 1); assert.equal(near.k, 1); assert.equal(near.lift, 0); assert(far.k * dist < 700);
let last = viewOf(3000); for (let d = 3000; d > 0; d -= 10) { const v = viewOf(d); assert(Math.abs(v.grow - last.grow) < 0.06 && Math.abs(v.lift - last.lift) < 0.06, `jump at ${d}`); assert(v.grow <= last.grow + 1e-9); last = v; }
// The sun goes down left of the towers, not behind them, and sinks behind the hill while you watch.
const sunDir = h => { const [x, y, z] = sunAt(h); return { a: (deg(Math.atan2(x, -z)) + 360) % 360, e: deg(Math.atan2(y, Math.hypot(x, z))) }; };
for (const h of [17.2, 17.6, 18]) { const d = turn(sunDir(h).a, dir); assert(d < -7 && d > -20, `sun ${d} from Promont at ${h}`); }
assert(sunDir(sceneAt(0).hour).e > 8); assert(sunDir(sceneAt(SCENE_S).hour).e < 0); let h0 = 0; for (let t = 0; t <= SCENE_S; t += 0.5) { const q = sceneAt(t); assert(q.hour >= h0 && q.fov >= 25 && q.fov <= 68); h0 = q.hour; }
// The park, from the map
assert(PARK.length >= 5); for (const p of [...SEATS, ...LAMPS]) assert(inPark(p.x, p.z), 'outside the park'); assert(SEATS.length >= 4);
for (const t of TREES) { const a = (deg(Math.atan2(t.x - SPOT.x, -(t.z - SPOT.z))) + 360) % 360, d = Math.hypot(t.x - SPOT.x, t.z - SPOT.z); assert(d > 4 && (Math.abs(turn(a, dir)) > 42), 'a tree hides the view'); }
for (const l of LAMPS) { const a = (deg(Math.atan2(l.x - SPOT.x, -(l.z - SPOT.z))) + 360) % 360; assert(Math.abs(turn(a, dir)) > 14, 'a lamp hides Promont'); }
assert(RAILS.length >= 2);
// Sitting: thighs level, shins down, hips dropped to the bench.
const st = createLocomotionState(); st.mode = 'sit'; let p; for (let i = 0; i < 60; i++) p = evaluateLocomotion(st, 1 / 60);
for (const l of [p.leftLeg, p.rightLeg]) { assert(l.hipPitch < -1.3 && l.hipPitch > -1.75); assert(Math.abs(l.hipPitch + l.kneePitch) < 0.25); } assert(p.hips.y < -0.35 && p.hips.y > -0.6);
console.log(`PASS Promont ${Math.round(dist)} m at ${dir.toFixed(0)} deg, deck ${foot.toFixed(1)} and tops ${top.toFixed(1)} deg up; park, sun, scene and sitting`);
