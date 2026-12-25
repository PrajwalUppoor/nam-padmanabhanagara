import * as THREE from "three";
import { GROUND_Y } from "@/game/vehicles";

type Spark = { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; g: number; b: number; life: number; size: number; fall: number; drag: number; delay?: number; twinkle?: number };
/** Thousands of sparks for the price of one: each is written once, and the graphics card flies it from there. */
export class Sparks {
  points: THREE.Points; time = 0; private at = 0; private n: number; private a: Record<"position" | "vel" | "col" | "life" | "way", THREE.BufferAttribute>; private lo = Infinity; private hi = -1; private u = { time: { value: 0 }, scale: { value: 700 } };
  constructor(n: number, glowing: boolean) {
    this.n = n; const g = new THREE.BufferGeometry(), at = (k: number) => new THREE.BufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage) as THREE.BufferAttribute;
    this.a = { position: at(3), vel: at(3), col: at(4), life: at(2), way: at(3) }; for (const k in this.a) g.setAttribute(k, this.a[k as "vel"]); (this.a.life.array as Float32Array).fill(-99);
    const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: glowing ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec3 vel, way; attribute vec4 col; attribute vec2 life; uniform float time, scale; varying vec4 c;
        void main(){ float age = time - life.x, k = age / life.y; vec3 p = position + vel * (1. - exp(-way.y * age)) / way.y; p.y -= way.x * (age - (1. - exp(-way.y * age)) / way.y) / way.y; p.y = max(p.y, ${(GROUND_Y + 0.015).toFixed(3)});
          bool on = age >= 0. && k < 1.; float f = ${glowing ? "pow(1. - k, .8) * mix(1., .35 + .65 * step(.5, fract(sin(floor(time * 24.) * 12.9 + position.x * 91.) * 437.)), way.z)" : "smoothstep(0., .08, k) * (1. - smoothstep(.55, 1., k))"};
          c = vec4(col.rgb ${glowing ? "* f" : ""}, ${glowing ? "1." : "col.a * f"}); vec4 v = viewMatrix * vec4(p, 1.); gl_Position = on ? projectionMatrix * v : vec4(2., 2., 2., 1.); gl_PointSize = on ? clamp(abs(vel_size) * scale / -v.z, 1.2, 420.) : 0.; }`.replace("abs(vel_size)", glowing ? "col.a" : "(way.z * (.35 + k * .9))"),
      fragmentShader: `varying vec4 c; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; ${glowing ? "gl_FragColor = vec4(c.rgb * (exp(-d * d * 5.) + step(d, .3) * .8), 1.);" : "gl_FragColor = vec4(c.rgb, c.a * (1. - smoothstep(.3, 1., d)));"}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = glowing ? 6 : 5;
  }
  /** For smoke and paper, `size` is metres across and the colour's strength is `twinkle`. */
  add(s: Spark, glowing = true) {
    const i = this.at; this.at = (i + 1) % this.n; this.a.position.setXYZ(i, s.x, s.y, s.z); this.a.vel.setXYZ(i, s.vx, s.vy, s.vz); this.a.col.setXYZW(i, s.r, s.g, s.b, glowing ? s.size : (s.twinkle ?? 0.3)); this.a.life.setXY(i, this.time + (s.delay ?? 0), s.life); this.a.way.setXYZ(i, s.fall, Math.max(0.05, s.drag), glowing ? (s.twinkle ?? 0) : s.size);
    this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i);
  }
  update(dt: number, height: number, fov: number) {
    this.time += dt; this.u.time.value = this.time; this.u.scale.value = height / (2 * Math.tan((fov * Math.PI) / 360));
    if (this.hi < 0) return; for (const k in this.a) { const a = this.a[k as "vel"]; a.clearUpdateRanges(); a.addUpdateRange(this.lo * a.itemSize, (this.hi - this.lo + 1) * a.itemSize); a.needsUpdate = true; } this.lo = Infinity; this.hi = -1;
  }
  dispose() { this.points.geometry.dispose(); (this.points.material as THREE.Material).dispose(); }
}

/** Bangs, fizzes and whistles made on the spot, quieter the further away they are. */
export class CrackerSound {
  private ctx: AudioContext | null = null; private noise!: AudioBuffer; private out!: GainNode; ears = { x: 0, z: 0 }; volume = 0.7;
  private ready() { if (!this.ctx) { this.ctx = new AudioContext(); this.out = this.ctx.createGain(); this.out.connect(this.ctx.destination); this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } this.out.gain.value = this.volume; return this.ctx; }
  private hush(x: number, z: number) { return 1 / (1 + (Math.hypot(x - this.ears.x, z - this.ears.z) / 14) ** 1.6); }
  private burst(v: number, secs: number, freq: number, type: BiquadFilterType, delay = 0) { if (v < 0.01) return; const c = this.ready(), t = c.currentTime + delay, b = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); b.buffer = this.noise; b.loop = true; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + secs); b.connect(f).connect(g).connect(this.out); b.start(t, Math.random() * 0.8); b.stop(t + secs); }
  bang(x: number, z: number, big = 1) { const v = this.hush(x, z), late = Math.hypot(x - this.ears.x, z - this.ears.z) / 343; this.burst(v * 0.9 * big, 0.09 + big * 0.1, 3200, "lowpass", late); this.burst(v * 0.7 * big, 0.25 + big * 0.5, 240, "lowpass", late); }
  crackle(x: number, z: number) { this.burst(this.hush(x, z) * 0.22, 0.05, 4200, "bandpass"); }
  hiss(x: number, z: number, secs: number, v = 0.16) { this.burst(this.hush(x, z) * v, secs, 3600, "highpass"); }
  whistle(x: number, z: number, secs: number) { const v = this.hush(x, z) * 0.1; if (v < 0.01) return; const c = this.ready(), t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(2600, t + secs); g.gain.setValueAtTime(v, t); g.gain.linearRampToValueAtTime(0.0001, t + secs); o.connect(g).connect(this.out); o.start(t); o.stop(t + secs); this.hiss(x, z, secs, 0.3); }
  pause(on: boolean) { if (on) void this.ctx?.suspend(); else void this.ctx?.resume(); }
  close() { void this.ctx?.close(); this.ctx = null; }
}
