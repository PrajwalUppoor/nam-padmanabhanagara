import { create } from "zustand";
import type {
  AnimCraftState,
  EnvCraftState,
  WorldCraftDocument,
  WorldObject,
  WorldObjectKind,
} from "./types";
import { emptyWorldDoc } from "./types";
import { sanitizeCraftDocument } from "./sanitize";

type WorldCraftStore = {
  doc: WorldCraftDocument;
  loaded: boolean;
  dirty: boolean;
  setDoc: (doc: WorldCraftDocument) => void;
  loadFromJson: (raw: unknown) => void;
  upsertObject: (obj: WorldObject) => void;
  removeObject: (id: string) => void;
  clearKind: (kind: WorldObjectKind) => void;
  patchEnv: (partial: Partial<EnvCraftState>) => void;
  patchAnim: (partial: Partial<AnimCraftState>) => void;
  getObject: (id: string) => WorldObject | undefined;
  listByKind: (kind: WorldObjectKind) => WorldObject[];
  exportJson: () => string;
  markClean: () => void;
};

function stamp(doc: WorldCraftDocument): WorldCraftDocument {
  return { ...doc, updatedAt: new Date().toISOString() };
}

export const useWorldCraftStore = create<WorldCraftStore>((set, get) => ({
  doc: emptyWorldDoc(),
  loaded: false,
  dirty: false,

  setDoc: (doc) => set({ doc: stamp(doc), loaded: true, dirty: true }),

  loadFromJson: (raw) => {
    try {
      const { doc, report } = sanitizeCraftDocument(raw);
      if (report.dropped.length && typeof console !== "undefined") {
        console.warn("[world-craft] dropped invalid objects:", report.dropped.slice(0, 20));
      }
      set({ doc, loaded: true, dirty: false });
    } catch {
      set({ doc: emptyWorldDoc(), loaded: true, dirty: false });
    }
  },

  upsertObject: (obj) =>
    set((s) => {
      const others = s.doc.objects.filter((o) => o.id !== obj.id);
      return {
        doc: stamp({ ...s.doc, objects: [...others, obj] }),
        dirty: true,
      };
    }),

  removeObject: (id) =>
    set((s) => ({
      doc: stamp({ ...s.doc, objects: s.doc.objects.filter((o) => o.id !== id) }),
      dirty: true,
    })),

  clearKind: (kind) =>
    set((s) => ({
      doc: stamp({
        ...s.doc,
        objects: s.doc.objects.filter((o) => o.kind !== kind),
      }),
      dirty: true,
    })),

  patchEnv: (partial) =>
    set((s) => ({
      doc: stamp({ ...s.doc, env: { ...s.doc.env, ...partial } }),
      dirty: true,
    })),

  patchAnim: (partial) =>
    set((s) => ({
      doc: stamp({ ...s.doc, anim: { ...s.doc.anim, ...partial } }),
      dirty: true,
    })),

  getObject: (id) => get().doc.objects.find((o) => o.id === id),

  listByKind: (kind) => get().doc.objects.filter((o) => o.kind === kind),

  exportJson: () => JSON.stringify(get().doc, null, 2),

  markClean: () => set({ dirty: false }),
}));

/** Browser console / agent bridge */
export function installWorldDebugBridge() {
  if (typeof window === "undefined") return;
  (window as any).__GTA_WORLD__ = {
    get: () => useWorldCraftStore.getState().doc,
    export: () => useWorldCraftStore.getState().exportJson(),
    upsert: (obj: WorldObject) => useWorldCraftStore.getState().upsertObject(obj),
    remove: (id: string) => useWorldCraftStore.getState().removeObject(id),
    env: (p: Partial<EnvCraftState>) => useWorldCraftStore.getState().patchEnv(p),
    anim: (p: Partial<AnimCraftState>) => useWorldCraftStore.getState().patchAnim(p),
    list: (kind?: WorldObjectKind) =>
      kind
        ? useWorldCraftStore.getState().listByKind(kind)
        : useWorldCraftStore.getState().doc.objects,
  };

  // Lazy GDevelop bridge (avoid circular import at module top)
  import("@/gdevelop/gdevelopStore").then(({ useGDevelopStore }) => {
    (window as any).__GTA_GD__ = {
      open: (sceneId: string) => useGDevelopStore.getState().openScene(sceneId),
      close: () => useGDevelopStore.getState().closeSession({ toast: "Closed via console" }),
      catalog: () => useGDevelopStore.getState().catalog,
      session: () => useGDevelopStore.getState().session,
      reloadCatalog: () => useGDevelopStore.getState().loadCatalog(),
    };
  });
}
