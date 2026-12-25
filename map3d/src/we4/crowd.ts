export type Stand = { x: number; z: number };
/** Neighbouring names give neighbouring numbers; this shakes them apart. */
export const scatter = (h: number) => { let v = Math.imul(h ^ (h >>> 15), 0x9e3779b1); v = Math.imul(v ^ (v >>> 13), 0x85ebca6b); return (v ^ (v >>> 16)) >>> 0; };
/** Where person number `i` of a loose knot of people stands, round the middle; they look at each other. */
export function knot(i: number, seed: number, room = 3.5): Stand & { yaw: number } {
  const turn = (scatter(seed) % 628) / 100, own = scatter(seed + i * 101), a = turn + i * 2.4 + ((own % 100) / 100 - 0.5) * 0.3, r = Math.min(room, 0.72 * Math.sqrt(i + 0.6) + (((own >> 8) % 100) / 100) * 0.12);
  return { x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: Math.atan2(-Math.sin(a), -Math.cos(a)) + ((own >> 4) % 100) / 160 - 0.31 };
}
export const ARM = 0.75;
/** Moves people who are too close to each other apart, a little at a time. */
export function spread(people: { pos: Stand }[], dt: number, arm = ARM) {
  const most = Math.min(0.25, 1.6 * dt);
  for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) {
    const a = people[i].pos, b = people[j].pos; let dx = b.x - a.x, dz = b.z - a.z; if (Math.abs(dx) > arm || Math.abs(dz) > arm) continue;
    let d = Math.hypot(dx, dz); if (d >= arm) continue; if (d < 1e-3) { const t = i * 2.4 + j; dx = Math.sin(t); dz = Math.cos(t); d = 1; }
    const push = Math.min(most, (arm - Math.min(d, arm)) / 2 + 1e-4); a.x -= (dx / d) * push; a.z -= (dz / d) * push; b.x += (dx / d) * push; b.z += (dz / d) * push;
  }
}
