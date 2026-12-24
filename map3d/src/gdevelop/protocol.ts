/**
 * Shared postMessage protocol between map3d (host) and GDevelop / island scenes.
 * Real GDJS exports and lightweight HTML islands both speak this contract.
 */

export const PNAGAR_BRIDGE_VERSION = 1 as const;
export const PNAGAR_MSG_PREFIX = "pnagar:" as const;

export type PNagarPlayerSnapshot = {
  cash: number;
  health: number;
  wantedStars: number;
  characterId?: string;
  missionId?: string | null;
};

export type PNagarExitResult = {
  cashDelta?: number;
  setCash?: number;
  setHealth?: number;
  setWantedStars?: number;
  flags?: Record<string, boolean | string | number>;
  toast?: string;
};

export type HostToIslandMessage =
  | {
      type: "pnagar:init";
      version: typeof PNAGAR_BRIDGE_VERSION;
      sessionId: string;
      sceneId: string;
      state: PNagarPlayerSnapshot;
    }
  | { type: "pnagar:ping"; sessionId: string };

export type IslandToHostMessage =
  | { type: "pnagar:ready"; sessionId: string; sceneId: string }
  | { type: "pnagar:exit"; sessionId: string; result: PNagarExitResult }
  | { type: "pnagar:toast"; sessionId: string; message: string }
  | { type: "pnagar:pong"; sessionId: string };

export type GDevelopSceneKind = "interior" | "cutscene" | "minigame" | "multiplayer";

export type GDevelopSceneEntry = {
  id: string;
  title: string;
  kind: GDevelopSceneKind;
  /** URL under map3d public, e.g. /gdevelop/islands/chai-stall/index.html */
  entryUrl: string;
  /** Optional path to a full GDJS export (preferred when present) */
  gdjsExportUrl?: string;
  description?: string;
  /** Suggested craft interaction action */
  defaultAction?: "enter_interior" | "open_shop" | "custom";
};

export function isIslandMessage(data: unknown): data is IslandToHostMessage {
  if (!data || typeof data !== "object") return false;
  const t = (data as { type?: string }).type;
  return typeof t === "string" && t.startsWith(PNAGAR_MSG_PREFIX);
}

export function isHostMessage(data: unknown): data is HostToIslandMessage {
  return isIslandMessage(data);
}
