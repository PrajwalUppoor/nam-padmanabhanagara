import assert from 'node:assert/strict'; import fs from 'node:fs';
import { buildStreets, dressRoads, toWorld } from '../src/we4/streetBuilder.ts'; import { SEASONS, festivalHomes, displayAt, streetStrings, hang } from '../src/we4/seasons.ts';
import { DANCE_STRIKES, BEAT_S, dancer, judge, offBeat, press, strike, verdictFor } from '../src/we4/dandiya.ts';
const tex = JSON.parse(fs.readFileSync('src/we4/textures.json')), m = JSON.parse(fs.readFileSync('public/data/world/manifest.json')), map = JSON.parse(fs.readFileSync('public' + m.url)), city = buildStreets(map.buildings, map.roads, tex);
assert.equal(new Set(SEASONS.map(s => s.id)).size, 7);
const mid = toWorld({ lat: 12.9181, lng: 77.5574 });
for (const [season, n] of [['ganesha', 21], ['navaratri', 9]]) { const h = festivalHomes(city.rooms, season, mid); assert.equal(h.length, n); assert.equal(new Set(h.map(r => r.id)).size, n, 'different homes'); for (const r of h) { const p = displayAt(r, .7); assert(!city.walls.resolve(r.spot.x, r.spot.z, .25), 'room to stand in front'); assert(Math.hypot(p.x - r.spot.x, p.z - r.spot.z) < 6); } console.log(season, 'farthest', Math.round(Math.max(...h.map(r => Math.hypot(r.door.x - mid.x, r.door.z - mid.z)))), 'm'); }
const lines = streetStrings([[{ x: 0, z: 0 }, { x: 0, z: 100 }]], [3], 12, () => true); assert(lines.length >= 8); for (const h of hang(lines, .4, 4)) assert(h.y > 4.6, 'clear of buses');
const things = dressRoads(map.roads, city), pink = things.filter(t => t.kind === 'tree' && t.bloom); assert(pink.length > 90, `blossom trees ${pink.length}`); 
assert.equal(judge(offBeat(BEAT_S * 2000 * 7 + 40)), 'Perfect'); assert.equal(judge(offBeat(BEAT_S * 1000)), 'Off the beat'); assert(strike(0) > .99 && strike(1) < .01);
let s = { hits: 0, best: 0, streak: 0 }; for (let i = 0; i < DANCE_STRIKES; i++) s = press(s, i === 3 ? 'Off the beat' : 'Good'); assert.deepEqual(s, { hits: DANCE_STRIKES - 1, best: DANCE_STRIKES - 4, streak: DANCE_STRIKES - 4 }); assert(verdictFor(s).includes('circle'));
for (let b = 0; b < 200; b += 3) for (let i = 0; i < 12; i++) for (let j = 0; j < i; j++) { const p = dancer(i, 12, b), q = dancer(j, 12, b); assert(Math.hypot(p.x - q.x, p.z - q.z) > .9, 'dancers do not collide'); }
console.log('PASS seasons, homes, strings, dance', pink.length, 'blossom trees');
{ // Holi
  const { Holi } = await import('../src/we4/holi.ts'), { seeded } = await import('../src/we4/random.ts'), { nearestOnSegment } = await import('../src/we4/walls.ts'); let mine = 0, theirs = 0;
  const me = { ...toWorld({ lat: 12.9181, lng: 77.55738 }), y: 1 }, h = new Holi((x, z, r) => city.walls.resolve(x, z, r), { splash: (x, y, z, c, onYou) => onYou ? theirs++ : mine++ }, seeded('holi')); void nearestOnSegment;
  for (let t = 0; t < 90; t += 1 / 30) { h.update(1 / 30, me); for (const a of h.players) { assert(Math.hypot(a.x - me.x, a.z - me.z) < 70); assert(!city.walls.resolve(a.x, a.z, .2), 'nobody runs through a wall'); }
    if (Math.floor(t * 30) % 24 === 0) { const a = [...h.players].sort((p, q) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(q.x - me.x, q.z - me.z))[0], dx = a.x - me.x, dz = a.z - me.z, L = Math.hypot(dx, dz); h.throw(me.x, 1.8, me.z, dx / L, L * .012 - .1, dz / L); } }
  assert.equal(h.players.length, 7); assert(h.score > 5, `hits ${h.score}`); assert(theirs > 1, 'they throw back'); assert(h.balloons.length < 20); console.log('PASS holi', h.score, 'hits,', theirs, 'on you');
}
{ // Crackers
  const { Fireworks, CRACKERS } = await import('../src/we4/fireworks.ts'), n = { glow: 0, matter: 0, bang: 0, flash: 0 }, f = new Fireworks({ glow: { add: s => { n.glow++; for (const k in s) assert(Number.isFinite(s[k]), k); } }, matter: { add: () => n.matter++ }, sound: { bang: () => n.bang++, crackle() {}, hiss() {}, whistle() {} }, flash: () => n.flash++ });
  for (const c of CRACKERS) { const b = { ...n }; f.light(c.id, 0, 0, 0); for (let t = 0; t < c.fuse + c.lasts + 1; t += 1 / 60) f.update(1 / 60); assert.equal(f.lit.length, 0, `${c.id} ends`); assert(n.glow - b.glow > 30 && n.glow - b.glow < 9000, `${c.id} sparks ${n.glow - b.glow}`); if (c.id === 'sara') assert(n.bang - b.bang > 100, 'a long string'); }
  console.log('PASS crackers', n);
}
