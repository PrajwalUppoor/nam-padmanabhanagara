import { hasTable, type Room } from "./rooms.ts";
import { seeded } from "./random.ts";

/** The time of year. Each one dresses the same streets differently. */
export type Season = "ordinary" | "holi" | "blossom" | "ugadi" | "ganesha" | "navaratri" | "deepavali";
export type StringOf = "flags" | "leaves" | "bulbs";
export type SeasonInfo = { id: Season; name: string; kn: string; about: string; hour: number; strings?: StringOf; colours?: string[] };
export const SEASONS: SeasonInfo[] = [
  { id: "blossom", name: "Pink blossom", kn: "ಹೂವಿನ ಕಾಲ", about: "February at dawn. The pink trumpet trees are out and petals drift down the main road.", hour: 6.35 },
  { id: "holi", name: "Holi", kn: "ಹೋಳಿ", about: "Water balloons and colour in the lane. Chase, throw, get soaked.", hour: 10.2 },
  { id: "ugadi", name: "Ugadi", kn: "ಯುಗಾದಿ", about: "New year morning. Mango leaves on every door and fresh rangoli.", hour: 7.4, strings: "leaves", colours: ["#4f8a2f", "#3f7426", "#f6a41c", "#5d9a36"] },
  { id: "ganesha", name: "Ganesha Habba", kn: "ಗಣೇಶ ಹಬ್ಬ", about: "Saffron bunting, a pandal on Carmel ground and the ratha on the temple road. See 21 Ganeshas, house to house.", hour: 16.6, strings: "flags", colours: ["#ff7a12", "#ff8f1f", "#f96a08", "#ffc02e"] },
  { id: "navaratri", name: "Navaratri", kn: "ನವರಾತ್ರಿ", about: "Doll displays in nine homes, then dandiya under the lights at Lakshmikanta Park.", hour: 18.75, strings: "bulbs", colours: ["#ffb43a", "#ff5d8f", "#5ad1ff", "#8dff7a", "#ff8a3c"] },
  { id: "deepavali", name: "Deepavali", kn: "ದೀಪಾವಳಿ", about: "Lamps on every doorstep. Rockets, flower pots, bhuchakra and sara pataki on Carmel ground.", hour: 19.5, strings: "bulbs", colours: ["#ffb23e", "#ffcf6b", "#ff9a2e"] },
  { id: "ordinary", name: "Any other day", kn: "ಎಂದಿನ ದಿನ", about: "The neighbourhood as it always is.", hour: 16.4 },
];
export const seasonInfo = (id: string) => SEASONS.find((s) => s.id === id) ?? SEASONS[0];

/** Homes with a Ganesha or a doll display: roomy ones, spread out, starting near the middle and working outwards. */
export function festivalHomes(rooms: Room[], season: Season, from: { x: number; z: number }): Room[] {
  const want = season === "ganesha" ? 21 : season === "navaratri" ? 9 : 0, out: Room[] = [];
  const d = (r: Room) => Math.hypot(r.door.x - from.x, r.door.z - from.z);
  for (const gap of [24, 14, 8]) for (const r of [...rooms].sort((a, b) => d(a) - d(b))) {
    if (out.length >= want) return out;
    if (r.kind !== "home" || r.w < 2.8 || r.d < 3.2 || (season === "navaratri" && hasTable(r.id)) || out.some((q) => Math.hypot(q.door.x - r.door.x, q.door.z - r.door.z) < gap)) continue;
    out.push(r);
  }
  return out;
}
/** Where the display stands: against the back wall, facing the door. */
export function displayAt(r: Room, depth: number) {
  const x = r.x0 + r.w / 2, d = r.t + r.d - depth;
  return { x: r.a.x + r.r.x * x - r.n.x * d, z: r.a.z + r.r.z * x - r.n.z * d, yaw: Math.atan2(r.n.x, r.n.z) };
}

export type Line = { a: { x: number; y: number; z: number }; b: { x: number; y: number; z: number } };
export type Hung = { x: number; y: number; z: number; yaw: number; colour: number; swing: number };
/** Strings across the lanes, from kerb to kerb, high enough for a bus. */
export function streetStrings(lanes: { x: number; z: number }[][], half: number[], every: number, inside: (x: number, z: number) => boolean): Line[] {
  const out: Line[] = [];
  lanes.forEach((pts, k) => {
    const r = seeded(`strings:${k}`); let left = every * 0.5;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.z - a.z); if (L < 0.1) continue; const tx = (b.x - a.x) / L, tz = (b.z - a.z) / L;
      for (; left < L; left += every) {
        const x = a.x + tx * left, z = a.z + tz * left, w = half[k] + 1.1, slant = (r() - 0.5) * 3; if (!inside(x, z)) continue;
        out.push({ a: { x: x - tz * w + tx * slant, y: 5.9 + r() * 0.5, z: z + tx * w + tz * slant }, b: { x: x + tz * w - tx * slant, y: 5.9 + r() * 0.5, z: z - tx * w - tz * slant } });
      }
      left -= L;
    }
  });
  return out;
}
export const sag = (l: Line, t: number) => ({ x: l.a.x + (l.b.x - l.a.x) * t, y: l.a.y + (l.b.y - l.a.y) * t - Math.sin(t * Math.PI) * Math.hypot(l.b.x - l.a.x, l.b.z - l.a.z) * 0.055, z: l.a.z + (l.b.z - l.a.z) * t });
export function hang(lines: Line[], step: number, colours: number): Hung[] {
  return lines.flatMap((l, k) => { const n = Math.floor(Math.hypot(l.b.x - l.a.x, l.b.z - l.a.z) / step), yaw = Math.atan2(l.b.x - l.a.x, l.b.z - l.a.z) + Math.PI / 2; return Array.from({ length: n }, (_, i) => ({ ...sag(l, (i + 0.5) / n), yaw, colour: (i + k) % colours, swing: ((i * 0.37 + k) % 1) * 6.28 })); });
}
