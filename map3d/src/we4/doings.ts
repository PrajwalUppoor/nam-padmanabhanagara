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
/** What the hero is busy doing with their hands; read by the player's animation. */
export const heroBusy: { mode: "eat" | "drink" | "talk" | null; until: number } = { mode: null, until: 0 };
export const heroDoes = (mode: "eat" | "drink" | "talk", ms: number) => { heroBusy.mode = mode; heroBusy.until = performance.now() + ms; };
