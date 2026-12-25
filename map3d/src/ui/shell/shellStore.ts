import { create } from "zustand";

export type Phase = "menu" | "playing";
type Shell = { phase: Phase; paused: boolean; mapLoaded: boolean; ready: boolean; progress: number; set: (s: Partial<Omit<Shell, "set">>) => void };
/** Which screen is up, and how far the world has got with loading. */
export const useShell = create<Shell>((set) => ({ phase: "menu", paused: false, mapLoaded: false, ready: false, progress: 0, set }));
/** The world stands still behind the pause screen, and behind the title once it has loaded. */
export const useFrozen = () => useShell((s) => s.ready && (s.paused || s.phase === "menu"));
