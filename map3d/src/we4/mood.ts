/** Colours and strengths of the light through the day, tuned for a warm, dusty, late-afternoon street. */
export type Mood = { sun: number; sunColor: number[]; sky: number; skyColor: number[]; groundColor: number[]; fill: number; top: number[]; haze: number[]; reflect: number };
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const at = (hour: number, sun: number, sunColor: string, sky: number, skyColor: string, groundColor: string, fill: number, top: string, haze: string, reflect: number) =>
  ({ hour, m: { sun, sunColor: hex(sunColor), sky, skyColor: hex(skyColor), groundColor: hex(groundColor), fill, top: hex(top), haze: hex(haze), reflect } });
const KEYS = [
  at(0, 0.25, "#8ba6c6", 0.5, "#3a4a6a", "#20202a", 0.3, "#0a1020", "#161c2c", 0.15),
  at(5.2, 0.25, "#8ba6c6", 0.5, "#3a4a6a", "#20202a", 0.3, "#141c30", "#2a2c3c", 0.15),
  at(6.1, 1.6, "#ffa07e", 1.35, "#d0aecb", "#7a5c66", 0.45, "#8c93cc", "#ffc0ae", 0.4),
  at(6.8, 2.2, "#ffbe8c", 1.4, "#b9b4cc", "#6b5a48", 0.35, "#7f93aa", "#d9bfa2", 0.35),
  at(10, 2.7, "#fff0d8", 1.7, "#b4c6d6", "#85755f", 0.4, "#7d9fbd", "#cfd3cf", 0.45),
  at(15, 2.8, "#ffe6bf", 1.6, "#b2c0cc", "#85725a", 0.4, "#7f9bb2", "#d6cdb8", 0.45),
  at(16.8, 2.9, "#ffcf92", 1.35, "#a9b2c0", "#7d654c", 0.35, "#7e90a4", "#dcbf98", 0.4),
  at(17.5, 2.4, "#ffb066", 1.2, "#a09cb0", "#6e5540", 0.32, "#6d7596", "#e2a46c", 0.35),
  at(18, 1.9, "#ff8644", 1.1, "#94859f", "#604838", 0.3, "#5f588c", "#e08a55", 0.3),
  at(18.4, 1.1, "#ff7448", 0.95, "#80709a", "#4c3a3a", 0.3, "#443f78", "#c0654e", 0.25),
  at(19, 0.4, "#c88a80", 0.8, "#5a5c7c", "#302832", 0.3, "#262c48", "#6a4c50", 0.2),
  at(20.2, 0.25, "#8ba6c6", 0.5, "#3a4a6a", "#20202a", 0.3, "#0a1020", "#161c2c", 0.15),
  at(24, 0.25, "#8ba6c6", 0.5, "#3a4a6a", "#20202a", 0.3, "#0a1020", "#161c2c", 0.15),
];
export function moodAt(hour: number): Mood {
  const h = ((hour % 24) + 24) % 24, i = Math.max(1, KEYS.findIndex((k) => k.hour > h)), a = KEYS[i - 1], b = KEYS[i], t = (h - a.hour) / (b.hour - a.hour);
  const mix = (p: any, q: any): any => (Array.isArray(p) ? p.map((v, k) => v + (q[k] - v) * t) : p + (q - p) * t);
  return Object.fromEntries(Object.keys(a.m).map((k) => [k, mix((a.m as any)[k], (b.m as any)[k])])) as Mood;
}
/** Sun position: east (+x) in the morning, west (-x) in the evening, slightly south (+z). */
export function sunAt(hour: number): [number, number, number] {
  const a = ((hour - 6) / 12) * Math.PI;
  return [Math.cos(a) * 240, Math.sin(a) * 280, 70];
}
