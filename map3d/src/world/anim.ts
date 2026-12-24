/**
 * Procedural animation helpers driven by world craft `anim` state.
 * NPCs / player systems can read these each frame.
 */
import { useWorldCraftStore } from "./worldStore";
import type { AnimClip } from "./types";

export function getAnimState() {
  return useWorldCraftStore.getState().doc.anim;
}

export function sampleClip(
  clip: AnimClip,
  phase: number,
  fallbackAmp = 1,
  fallbackFreq = 1
): { y: number; yaw: number; scaleY: number } {
  const anim = getAnimState();
  const ov = anim.clipOverrides[clip];
  const amp = (ov?.amp ?? fallbackAmp) * (clip === "walk" || clip === "run" ? anim.playerWalkBob : 1);
  const freq = (ov?.freq ?? fallbackFreq) * anim.npcSpeed;
  const t = phase * freq;

  switch (clip) {
    case "walk":
    case "run":
      return {
        y: Math.sin(t * 8) * 0.04 * amp,
        yaw: Math.sin(t * 4) * 0.08 * amp,
        scaleY: 1 + Math.sin(t * 8) * 0.03 * amp,
      };
    case "laugh":
      return anim.enableLaughBounce
        ? { y: Math.abs(Math.sin(t * 6)) * 0.12 * amp, yaw: 0, scaleY: 1 }
        : { y: 0, yaw: 0, scaleY: 1 };
    case "talk":
      return anim.enableTalkGestures
        ? { y: 0, yaw: Math.sin(t * 3) * 0.15 * amp, scaleY: 1 }
        : { y: 0, yaw: 0, scaleY: 1 };
    case "punch":
      return { y: 0, yaw: Math.sin(t * 20) * 0.4 * amp, scaleY: 1 };
    case "wave":
      return { y: 0, yaw: Math.sin(t * 5) * 0.5 * amp, scaleY: 1 };
    case "sit":
      return { y: -0.35 * amp, yaw: 0, scaleY: 0.92 };
    case "drive":
      return { y: Math.sin(t * 10) * 0.02 * amp, yaw: 0, scaleY: 1 };
    case "idle":
    default:
      return { y: Math.sin(t * 1.5) * 0.01 * amp, yaw: 0, scaleY: 1 };
  }
}
