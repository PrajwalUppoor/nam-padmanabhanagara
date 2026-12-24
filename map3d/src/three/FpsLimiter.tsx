import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { useSettingsStore } from "@/state/settingsStore";

/**
 * When fpsLimit > 0, drive Canvas in demand mode at that rate (VC Web FAQ).
 * When 0 (unlocked), rely on R3F continuous frameloop.
 */
export default function FpsLimiter() {
  const fpsLimit = useSettingsStore((s) => s.fpsLimit);
  const invalidate = useThree((s) => s.invalidate);
  const setFrameloop = useThree((s) => s.set);

  useEffect(() => {
    if (fpsLimit <= 0) {
      setFrameloop({ frameloop: "always" });
      return;
    }

    setFrameloop({ frameloop: "demand" });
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
      setFrameloop({ frameloop: "always" });
    };
  }, [fpsLimit, invalidate, setFrameloop]);

  return null;
}
