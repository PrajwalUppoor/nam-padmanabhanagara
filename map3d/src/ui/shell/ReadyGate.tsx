import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useProgress } from "@react-three/drei";
import { useShell } from "./shellStore";

/** Lives in the scene. Says the world is ready once it has drawn steadily with nothing left to fetch. */
export function ReadyGate() {
  const s = useRef({ frames: 0, quiet: 0, time: 0 }), { set } = useShell.getState();
  useEffect(() => { set({ progress: Math.max(useShell.getState().progress, 55) }); }, [set]);
  useFrame((_, dt) => {
    if (useShell.getState().ready) return;
    const q = s.current, { active, loaded, total } = useProgress.getState(); q.frames++; q.time += dt; q.quiet = active ? 0 : q.quiet + Math.min(dt, 0.1);
    const next = 55 + 25 * (total ? loaded / total : 1) + 20 * Math.min(1, q.frames / 40), ready = (q.frames > 40 && q.quiet > 0.5) || q.time > 20;
    if (ready) set({ ready: true, progress: 100 }); else if (next > useShell.getState().progress + 1) set({ progress: Math.min(98, next) });
  });
  return null;
}
