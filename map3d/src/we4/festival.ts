import { create } from "zustand";
import type { Season } from "./seasons";

type Mark = { lat: number; lng: number; done: boolean };
type Festival = { seen: Partial<Record<Season, string[]>>; total: number; marks: Mark[]; dancing: boolean; see: (season: Season, id: string) => number };
const KEY = "we4-festival-seen", load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } };
/** Which homes have been visited this festival, and whether the dance is on. */
export const useFestival = create<Festival>((set, get) => ({
  seen: load(), total: 0, marks: [], dancing: false,
  see: (season, id) => { const had = get().seen[season] ?? []; if (had.includes(id)) return had.length; const seen = { ...get().seen, [season]: [...had, id] }; set({ seen }); try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* still counts for now */ } return had.length + 1; },
}));
