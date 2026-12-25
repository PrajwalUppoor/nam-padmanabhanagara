import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { create } from "zustand";
import { useSettingsStore } from "@/state/settingsStore";

export type VisualPreset = "performance" | "balanced" | "cinematic";

type VisualState = {
  preset: VisualPreset;
  exposure: number;
  shadows: boolean;
  antialias: boolean;
  setPreset: (p: VisualPreset) => void;
  applyJson: (raw: Partial<VisualState>) => void;
};

const PRESETS: Record<VisualPreset, { exposure: number; shadows: boolean; antialias: boolean; tone: THREE.ToneMapping }> = {
  performance: { exposure: 1.0, shadows: false, antialias: false, tone: THREE.LinearToneMapping },
  balanced: { exposure: 1.05, shadows: false, antialias: true, tone: THREE.ACESFilmicToneMapping },
  cinematic: { exposure: 1.15, shadows: true, antialias: true, tone: THREE.ACESFilmicToneMapping },
};

export const useVisualQualityStore = create<VisualState>((set) => ({
  preset: "balanced",
  exposure: 1.05,
  shadows: false,
  antialias: true,
  setPreset: (preset) => {
    const p = PRESETS[preset];
    set({ preset, exposure: p.exposure, shadows: p.shadows, antialias: p.antialias });
  },
  applyJson: (raw) =>
    set((s) => {
      const preset = (raw.preset as VisualPreset) || s.preset;
      const base = PRESETS[preset] || PRESETS.balanced;
      return {
        preset,
        exposure: typeof raw.exposure === "number" ? raw.exposure : base.exposure,
        shadows: typeof raw.shadows === "boolean" ? raw.shadows : base.shadows,
        antialias: typeof raw.antialias === "boolean" ? raw.antialias : base.antialias,
      };
    }),
}));

/** Applies ACES / exposure / shadow map — Ghost/Uncharted-readable lighting without heavy post stack. */
export function VisualQualityController() {
  const { gl } = useThree();
  const preset = useVisualQualityStore((s) => s.preset);
  const exposure = useVisualQualityStore((s) => s.exposure);
  const shadows = useVisualQualityStore((s) => s.shadows);

  useEffect(() => {
    const cfg = PRESETS[preset] || PRESETS.balanced;
    gl.toneMapping = cfg.tone;
    gl.toneMappingExposure = exposure;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.shadowMap.enabled = shadows;
    if (shadows) {
      gl.shadowMap.type = THREE.PCFSoftShadowMap;
    }
  }, [gl, preset, exposure, shadows]);

  const picture = useSettingsStore((s) => s.picture);
  useEffect(() => { useVisualQualityStore.getState().setPreset(picture ?? "cinematic"); }, [picture]);

  useEffect(() => {
    let cancelled = false;
    const pull = async () => {
      try {
        const res = await fetch("/world/visual.json", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const json = await res.json();
        // Once the player has picked a picture quality, that wins.
        if (useSettingsStore.getState().picture) return;
        useVisualQualityStore.getState().applyJson(json);
      } catch {
        /* optional file */
      }
    };
    pull();
    const id = window.setInterval(pull, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  return null;
}
