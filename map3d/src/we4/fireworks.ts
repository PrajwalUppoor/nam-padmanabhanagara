import { GROUND_Y } from "../game/vehicles.ts";
import type { CrackerSound, Sparks } from "./sparks.ts";

export type Cracker = "flowerpot" | "bhuchakra" | "rocket" | "bijli" | "sara";
export const CRACKERS: { id: Cracker; name: string; fuse: number; lasts: number }[] = [
  { id: "flowerpot", name: "Flower pot", fuse: 1.6, lasts: 6.5 }, { id: "bhuchakra", name: "Bhuchakra", fuse: 1.3, lasts: 5.5 }, { id: "rocket", name: "Rocket", fuse: 1.5, lasts: 1.35 },
  { id: "bijli", name: "Bijli pataki", fuse: 1.4, lasts: 0.1 }, { id: "sara", name: "Sara pataki", fuse: 1.8, lasts: 6 },
];
export const cracker = (id: Cracker) => CRACKERS.find((c) => c.id === id)!;
export type Lit = { id: number; kind: Cracker; x: number; z: number; yaw: number; age: number; count: number; hue: number; top: number; over: boolean; vx: number; vz: number };
type Kit = { glow: Pick<Sparks, "add">; matter: Pick<Sparks, "add">; sound: Pick<CrackerSound, "bang" | "crackle" | "hiss" | "whistle">; flash: (x: number, y: number, z: number, strength: number, hue: number) => void };
const R = Math.random, Y = GROUND_Y;
const hue = (h: number, k: number): [number, number, number] => { const f = (n: number) => { const q = (n + h * 12) % 12; return Math.max(0.05, 0.5 - 0.5 * Math.max(-1, Math.min(q - 3, 9 - q, 1))) * k; }; return [f(0), f(8), f(4)]; };

/** Everything that is burning right now, and what it throws out this moment. */
export class Fireworks {
  lit: Lit[] = []; private n = 0; private kit: Kit;
  constructor(kit: Kit) { this.kit = kit; }
  light(kind: Cracker, x: number, z: number, yaw: number, aim?: { x: number; z: number }) { const l: Lit = { id: this.n++, kind, x, z, yaw, age: 0, count: 0, hue: R(), top: 34 + R() * 16, over: false, vx: (R() - 0.5) * 4, vz: (R() - 0.5) * 4 }; if (aim && kind === "rocket") { l.vx = aim.x * 25; l.vz = aim.z * 25; l.top = 25 + R() * 6; } this.lit.push(l); this.kit.sound.hiss(x, z, cracker(kind).fuse, 0.08); return l; }
  update(dt: number) { for (const l of this.lit) this.step(l, dt); this.lit = this.lit.filter((l) => !l.over); }

  private step(l: Lit, dt: number) {
    const { glow, matter, sound, flash } = this.kit, c = cracker(l.kind); l.age += dt; const t = l.age - c.fuse, many = (perSec: number) => { const n = perSec * dt; return Math.floor(n) + (R() < n % 1 ? 1 : 0); };
    if (t < 0) { for (let i = many(38); i--;) glow.add({ x: l.x, y: Y + 0.32, z: l.z, vx: (R() - 0.5) * 1.6, vy: R() * 1.8, vz: (R() - 0.5) * 1.6, r: 5, g: 3, b: 1, life: 0.25, size: 0.035, fall: 4, drag: 1 }); return; }
    if (l.kind === "flowerpot") {
      const k = Math.min(1, t / 0.9) * Math.min(1, (c.lasts - t) / 0.9), up = 7.5 * k; if (t > c.lasts) { l.over = true; return; }
      for (let i = many(560 * k); i--;) { const a = R() * 6.28, s = R() * 1.7, white = R() < 0.35, [r, g, b] = white ? [6, 5.4, 4.2] : R() < 0.2 ? hue(l.hue, 6) : [6, 2.9, 0.7]; glow.add({ x: l.x, y: Y + 0.3, z: l.z, vx: Math.cos(a) * s, vy: up * (0.65 + R() * 0.5), vz: Math.sin(a) * s, r, g, b, life: 0.8 + R() * 0.8, size: 0.045 + R() * 0.04, fall: 8.5, drag: 0.5, twinkle: R() < 0.4 ? 1 : 0 }); }
      if (R() < dt * 9) this.smoke(l.x, Y + 1.6, l.z, 1, 0.12); if (R() < dt * 26) sound.crackle(l.x, l.z); if (l.count === 0) { l.count = 1; sound.hiss(l.x, l.z, c.lasts, 0.4); } flash(l.x, Y + 1.8, l.z, 26 * k * (0.8 + R() * 0.4), 0.09);
    } else if (l.kind === "bhuchakra") {
      if (t > c.lasts) { l.over = true; sound.bang(l.x, l.z, 0.25); return; } const k = Math.min(1, t / 0.5) * Math.min(1, (c.lasts - t) / 0.8); l.x += l.vx * dt * 0.35 * k; l.z += l.vz * dt * 0.35 * k; if (R() < dt * 1.5) { l.vx = (R() - 0.5) * 5; l.vz = (R() - 0.5) * 5; }
      for (let i = many(620 * k); i--;) { const a = t * 21 + (R() < 0.5 ? Math.PI : 0) + R() * 0.25, v = 4.6 + R() * 3, [r, g, b] = R() < 0.7 ? hue((l.hue + t * 0.12) % 1, 6) : [6, 4.6, 2.6]; glow.add({ x: l.x + Math.cos(a) * 0.09, y: Y + 0.06, z: l.z + Math.sin(a) * 0.09, vx: -Math.sin(a) * v + Math.cos(a) * 1.4, vy: 0.3 + R() * 0.9, vz: Math.cos(a) * v + Math.sin(a) * 1.4, r, g, b, life: 0.28 + R() * 0.32, size: 0.05, fall: 5, drag: 2.6 }); }
      if (R() < dt * 5) this.smoke(l.x, Y + 0.3, l.z, 0.8, 0.12); if (l.count === 0) { l.count = 1; sound.hiss(l.x, l.z, c.lasts, 0.5); } flash(l.x, Y + 0.7, l.z, 18 * k * (0.75 + R() * 0.5), (l.hue + t * 0.12) % 1);
    } else if (l.kind === "rocket") {
      const y = Y + 0.6 + l.top * Math.min(1, t / c.lasts) ** 1.25, x = l.x + l.vx * t, z = l.z + l.vz * t; if (l.count === 0) { l.count = 1; sound.whistle(l.x, l.z, c.lasts); this.smoke(l.x, Y + 0.4, l.z, 1.4, 0.3); }
      if (t < c.lasts) { for (let i = many(260); i--;) glow.add({ x, y: y - R() * 0.8, z, vx: (R() - 0.5) * 0.8, vy: -3 - R() * 4, vz: (R() - 0.5) * 0.8, r: 6, g: 3.4, b: 1.1, life: 0.35 + R() * 0.35, size: 0.11, fall: 3, drag: 1.5 }); return; }
      this.burst(x, y, z, l.hue); l.over = true;
    } else if (l.kind === "bijli") { this.pop(l.x, l.z, 0.8); l.over = true; }
    else {
      // The string burns from one end to the other, faster and faster, with a big one to finish.
      const total = 110, at = Math.floor(total * Math.min(1, t / c.lasts) ** 1.15); while (l.count < at) { const s = (l.count / total - 0.5) * 3.4 + (R() - 0.5) * 0.3; this.pop(l.x + Math.sin(l.yaw) * s, l.z + Math.cos(l.yaw) * s, 0.28 + R() * 0.2); l.count++; }
      if (t > c.lasts) { this.pop(l.x + Math.sin(l.yaw) * 1.7, l.z + Math.cos(l.yaw) * 1.7, 1.2); l.over = true; }
    }
  }
  pop(x: number, z: number, big: number) {
    const { glow, matter, sound, flash } = this.kit, y = Y + 0.12 + R() * 0.25; sound.bang(x, z, big); flash(x, y + 0.5, z, 60 * big, 0.1); glow.add({ x, y, z, vx: 0, vy: 0, vz: 0, r: 7, g: 5.6, b: 3.4, life: 0.07, size: 0.9 * big + 0.35, fall: 0, drag: 1 });
    for (let i = 0; i < 9 + big * 22; i++) { const a = R() * 6.28, v = 2 + R() * 6; glow.add({ x, y, z, vx: Math.cos(a) * v, vy: R() * 5, vz: Math.sin(a) * v, r: 6, g: 3.6, b: 1.3, life: 0.16 + R() * 0.22, size: 0.05, fall: 9, drag: 2 }); }
    // Torn red paper, which stays on the ground a good while.
    for (let i = 0; i < 4 + big * 12; i++) { const a = R() * 6.28, v = 0.6 + R() * 2.8, k = 0.35 + R() * 0.5; matter.add({ x, y, z, vx: Math.cos(a) * v, vy: 1.2 + R() * 3, vz: Math.sin(a) * v, r: k, g: k * 0.07, b: k * 0.08, life: 26 + R() * 20, size: 0.035 + R() * 0.03, fall: 5, drag: 1.4, twinkle: 1 }, false); }
    this.smoke(x, y, z, 0.7 + big * 0.7, 0.2);
  }
  burst(x: number, y: number, z: number, h: number) {
    const { glow, sound, flash } = this.kit, shape = Math.floor(R() * 4), v0 = 19 + R() * 8, second = (h + 0.35 + R() * 0.3) % 1; sound.bang(x, z, 1); flash(x, y, z, 900, h); glow.add({ x, y, z, vx: 0, vy: 0, vz: 0, r: 7, g: 6, b: 5, life: 0.14, size: 9, fall: 0, drag: 1 });
    const N = shape === 1 ? 170 : 330; for (let i = 0; i < N; i++) {
      const u = 1 - (2 * (i + 0.5)) / N, a = i * 2.39996, s = Math.sqrt(1 - u * u); let d = [Math.cos(a) * s, u, Math.sin(a) * s]; if (shape === 1) { const q = (i / N) * 6.28; d = [Math.cos(q), Math.sin(q) * 0.35, Math.sin(q)]; }
      const willow = shape === 2, inner = shape === 3 && i % 3 === 0, v = v0 * (inner ? 0.5 : 0.92 + R() * 0.12) * (willow ? 0.85 : 1), [r, g, b] = willow ? [5.5, 3.2, 0.9] : hue(inner ? second : h, 6.5), life = willow ? 2.8 + R() : 1.5 + R() * 0.7;
      // Each star leaves a short tail of fading copies behind it.
      for (let k = 0; k < (willow ? 5 : 3); k++) glow.add({ x, y, z, vx: d[0] * v, vy: d[1] * v, vz: d[2] * v, r: r * (1 - k * 0.17), g: g * (1 - k * 0.17), b: b * (1 - k * 0.17), life, size: 0.42 - k * 0.06, fall: willow ? 4.2 : 3.2, drag: willow ? 1.05 : 1.5, delay: k * 0.045, twinkle: i % 4 === 0 ? 1 : 0 });
    }
    if (R() < 0.5) for (let i = 0; i < 90; i++) { const a = R() * 6.28, e = Math.acos(2 * R() - 1), v = v0 * R(); glow.add({ x, y, z, vx: Math.sin(e) * Math.cos(a) * v, vy: Math.cos(e) * v, vz: Math.sin(e) * Math.sin(a) * v, r: 7, g: 6.4, b: 5, life: 0.5, size: 0.28, fall: 3, drag: 1.4, delay: 1 + R() * 0.7, twinkle: 1 }); }
  }
  private smoke(x: number, y: number, z: number, size: number, strength: number) { this.kit.matter.add({ x, y, z, vx: 0.5 + R() * 0.4, vy: 0.7 + R() * 0.5, vz: 0.2 + R() * 0.3, r: 0.16, g: 0.145, b: 0.16, life: 3.4 + R() * 2.6, size: size * (1.8 + R()), fall: 0, drag: 0.35, twinkle: strength * 0.6 }, false); }
}
