/** The dance at Lakshmikanta Park: everyone strikes on the same beat, so it all hangs off one clock. */
export const BPM = 116, BEAT_S = 60 / BPM, STRIKE_EVERY = 2;
export const beatNow = (ms: number) => ms / 1000 / BEAT_S;
/** Sticks together, 1 exactly on the strike and 0 in between. */
export const strike = (beat: number) => Math.pow(0.5 + 0.5 * Math.cos((beat / STRIKE_EVERY) * Math.PI * 2), 3);
/** How far, in seconds, a press is from the nearest strike. */
export function offBeat(ms: number) { const every = BEAT_S * STRIKE_EVERY, t = (ms / 1000) % every; return Math.min(t, every - t); }
export const judge = (off: number) => (off < 0.11 ? "Perfect" : off < 0.21 ? "Good" : "Off the beat");
export const DANCE_STRIKES = 40;
export type Score = { hits: number; best: number; streak: number };
export const press = (s: Score, verdict: string): Score => { const ok = verdict !== "Off the beat", streak = ok ? s.streak + 1 : 0; return { hits: s.hits + (ok ? 1 : 0), streak, best: Math.max(s.best, streak) }; };
export const verdictFor = (s: Score) => { const k = s.hits / DANCE_STRIKES; return k > 0.85 ? "The whole circle is following you now." : k > 0.55 ? "Lovely. An aunty asks which house you are from." : k > 0.2 ? "You found the beat by the end. Go again." : "Two left feet, but everyone is smiling. Go again."; };
/** Two circles turning opposite ways; partners face each other. */
export function dancer(i: number, n: number, beat: number) {
  const inner = i % 2 === 0, pair = Math.floor(i / 2), dir = inner ? 1 : -1, R = inner ? 3.4 : 4.7, a = (pair / (n / 2)) * Math.PI * 2 + dir * beat * 0.035;
  return { x: Math.sin(a) * R, z: Math.cos(a) * R, yaw: a + (inner ? 0 : Math.PI) + Math.sin(beat * Math.PI * 0.5) * 0.35 };
}

/** Drum and stick sounds made on the spot; nothing recorded. */
export class DandiyaBand {
  private ctx: AudioContext; private out: GainNode; private next: number; private n: number; private timer: number; private noise: AudioBuffer;
  private drums: boolean;
  constructor(volume: number, drumsOnly = false) {
    this.drums = drumsOnly;
    this.ctx = new AudioContext(); this.out = this.ctx.createGain(); this.out.gain.value = volume; this.out.connect(this.ctx.destination);
    this.noise = this.ctx.createBuffer(1, 4410, this.ctx.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const half = BEAT_S / 2, now = performance.now() / 1000; this.n = Math.ceil(now / half); this.next = this.n * half; this.timer = window.setInterval(() => this.fill(), 60);
  }
  setVolume(v: number) { this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.15); }
  private fill() {
    const shift = this.ctx.currentTime - performance.now() / 1000; if (this.next < performance.now() / 1000 - 0.1) { const half = BEAT_S / 2; this.n = Math.ceil(performance.now() / 1000 / half); this.next = this.n * half; }
    while (this.next < performance.now() / 1000 + 0.2) {
      const t = Math.max(this.ctx.currentTime, this.next + shift), s = ((this.n % 16) + 16) % 16;
      if ([0, 3, 6, 8, 11, 14].includes(s)) this.drum(t, s % 8 === 0 ? 92 : 128, s % 8 === 0 ? 0.9 : 0.5); if (s % 2 === 1) this.drum(t, 330, 0.14); if (s % 4 === 0 && !this.drums) { this.click(t, 1); this.click(t + 0.012, 0.6); }
      const tune = [0, -1, 2, -1, 4, 2, 0, -1, 5, 4, 2, -1, 4, 2, 0, -1][s], up = Math.floor(this.n / 32) % 2 ? 1.5 : 1; if (tune >= 0 && !this.drums) this.reed(t, 294 * 2 ** ([0, 2, 4, 5, 7, 9][tune] / 12) * up);
      this.n++; this.next += BEAT_S / 2;
    }
  }
  private drum(t: number, f: number, v: number) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.07); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24); o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.26); }
  click(t = this.ctx.currentTime, v = 1) { const b = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); b.buffer = this.noise; f.type = "bandpass"; f.frequency.value = 2300; f.Q.value = 5; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06); b.connect(f).connect(g).connect(this.out); b.start(t); b.stop(t + 0.08); }
  private reed(t: number, f: number) { const o = this.ctx.createOscillator(), l = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); o.type = "sawtooth"; o.frequency.value = f; l.frequency.value = 1500; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.03); g.gain.exponentialRampToValueAtTime(0.001, t + BEAT_S * 0.9); o.connect(l).connect(g).connect(this.out); o.start(t); o.stop(t + BEAT_S); }
  stop() { clearInterval(this.timer); void this.ctx.close(); }
}
