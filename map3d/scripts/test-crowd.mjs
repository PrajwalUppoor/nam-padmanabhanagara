import assert from 'node:assert/strict'; import { knot, scatter, spread, ARM } from '../src/we4/crowd.ts'; import { hashStr } from '../src/game/npcLife.ts';
const closest = l => { let m = 9; l.forEach((a, i) => l.slice(i + 1).forEach(b => m = Math.min(m, Math.hypot(a.x - b.x, a.z - b.z)))); return m; };
for (let s = 0; s < 400; s++) { const l = Array.from({ length: 8 }, (_, i) => knot(i, s)); assert(closest(l) > .5, `seed ${s}: ${closest(l)}`); assert(l.every(p => Math.hypot(p.x, p.z) < 2.6)); }
// Neighbouring names must not mean the same clothes.
assert(new Set(Array.from({ length: 8 }, (_, i) => scatter(hashStr('stall_1_' + i)) % 8)).size >= 4);
// Even a pile of people on one spot comes apart in a few seconds and then stays still.
const pile = Array.from({ length: 12 }, () => ({ pos: { x: 3, z: 3 } })); for (let i = 0; i < 300; i++) spread(pile, 1 / 60); assert(closest(pile.map(p => p.pos)) > ARM * .93, String(closest(pile.map(p => p.pos))));
const was = structuredClone(pile); spread(pile, 1 / 60); assert(pile.every((p, i) => Math.hypot(p.pos.x - was[i].pos.x, p.pos.z - was[i].pos.z) < .01));
console.log('PASS crowd');
