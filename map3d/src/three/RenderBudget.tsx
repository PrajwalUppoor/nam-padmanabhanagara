import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useSettingsStore } from "@/state/settingsStore";

/** Adjust pixel cost slowly, and expose real renderer counters for profiling. */
export default function RenderBudget() {
  const { gl, setDpr } = useThree();
  const samples = useRef({ elapsed: 0, frames: 0, dpr: 1, warmup: 5 });
  useEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    samples.current.dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1 : 1.5);
    setDpr(samples.current.dpr);
    return () => { delete (window as any).__GTA_RENDER__; };
  }, [setDpr]);
  useFrame((_, delta) => {
    if (document.hidden) return;
    const s = samples.current;
    if (s.warmup > 0) { s.warmup -= delta; return; }
    s.elapsed += delta;
    s.frames++;
    if (s.elapsed < 2) return;
    const fps = s.frames / s.elapsed;
    const limit = useSettingsStore.getState().fpsLimit;
    const target = limit || 60;
    const maxDpr = Math.min(window.devicePixelRatio || 1,
      window.matchMedia("(pointer: coarse)").matches ? 1 : 1.5);
    const next = fps < target * 0.8 ? Math.max(0.75, s.dpr - 0.15)
      : fps > target * 0.97 ? Math.min(maxDpr, s.dpr + 0.05) : s.dpr;
    (window as any).__GTA_RENDER__ = {
      fps: Math.round(fps), dpr: s.dpr, calls: gl.info.render.calls,
      triangles: gl.info.render.triangles, geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
    };
    if (Math.abs(next - s.dpr) > 0.01) { s.dpr = next; setDpr(next); }
    s.elapsed = 0;
    s.frames = 0;
  });
  return null;
}
