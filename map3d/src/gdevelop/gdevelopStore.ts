import { create } from "zustand";
import type { GDevelopSceneEntry, PNagarExitResult, PNagarPlayerSnapshot } from "./protocol";

type GDevelopSession = {
  sessionId: string;
  sceneId: string;
  entryUrl: string;
  title: string;
  startedAt: number;
};

type GDevelopStore = {
  catalog: GDevelopSceneEntry[];
  catalogLoaded: boolean;
  session: GDevelopSession | null;
  lastResult: PNagarExitResult | null;
  loadCatalog: () => Promise<void>;
  openScene: (sceneId: string, opts?: { title?: string; entryUrl?: string }) => boolean;
  closeSession: (result?: PNagarExitResult) => void;
  getScene: (id: string) => GDevelopSceneEntry | undefined;
};

function uid() {
  return `gd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export const useGDevelopStore = create<GDevelopStore>((set, get) => ({
  catalog: [],
  catalogLoaded: false,
  session: null,
  lastResult: null,

  loadCatalog: async () => {
    try {
      const res = await fetch("/gdevelop/scenes.json", { cache: "no-store" });
      if (!res.ok) {
        set({ catalog: [], catalogLoaded: true });
        return;
      }
      const json = await res.json();
      const scenes = Array.isArray(json?.scenes) ? (json.scenes as GDevelopSceneEntry[]) : [];
      set({ catalog: scenes, catalogLoaded: true });
    } catch {
      set({ catalog: [], catalogLoaded: true });
    }
  },

  getScene: (id) => get().catalog.find((s) => s.id === id),

  openScene: (sceneId, opts) => {
    const fromCatalog = get().getScene(sceneId);
    const entryUrl = opts?.entryUrl || fromCatalog?.gdjsExportUrl || fromCatalog?.entryUrl;
    if (!entryUrl) return false;
    set({
      session: {
        sessionId: uid(),
        sceneId,
        entryUrl,
        title: opts?.title || fromCatalog?.title || sceneId,
        startedAt: Date.now(),
      },
      lastResult: null,
    });
    return true;
  },

  closeSession: (result) => {
    set({
      session: null,
      lastResult: result || null,
    });
  },
}));

/** Snapshot helpers for host → island init */
export function snapshotFromCarStore(car: {
  cash: number;
  health: number;
  wantedStars: number;
  characterId?: string;
}): PNagarPlayerSnapshot {
  return {
    cash: car.cash,
    health: car.health,
    wantedStars: car.wantedStars,
    characterId: car.characterId,
  };
}
