import type { P } from "./walls.ts";

export type Player = { id: number; x: number; z: number; yaw: number; speed: number; tired: number; colour: number; hits: number; goal: P; think: number; throwIn: number; say: string | null; sayFor: number; look: number };
export type Balloon = { x: number; y: number; z: number; vx: number; vy: number; vz: number; colour: number; from: number; dead: boolean };
export const HOLI = ["#ff2d87", "#ffc400", "#1fb64b", "#1e88ff", "#a12be0", "#ff6a13"];
const FLEE = ["Ayyo, not my phone!", "Beda guru, beda!", "Bucket thagond baa!", "You missed!", "Oye, I just had a bath!"], GOT = ["Haha! Sikde!", "Happy Holi!", "Banno, full pink!", "One more, one more!", "Okay okay, I'll get you now!"], THROW = ["Catch this!", "Happy Holi macha!", "Bura na maano!"];
type Clear = (x: number, z: number, r: number) => P | null;

/** The lane turns into a colour fight. Only the people who came out to play are in it. */
export class Holi {
  players: Player[] = []; balloons: Balloon[] = []; score = 0; hitYou = 0; private rnd: () => number; private clear: Clear; private on: { splash: (x: number, y: number, z: number, colour: number, onYou: boolean) => void };
  constructor(clear: Clear, on: Holi["on"], rnd: () => number = Math.random) { this.clear = clear; this.on = on; this.rnd = rnd; }
  update(dt: number, me: P & { y: number }) {
    const r = this.rnd; if (this.players.length < 7) this.join(me);
    for (const a of this.players) {
      const d = Math.hypot(a.x - me.x, a.z - me.z); if (a.sayFor > 0 && (a.sayFor -= dt) <= 0) a.say = null; if (d > 55) { this.place(a, me); continue; }
      a.think -= dt; if (a.think <= 0) {
        a.think = 0.9 + r() * 1.3; const away = Math.atan2(a.x - me.x, a.z - me.z), ang = d < 9 ? away + (r() - 0.5) * 1.7 : d > 20 ? away + Math.PI + (r() - 0.5) : r() * 6.28, L = 5 + r() * 6; a.goal = { x: a.x + Math.sin(ang) * L, z: a.z + Math.cos(ang) * L };
        if (d < 6 && !a.say && r() < 0.4) { a.say = FLEE[Math.floor(r() * FLEE.length)]; a.sayFor = 1.8; }
      }
      a.tired = Math.max(0, a.tired - dt); const gx = a.goal.x - a.x, gz = a.goal.z - a.z, g = Math.hypot(gx, gz), v = g < 0.4 ? 0 : a.tired > 0 ? 1.2 : d < 9 ? 5.4 : 2.6; a.speed += (v - a.speed) * Math.min(1, dt * 6);
      if (v) { const want = Math.atan2(gx, gz); a.yaw += Math.atan2(Math.sin(want - a.yaw), Math.cos(want - a.yaw)) * Math.min(1, dt * 9); const nx = a.x + Math.sin(a.yaw) * a.speed * dt, nz = a.z + Math.cos(a.yaw) * a.speed * dt, q = this.clear(nx, nz, 0.4); if (q) a.think = Math.min(a.think, 0.12); a.x = q?.x ?? nx; a.z = q?.z ?? nz; }
      if ((a.throwIn -= dt) <= 0 && d < 17 && d > 3) { a.throwIn = 3.5 + r() * 5; this.aim(a.x, 1.75, a.z, me.x + (r() - 0.5) * 2.4, 1.3, me.z + (r() - 0.5) * 2.4, a.id); if (r() < 0.4) { a.say = THROW[Math.floor(r() * THROW.length)]; a.sayFor = 1.6; } }
    }
    for (const b of this.balloons) {
      b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.from >= 0) { if (Math.hypot(b.x - me.x, b.z - me.z) < 0.55 && b.y < 2.1 && b.y > 0.3) { b.dead = true; this.hitYou++; this.on.splash(b.x, b.y, b.z, b.colour, true); } }
      else { const a = this.players.find((q) => Math.hypot(q.x - b.x, q.z - b.z) < 0.7 && b.y < 2.35 && b.y > 0.3); if (a) { b.dead = true; a.colour = b.colour; a.hits++; a.tired = 1.6; a.say = GOT[Math.floor(r() * GOT.length)]; a.sayFor = 2.2; this.score++; this.on.splash(b.x, b.y, b.z, b.colour, false); } }
      if (!b.dead && (b.y < 0.46 || this.clear(b.x, b.z, 0.06) !== null && b.y < 6)) { b.dead = true; this.on.splash(b.x, Math.max(0.46, b.y), b.z, b.colour, false); }
    }
    this.balloons = this.balloons.filter((b) => !b.dead);
  }
  throw(x: number, y: number, z: number, dx: number, dy: number, dz: number) { const v = 17; this.balloons.push({ x, y, z, vx: dx * v, vy: dy * v + 2.6, vz: dz * v, colour: Math.floor(this.rnd() * HOLI.length), from: -1, dead: false }); }
  private aim(x: number, y: number, z: number, tx: number, ty: number, tz: number, from: number) { const t = Math.max(0.4, Math.hypot(tx - x, tz - z) / 12); this.balloons.push({ x, y, z, vx: (tx - x) / t, vz: (tz - z) / t, vy: (ty - y) / t + 4.9 * t, colour: Math.floor(this.rnd() * HOLI.length), from, dead: false }); }
  private join(me: P) { const a: Player = { id: this.players.length, x: 0, z: 0, yaw: 0, speed: 0, tired: 0, colour: -1, hits: 0, goal: { x: 0, z: 0 }, think: 0, throwIn: 3 + this.rnd() * 5, say: null, sayFor: 0, look: Math.floor(this.rnd() * 999) }; this.players.push(a); this.place(a, me); }
  private place(a: Player, me: P) { for (let i = 0; i < 12; i++) { const k = this.rnd() * 6.28, d = 12 + this.rnd() * 12, x = me.x + Math.sin(k) * d, z = me.z + Math.cos(k) * d, q = this.clear(x, z, 0.5); a.x = q?.x ?? x; a.z = q?.z ?? z; a.goal = { x: a.x, z: a.z }; if (!q) return; } }
}
