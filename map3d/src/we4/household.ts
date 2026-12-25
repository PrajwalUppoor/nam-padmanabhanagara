import { seeded } from "./random.ts";
import type { Room } from "./rooms.ts";

export type Member = { who: "aunty" | "uncle" | "ajji" | "child"; x: number; z: number; yaw: number; seed: number };
/** Who is home, standing where a visitor sees them without having to squeeze past. Everybody sleeps from eleven to five. */
export function household(r: Room, hour: number, guests: boolean): Member[] {
  if (r.kind !== "home" || (!guests && (hour >= 23 || hour < 5))) return [];
  const k = seeded(`${r.id}:family`), mid = r.o0 + r.opening / 2, first = k() < 0.5 ? -1 : 1, out: Member[] = [];
  const stand = (who: Member["who"], s: number) => {
    // Past the cot on the left or the low bench on the right, if the room is deep enough; otherwise just inside the door.
    const deep = r.d - (guests ? 2.15 : 1.4), clear = s < 0 ? 1 + Math.min(1.9, r.d - 1.6) + 0.3 : r.w > 3 ? 1.1 + Math.min(1.4, r.d - 1.6) + 0.3 : 0.4, inner = deep >= clear;
    const u = inner ? (s < 0 ? r.x0 + 0.4 : r.x0 + r.w - 0.4) : mid + s * Math.min(r.opening / 2 + 0.42, r.w / 2 - 0.3), dd = r.t + (inner ? Math.min(deep, 3.6) : 0.5);
    const x = r.a.x + r.r.x * u - r.n.x * dd, z = r.a.z + r.r.z * u - r.n.z * dd, tx = r.a.x + r.r.x * mid - r.n.x * r.t, tz = r.a.z + r.r.z * mid - r.n.z * r.t;
    out.push({ who, x, z, yaw: inner ? Math.atan2(tx - x, tz - z) : Math.atan2(r.a.x + r.r.x * mid - r.n.x * (r.t + 1.1) - x, r.a.z + r.r.z * mid - r.n.z * (r.t + 1.1) - z), seed: Math.floor(k() * 1e6) });
  };
  const roll = k(); stand(roll < 0.5 ? "aunty" : roll < 0.75 ? "ajji" : "uncle", first);
  if (guests || k() < 0.45) stand(k() < 0.6 ? "child" : roll < 0.75 ? "uncle" : "aunty", -first);
  return out;
}
const WELCOME: Record<string, string[]> = {
  ganesha: ["Banni, banni! Ganesha has come home.", "Take prasada before you go.", "How many houses so far?"],
  navaratri: ["Banni! See our gombe.", "The children set every step.", "Take sundal, no saying no."],
  deepavali: ["Careful with the rockets, ma.", "Have some chakli first.", "Happy Deepavali!"],
  ugadi: ["Bevu bella, take, take.", "Holige is getting cold.", "Ugadi habbada shubhashaya!"],
  holi: ["No colours inside the house!", "Go play outside, go.", "Wash your hands first."],
  any: ["Oota aytha?", "Come, sit. Coffee?", "The power went again, no?", "How is your mother?", "Leave the chappals there."],
};
export const welcome = (season: string, seed: number) => { const l = WELCOME[season] ?? WELCOME.any; return l[seed % l.length]; };
