import { create } from "zustand";

export type FpsLimit = 0 | 30 | 60;
type Picture = "performance" | "balanced" | "cinematic";
/** What a player can change. `picture` is null until they choose one. */
export type Preferences = { picture: Picture | null; mouseSpeed: number; invertLook: boolean; radioVolume: number; bigText: boolean; showHints: boolean; showMap: boolean; season: string };
export const RECOMMENDED: Omit<Preferences, "season"> = { picture: null, mouseSpeed: 50, invertLook: false, radioVolume: 40, bigText: false, showHints: true, showMap: true };

type SettingsStore = Preferences & {
  change: (p: Partial<Preferences>) => void;
  /** 0 = unlocked (VC Web default); 30 fixes physics; 60 for cooler devices */
  fpsLimit: FpsLimit;
  setFpsLimit: (fps: FpsLimit) => void;
  /** Hide chrome chrome when playing (pointer lock / immersive) */
  immersiveHud: boolean;
  setImmersiveHud: (v: boolean) => void;
  showTouchControls: boolean;
  setShowTouchControls: (v: boolean) => void;
  saveManagerOpen: boolean;
  setSaveManagerOpen: (v: boolean) => void;
};

const LS_KEY = "gta_pnagar_settings_v1";

function loadSettings(): Partial<Preferences & Pick<SettingsStore, "fpsLimit" | "immersiveHud" | "showTouchControls">> {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function persist(partial: object) {
  try {
    const cur = loadSettings();
    localStorage.setItem(LS_KEY, JSON.stringify({ ...cur, ...partial }));
  } catch {
    /* ignore */
  }
}

const initial = loadSettings();

function detectTouchDefault() {
  if (typeof window === "undefined") return false;
  return "ontouchstart" in window || navigator.maxTouchPoints > 0;
}

export const useSettingsStore = create<SettingsStore>((set) => ({
  ...RECOMMENDED,
  season: "blossom",
  ...Object.fromEntries(Object.entries(initial).filter(([k]) => k in RECOMMENDED || k === "season")),
  change: (p) => { persist(p); set(p); },
  fpsLimit: (initial.fpsLimit as FpsLimit) ?? 0,
  setFpsLimit: (fpsLimit) => {
    persist({ fpsLimit });
    set({ fpsLimit });
  },
  immersiveHud: initial.immersiveHud ?? true,
  setImmersiveHud: (immersiveHud) => {
    persist({ immersiveHud });
    set({ immersiveHud });
  },
  showTouchControls: initial.showTouchControls ?? detectTouchDefault(),
  setShowTouchControls: (showTouchControls) => {
    persist({ showTouchControls });
    set({ showTouchControls });
  },
  saveManagerOpen: false,
  setSaveManagerOpen: (saveManagerOpen) => set({ saveManagerOpen }),
}));
