import { create } from "zustand";

/** Something F can do right here, beyond the hand-placed interaction spots. */
export type Doing = { id: string; prompt: string; run: () => void; more?: { prompt: string; run: () => void } };
export const OPEN_PHONE = "we4:phone";
const finders = new Set<(p: { x: number; z: number }) => Doing | null>();
export const offerDoings = (find: (p: { x: number; z: number }) => Doing | null) => { finders.add(find); return () => { finders.delete(find); }; };
export const doingAt = (p: { x: number; z: number }): Doing | null => { for (const f of finders) { const d = f(p); if (d) return d; } return null; };

/** One line of story text at the bottom of the screen for a few seconds. */
export const useCaption = create<{ text: string | null; at: number }>(() => ({ text: null, at: 0 }));
export function caption(text: string, ms = 3800) { const at = performance.now(); useCaption.setState({ text, at }); setTimeout(() => { if (useCaption.getState().at === at) useCaption.setState({ text: null }); }, ms); }
type Busy = "sit" | "eat" | "drink" | "talk" | "pray" | "push" | "dandiya";
/** Where the dance puts the hero, step by step; null when they walk for themselves. */
export const heroPath: { at: { x: number; z: number; yaw: number } | null } = { at: null };
/** A few seconds of looking closely at something, such as an idol or a shelf of dolls. */
export const closeUp = { until: 0, from: [0, 0, 0], at: [0, 0, 0], /** Lens angle, 0 for the usual one. */ fov: 0, /** Keep the hero in the picture. */ show: false };
/** Until when the camera looks up after a rocket. */
export const skyward = { until: 0 };
/** At Holi a click throws a balloon instead of a punch. */
export const throwing = { on: false };
/** What the hero is busy doing with their hands; read by the player's animation. */
export const heroBusy: { mode: Busy | null; until: number } = { mode: null, until: 0 };
export const heroDoes = (mode: Busy, ms: number) => { heroBusy.mode = mode; heroBusy.until = performance.now() + ms; };
