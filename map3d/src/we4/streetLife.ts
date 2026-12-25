import { isInWe4Area, parseGeometry } from "./area.ts";
import { seeded } from "./random.ts";
import { toWorld } from "./streetBuilder.ts";
import type { P, WallIndex } from "./walls.ts";

/** Things that happen on Padmanabhanagar streets whether or not you are looking. No graphics in here. */
export type Mode = "walk" | "push" | "idle" | "film" | "shove" | "run" | "carry" | "sorry";
export type Role = "scrap" | "veg" | "fighter" | "watcher" | "litterer" | "bag";
export type Actor = { id: string; role: Role; x: number; z: number; yaw: number; speed: number; mode: Mode; say: string | null; look: number };
type Mover = Actor & { lane: P[]; s: number; dir: number; off: number; sayFor: number; next: number; pace: number; goal: P | null; face: P | null; gone: boolean; age: number; stage: string; spot: P | null; held?: boolean };
export type Offer = { id: string; prompt: string };
export type Outcome = { text: string; cash: number; heal: number };

const VEG = ["Tomato! Carrot! Tarkaari-yo!", "Tarkaari, tarkaari! Beans, carrot, tomato!", "Soppu! Fresh soppu, tomato!"], SCRAP = ["Hale paperrr! Kaali seesaaa!", "Hale paper, kabbina, kaali seesa!"];
const FIGHT = ["Nan gaadi touch maadtiya?", "Yaar guru neenu?", "Sorry helu modlu!", "Parking nindu na?"], CROWD = ["Video maadu, video maadu!", "Reel ge super content guru!", "Status haakthini iru...", "Side bidi, frame alli banni!"];
const DUMP = ["Yaaru nodtilla, haaku.", "Naale BBMP avru tagothare."], CAUGHT = ["Ayyo! Nodbitru!", "Naan alla guru, naan alla!"];

export function lanesFrom(roads: any[]): P[][] {
  const lanes: P[][] = [];
  for (const r of roads) {
    if (/foot|path|steps|track|cycle/.test(String(r.road_type ?? r.highway ?? ""))) continue;
    let run: P[] = [];
    const end = () => { if (run.length > 1 && lengthOf(run) > 45) lanes.push(run); run = []; };
    for (const p of parseGeometry(r.geometry)) isInWe4Area(p.lat, p.lng) ? run.push(toWorld(p)) : end();
    end();
  }
  return lanes;
}
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
const lengthOf = (l: P[]) => l.slice(1).reduce((s, p, i) => s + dist(p, l[i]), 0);
/** Point `s` metres along a lane, `off` metres to its side. */
function along(l: P[], s: number, off = 0): P {
  for (let i = 1; i < l.length; i++) {
    const L = dist(l[i], l[i - 1]) || 1e-6; if (s > L && i < l.length - 1) { s -= L; continue; }
    const dx = (l[i].x - l[i - 1].x) / L, dz = (l[i].z - l[i - 1].z) / L; s = Math.min(Math.max(s, 0), L);
    return { x: l[i - 1].x + dx * s - dz * off, z: l[i - 1].z + dz * s + dx * off };
  }
  return l[0];
}

export class StreetLife {
  actors: Mover[] = []; cleaned = 0; rangoli: P[] = [];
  private rnd: () => number; private n = 0; private due = { fight: 50, litter: 18 }; private time = 0;
  private lanes: P[][]; private walls: Pick<WallIndex, "resolve">;
  constructor(lanes: P[][], walls: Pick<WallIndex, "resolve">, seed = "street") { this.lanes = lanes; this.walls = walls; this.rnd = seeded(`life:${seed}`); }

  /** Somewhere on a street between two distances from the player, clear of walls. */
  private place(me: P, near: number, far: number) {
    for (let k = 0; k < 300; k++) {
      const lane = this.lanes[Math.floor(this.rnd() * this.lanes.length)], L = lengthOf(lane), s = 6 + this.rnd() * (L - 12), p = along(lane, s), d = dist(p, me);
      if (d > near && d < far && !this.walls.resolve(p.x, p.z, 1.2)) return { lane, s, p };
    }
    return null;
  }
  private add(role: Role, at: { lane: P[]; s: number }, off: number, more: Partial<Mover> = {}): Mover {
    const p = along(at.lane, at.s, off), a: Mover = { id: `${role}${this.n++}`, role, ...this.clear(p), yaw: 0, speed: 0, mode: "idle", say: null, look: Math.floor(this.rnd() * 997), lane: at.lane, s: at.s, dir: this.rnd() < 0.5 ? 1 : -1, off, sayFor: 0, next: 1 + this.rnd() * 4, pace: 1.1, goal: null, face: null, gone: false, age: 0, stage: "", spot: null, ...more };
    this.actors.push(a); return a;
  }
  private clear(p: P): P { for (let k = 0; k < 4; k++) { const q = this.walls.resolve(p.x, p.z, 0.3); if (!q) break; p = { x: q.x, z: q.z }; } return { x: p.x, z: p.z }; }
  private speak(a: Mover, text: string, secs = 3.2) { a.say = text; a.sayFor = secs; }
  private pick<T>(list: T[]) { return list[Math.floor(this.rnd() * list.length)]; }

  start(what: "fight" | "litter", me: P): boolean {
    const at = this.place(me, 40, 62) ?? this.place(me, 28, 85); if (!at) return false;
    this.due[what] = (what === "fight" ? 150 : 95) + this.rnd() * 40;
    if (what === "fight") {
      for (const side of [-1, 1]) this.add("fighter", at, side * 0.55, { mode: "shove", face: at.p, next: side > 0 ? 0.5 : 2.4 });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + this.rnd() * 0.5, r = 2.5 + this.rnd() * 0.9; this.add("watcher", { lane: at.lane, s: at.s + (i % 2 ? 1 : -1) * (8 + i * 2) }, (this.rnd() - 0.5) * 2, { goal: { x: at.p.x + Math.cos(a) * r, z: at.p.z + Math.sin(a) * r }, face: at.p, mode: "walk", pace: 1.9, stage: "come", next: 6 + i * 2.3 }); }
    } else {
      const spot = this.clear(along(at.lane, at.s, 3)); this.add("litterer", { lane: at.lane, s: at.s - 11 }, 1.4, { spot, stage: "bring", mode: "carry", pace: 1.5, dir: 1, held: true });
    }
    return true;
  }

  update(dt: number, me: P) {
    this.time += dt; for (const k of ["fight", "litter"] as const) if ((this.due[k] -= dt) <= 0) {
      const role = k === "fight" ? "fighter" : "litterer", busy = this.actors.some((a) => a.role === role) || (k === "litter" && this.actors.filter((a) => a.role === "bag").length > 3);
      if (busy || !this.start(k, me)) this.due[k] = 12;
    }
    for (const role of ["scrap", "veg"] as const) if (!this.actors.some((a) => a.role === role)) { const at = this.place(me, 40, 75); if (at) this.add(role, at, 1.5, { mode: "push", stage: "sell", pace: role === "veg" ? 0.95 : 1.15 }); }
    for (const a of this.actors) this.step(a, dt, me);
    // Nobody disappears in front of you.
    this.actors = this.actors.filter((a) => !(a.gone && ((dist(a, me) > 42 && a.age > 12) || a.age > 38)) && !(dist(a, me) > (a.role === "bag" ? 260 : 105)) && a.stage !== "done");
  }

  private step(a: Mover, dt: number, me: P) {
    a.age += dt; if (a.sayFor > 0 && (a.sayFor -= dt) <= 0) a.say = null;
    const d = dist(a, me); let walk = 0;
    if (a.role === "bag") return;
    if (a.role === "scrap" || a.role === "veg") {
      if ((a.next -= dt) <= 0) { this.speak(a, this.pick(a.role === "veg" ? VEG : SCRAP), 3.6); a.next = 7 + this.rnd() * 5; }
      if (d < 2.4) { a.mode = "idle"; a.face = me; } else { a.mode = "push"; a.face = null; walk = a.pace; }
    } else if (a.role === "fighter" && a.stage !== "leave") {
      if ((a.next -= dt) <= 0) { this.speak(a, this.pick(FIGHT), 2.2); a.next = 3.8 + this.rnd() * 2; }
      if (a.age > 95) this.endFight(false);
    } else if (a.role === "watcher" && a.stage !== "leave") {
      if (a.goal && a.age < 16) { if (this.toward(a, a.goal, a.pace, dt) < 0.3) a.goal = null; return; }
      a.goal = null; a.mode = "film"; a.speed = 0; if ((a.next -= dt) <= 0) { this.speak(a, this.pick(CROWD), 2.6); a.next = 9 + this.rnd() * 8; }
    } else if (a.role === "litterer") { this.litter(a, dt, me, d); if (a.stage !== "leave" && a.stage !== "flee") return; walk = a.pace; }
    else walk = a.pace;

    if (walk) {
      const L = lengthOf(a.lane); a.s += a.dir * walk * dt; if (a.s > L - 2) { a.s = L - 2; a.dir = -1; } else if (a.s < 2) { a.s = 2; a.dir = 1; }
      this.toward(a, along(a.lane, a.s, a.off * a.dir), walk * 1.35, dt); a.speed = walk;
    } else a.speed = 0;
    if (a.face && !walk) this.turn(a, Math.atan2(a.face.x - a.x, a.face.z - a.z), dt);
  }

  private litter(a: Mover, dt: number, me: P, d: number) {
    const go = (p: P, v: number) => this.toward(a, p, v, dt);
    if (a.stage === "bring" || a.stage === "return") {
      // Along the lane until level with the spot, then across to it.
      const spot = a.spot!, home = this.nearestS(a.lane, spot), v = a.stage === "bring" ? a.pace : 2.3;
      if (Math.abs(a.s - home) > 0.6) { a.s += Math.sign(home - a.s) * v * dt; go(along(a.lane, a.s, 1.2), v * 1.35); a.speed = v; a.mode = a.held ? "carry" : "walk"; if (a.stage === "bring") a.age = Math.min(a.age, 60); return; }
      if (go(spot, v) > 0.75 && (a.next -= dt) > -9) return;
      a.speed = 0;
      // Caught: stand there and say sorry first, so the lesson is seen.
      if (a.stage === "return") { a.stage = "sorry"; a.mode = "sorry"; a.next = 1.6; return; }
      a.next = 1.6;
      a.held = false; this.actors.push({ ...a, id: `bag${this.n++}`, role: "bag", x: spot.x, z: spot.z, say: null, mode: "idle", gone: false, stage: "", held: false }); this.speak(a, this.pick(DUMP)); a.stage = "dumped"; a.mode = "idle";
    } else if (a.stage === "sorry") {
      a.speed = 0; if ((a.next -= dt) <= 0) { const spot = a.spot!, bag = this.bagAt(spot); if (bag) bag.stage = "done"; a.held = true; a.mode = "carry"; a.stage = "leave"; a.pace = 1.4; a.gone = true; a.age = 0; this.cleaned++; this.rangoli.push({ ...spot }); this.speak(a, "Sorry guru. Kasa gaadi ge ne haaktini.", 4.5); }
    } else if (a.stage === "dumped") { a.speed = 0; if ((a.next -= dt) <= 0) { a.stage = "leave"; a.gone = true; a.age = 0; a.mode = "walk"; a.pace = 1.45; } }
    else if (a.stage === "leave" && !a.held && d < 14) { a.stage = "flee"; a.gone = false; a.mode = "run"; a.pace = 5.2; this.speak(a, this.pick(CAUGHT)); const f = along(a.lane, a.s + 3), b = along(a.lane, a.s - 3); a.dir = dist(f, me) > dist(b, me) ? 1 : -1; }
    else if (a.stage === "flee" && d > 45) { a.stage = "leave"; a.gone = true; a.age = 0; a.mode = "walk"; a.pace = 1.45; }
  }
  private bagAt(p: P) { return this.actors.find((b) => b.role === "bag" && dist(b, p) < 0.5); }
  private nearestS(lane: P[], p: P) { let best = 0, low = 1e9; const L = lengthOf(lane); for (let s = 0; s <= L; s += 0.5) { const d = dist(along(lane, s), p); if (d < low) { low = d; best = s; } } return best; }
  private toward(a: Mover, p: P, v: number, dt: number) {
    const d = dist(a, p); if (d > 0.02) { const k = Math.min(1, (v * dt) / d), q = this.clear({ x: a.x + (p.x - a.x) * k, z: a.z + (p.z - a.z) * k }); if (d > 0.05) this.turn(a, Math.atan2(p.x - a.x, p.z - a.z), dt); a.x = q.x; a.z = q.z; }
    a.speed = v; return dist(a, p);
  }
  private turn(a: Mover, want: number, dt: number) { a.yaw += Math.atan2(Math.sin(want - a.yaw), Math.cos(want - a.yaw)) * (1 - Math.exp(-9 * dt)); }

  private endFight(stopped: boolean) {
    let i = 0; for (const a of this.actors) if ((a.role === "fighter" || a.role === "watcher") && a.stage !== "leave") {
      a.stage = "leave"; a.gone = true; a.age = 0; a.mode = "walk"; a.face = null; a.goal = null; a.pace = 1.4 + this.rnd() * 0.4; a.dir = i++ % 2 ? 1 : -1; a.s = this.nearestS(a.lane, a); a.off = 0.8 + this.rnd(); a.say = null;
      if (stopped && a.role === "fighter") this.speak(a, i === 1 ? "Sari bidu guru... sorry." : "Coffee kudiyona, banni."); else if (stopped && a.look % 3 === 0) this.speak(a, "Che, video half alli nilthu.");
    }
  }

  /** What F would do here, if anything. */
  offer(me: P): Offer | null {
    const near = (r: number, f: (a: Mover) => boolean) => this.actors.filter((a) => dist(a, me) < r && f(a)).sort((a, b) => dist(a, me) - dist(b, me))[0];
    const l = near(2.4, (a) => a.role === "litterer" && ["dumped", "flee", "leave"].includes(a.stage) && !a.held); if (l) return { id: l.id, prompt: "[F] Make them pick it up" };
    const f = near(3.2, (a) => a.role === "fighter" && a.stage !== "leave"); if (f) return { id: f.id, prompt: "[F] Stop the fight" };
    const v = near(2.4, (a) => a.stage === "sell"); if (v) return { id: v.id, prompt: v.role === "veg" ? "[F] Buy carrots and tomatoes · ₹40" : "[F] Sell old newspapers · get ₹60" };
    const b = near(2, (a) => a.role === "bag" && !this.actors.some((q) => q.role === "litterer" && q.spot && dist(q.spot, a) < 0.5)); return b ? { id: b.id, prompt: "[F] Clear the garbage yourself" } : null;
  }
  act(id: string): Outcome | null {
    const a = this.actors.find((q) => q.id === id); if (!a) return null;
    if (a.role === "veg") { a.stage = "sold"; return { text: "“Carrot sweet ide, thagoli!” A bite of carrot on the way.", cash: -40, heal: 10 }; }
    if (a.role === "scrap") { a.stage = "sold"; return { text: "Three kilos of old Prajavani, weighed with a very suspicious scale.", cash: 60, heal: 0 }; }
    if (a.role === "fighter") { this.endFight(true); return { text: "You put your phone away and step in. That is all it took.", cash: 0, heal: 0 }; }
    if (a.role === "bag") { a.stage = "done"; this.cleaned++; this.rangoli.push({ x: a.x, z: a.z }); return { text: "Cleared. Someone will draw a rangoli here by morning.", cash: 0, heal: 0 }; }
    if (a.role === "litterer") { a.stage = "return"; a.gone = false; a.next = 1; a.mode = "walk"; a.s = this.nearestS(a.lane, a); this.speak(a, "Sari sari, ettkothini!"); return { text: "“This is our street. Pick it up.”", cash: 0, heal: 0 }; }
    return null;
  }
}
