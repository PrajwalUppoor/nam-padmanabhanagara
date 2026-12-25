// Vendors, fights with people filming, and garbage dumpers, run on the real streets without graphics.
import assert from 'node:assert/strict'; import fs from 'node:fs';
import { buildStreets, toWorld } from '../src/we4/streetBuilder.ts';
import { StreetLife, lanesFrom } from '../src/we4/streetLife.ts';
const read = p => JSON.parse(fs.readFileSync(new URL('../' + p, import.meta.url))), map = read('public' + read('public/data/world/manifest.json').url);
const city = buildStreets(map.buildings, map.roads, read('src/we4/textures.json')), lanes = lanesFrom(map.roads); assert(lanes.length > 20, 'streets to walk on');
const at = toWorld({ lat: 12.9181, lng: 77.55738 }), dt = 1 / 30, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const make = seed => new StreetLife(lanes, city.walls, seed);
{ // Left alone for five minutes
  const s = make('a'), me = { ...at }, heard = new Set(), seen = new Set(); let filming = 0, last = new Map();
  for (let t = 0; t < 300; t += dt) {
    s.update(dt, me);
    for (const a of s.actors) { seen.add(a.role); if (a.say) heard.add(a.say); if (a.role === 'watcher' && a.mode === 'film') filming++;
      const was = last.get(a.id); if (was && far(a, me) < 38 && far(was, me) < 38) assert(far(a, was) < 9 * dt + .06, `${a.id} jumped ${far(a, was).toFixed(2)} m in plain sight`);
      if (a.role !== 'bag') assert(!city.walls.resolve(a.x, a.z, .1), `${a.id} is inside a wall`); last.set(a.id, { x: a.x, z: a.z }); }
    last.forEach((_, id) => { if (!s.actors.some(a => a.id === id)) last.delete(id); });
  }
  for (const r of ['scrap', 'veg', 'fighter', 'watcher', 'litterer']) assert(seen.has(r), `no ${r} turned up in five minutes`);
  assert([...heard].some(h => /hale paper/i.test(h)) && [...heard].some(h => /tomato/i.test(h) && /carrot/i.test(h)), 'street calls'); assert(filming > 300, 'people film the fight');
}
{ // Stepping into a fight
  const s = make('b'), me = { ...at }; s.start('fight', me); for (let t = 0; t < 12; t += dt) s.update(dt, me);
  const f = s.actors.filter(a => a.role === 'fighter'); assert.equal(f.length, 2); Object.assign(me, { x: (f[0].x + f[1].x) / 2, z: (f[0].z + f[1].z) / 2 });
  s.update(dt, me); const o = s.offer(me); assert.match(o.prompt, /stop/i); s.act(o.id); s.update(dt, me); assert(!s.actors.some(a => a.mode === 'film' || a.mode === 'shove'), 'phones go down, fight ends');
  for (let t = 0; t < 40; t += dt) s.update(dt, me); assert(!s.actors.some(a => a.role === 'fighter'), 'they leave');
}
{ // Not On My Street
  const s = make('c'), me = { ...at }; s.start('litter', me); let bag; for (let t = 0; t < 60 && !(bag = s.actors.find(a => a.role === 'bag' && !a.held)); t += dt) s.update(dt, me); assert(bag, 'garbage is dumped');
  let o, caught = 0; for (let t = 0; t < 40 && !o; t += dt) { const l = s.actors.find(a => a.role === 'litterer'); assert(l, 'does not vanish while chased'); const d = far(l, me) || 1, k = Math.min(1, 7.8 * dt / d); me.x += (l.x - me.x) * k; me.z += (l.z - me.z) * k; s.update(dt, me); o = s.offer(me); caught = t; }
  assert(o && /pick it up/i.test(o.prompt), 'a runner can catch them'); s.act(o.id); for (let t = 0; t < 90 && !s.cleaned; t += dt) s.update(dt, me);
  assert.equal(s.cleaned, 1, 'the street is cleaned'); assert.equal(s.rangoli.length, 1, 'a rangoli marks the clean spot'); assert(!s.actors.some(a => a.role === 'bag'), 'the bag is gone'); console.log('caught after', caught.toFixed(1), 's');
}
{ // Buying and selling
  const s = make('d'), me = { ...at }; for (let t = 0; t < 3; t += dt) s.update(dt, me);
  for (const [role, sign] of [['veg', -1], ['scrap', 1]]) { const v = s.actors.find(a => a.role === role); Object.assign(me, { x: v.x + 1, z: v.z }); for (let k = 0; k < 3; k++) s.update(dt, me); const o = s.offer(me), r = s.act(o.id); assert.equal(Math.sign(r.cash), sign); assert(r.text); assert(s.offer(me) === null || s.offer(me).id !== o.id, 'one deal per meeting'); }
}
console.log('PASS street life: vendors, filmed fights, garbage dumpers');
