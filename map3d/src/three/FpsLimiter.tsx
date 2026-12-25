import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { useFrozen, useShell } from "@/ui/shell/shellStore";
import { useSettingsStore } from "@/state/settingsStore";

/**
 * When fpsLimit > 0, drive Canvas in demand mode at that rate (VC Web FAQ).
 * When 0 (unlocked), rely on R3F continuous frameloop.
 */
export default function FpsLimiter() {
  const fpsLimit = useSettingsStore((s) => s.fpsLimit);
  const invalidate = useThree((s) => s.invalidate);
  const setFrameloop = useThree((s) => s.setFrameloop), get = useThree((s) => s.get), frozen = useFrozen();
  // Stop at once, dropping any frame already queued: that frame would count the whole session as one step and fail timed tasks.
  useEffect(() => useShell.subscribe((s) => { if (s.ready && (s.paused || s.phase === "menu")) { setFrameloop("never"); get().internal.frames = 0; } }), [get, setFrameloop]);

  useEffect(() => {
    // Paused: nothing moves, nothing is drawn. Starting again also resets the clock, so no time is skipped.
    if (frozen) { setFrameloop("never"); return; }
    if (fpsLimit <= 0) {
      setFrameloop("always");
      invalidate();
      return;
    }

    setFrameloop("demand");
    let raf = 0;
    let last = 0;
    const interval = 1000 / fpsLimit;

    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (t - last >= interval) {
        last = t;
        invalidate();
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
    };
  }, [fpsLimit, frozen, invalidate, setFrameloop]);

  return null;
}
