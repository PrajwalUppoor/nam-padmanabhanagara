/**
 * VC Web–style save manager: 8 slots, upload/download, wipe, set-100% story boost.
 */
import { useCarStore } from "@/state/carStore";
import { useMissionStore, type Mission } from "@/state/missionStore";
import { storyProgress, useGameMode } from "@/state/gameMode";
import { STARTER_MISSIONS } from "@/game/missions";
import { WORLD_SCALE_VERSION } from "@/game/geo";
import { savedPosition } from "@/game/saveMigration";

export const SAVE_VERSION = 1;
export const SAVE_SLOT_COUNT = 8;
export const SAVE_LS_KEY = "gta_pnagar_save_v1"; // legacy single save → slot 1
export const SAVE_SLOTS_KEY = "gta_pnagar_slots_v1";
export const ACTIVE_SLOT_KEY = "gta_pnagar_active_slot";

/** Same road spawn the game starts from */
export const DEFAULT_SPAWN = { lat: 12.92148, lng: 77.56005 };

export type GameSave = {
  version: number;
  /** Absent on saves made in the old 46%-size world */
  worldScaleVersion?: number;
  savedAt: string;
  label?: string;
  player: {
    lat: number;
    lng: number;
    health: number;
    cash: number;
    wantedStars: number;
    selectedCharacter: string;
    characterId?: string;
    godMode: boolean;
    superSpeed: boolean;
  };
  mission: {
    activeMission: Mission | null;
    missionTimeRemaining: number | null;
    isMissionComplete: boolean;
  };
};

export type SlotMap = Record<number, GameSave | null>;

export function captureSave(label?: string): GameSave {
  const car = useCarStore.getState();
  const mission = storyProgress();
  return {
    version: SAVE_VERSION,
    worldScaleVersion: WORLD_SCALE_VERSION,
    savedAt: new Date().toISOString(),
    label,
    player: {
      lat: car.playerCoords.lat,
      lng: car.playerCoords.lng,
      health: car.health,
      cash: car.cash,
      wantedStars: car.wantedStars,
      selectedCharacter: car.selectedCharacter,
      characterId: car.characterId,
      godMode: car.godMode,
      superSpeed: car.superSpeed,
    },
    mission: {
      activeMission: mission.activeMission
        ? JSON.parse(JSON.stringify(mission.activeMission))
        : null,
      missionTimeRemaining: mission.missionTimeRemaining,
      isMissionComplete: mission.isMissionComplete,
    },
  };
}

export function applySave(save: GameSave): { ok: true } | { ok: false; error: string } {
  if (!save || typeof save !== "object") return { ok: false, error: "Invalid save file" };
  if (save.version !== SAVE_VERSION) {
    return { ok: false, error: `Unsupported save version (got ${save.version}, need ${SAVE_VERSION})` };
  }
  if (!save.player) return { ok: false, error: "Missing player data" };

  const car = useCarStore.getState();
  car.exitVehicle();
  const position = savedPosition(save, DEFAULT_SPAWN);
  car.setPlayerCoords(position);
  car.teleportTo(position);
  car.setHealth(save.player.health);
  car.setCash(save.player.cash);
  car.setWantedStars(save.player.wantedStars);
  if (save.player.selectedCharacter) car.setSelectedCharacter(save.player.selectedCharacter);
  if (save.player.characterId) car.setCharacterId(save.player.characterId);
  car.setGodMode(!!save.player.godMode);
  car.setSuperSpeed(!!save.player.superSpeed);

  if (save.mission?.activeMission) {
    useMissionStore.setState({
      activeMission: save.mission.activeMission,
      missionTimeRemaining: save.mission.missionTimeRemaining,
      isMissionComplete: !!save.mission.isMissionComplete,
      rewardPaid: !!save.mission.isMissionComplete,
    });
  } else {
    useMissionStore.setState({
      activeMission: null,
      missionTimeRemaining: null,
      isMissionComplete: false,
      rewardPaid: false,
    });
  }

  useGameMode.getState().storyLoaded();
  return { ok: true };
}

function emptySlots(): SlotMap {
  const slots: SlotMap = {};
  for (let i = 1; i <= SAVE_SLOT_COUNT; i++) slots[i] = null;
  return slots;
}

export function loadSlots(): SlotMap {
  const slots = emptySlots();
  try {
    const raw = localStorage.getItem(SAVE_SLOTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SlotMap;
      for (let i = 1; i <= SAVE_SLOT_COUNT; i++) {
        slots[i] = parsed[i] ?? null;
      }
    }
    // Migrate legacy single save into slot 1 if empty
    if (!slots[1]) {
      const legacy = localStorage.getItem(SAVE_LS_KEY);
      if (legacy) {
        slots[1] = JSON.parse(legacy) as GameSave;
        persistSlots(slots);
      }
    }
  } catch {
    /* ignore */
  }
  return slots;
}

export function persistSlots(slots: SlotMap) {
  localStorage.setItem(SAVE_SLOTS_KEY, JSON.stringify(slots));
}

export function getActiveSlot(): number {
  try {
    const n = parseInt(localStorage.getItem(ACTIVE_SLOT_KEY) || "1", 10);
    if (n >= 1 && n <= SAVE_SLOT_COUNT) return n;
  } catch {
    /* ignore */
  }
  return 1;
}

export function setActiveSlot(slot: number) {
  localStorage.setItem(ACTIVE_SLOT_KEY, String(slot));
}

export function saveToSlot(slot: number, save?: GameSave): GameSave {
  const data = save ?? captureSave(`Slot ${slot}`);
  const slots = loadSlots();
  slots[slot] = data;
  persistSlots(slots);
  setActiveSlot(slot);
  // Keep legacy key in sync with active slot for older loaders
  localStorage.setItem(SAVE_LS_KEY, JSON.stringify(data));
  return data;
}

export function loadFromSlot(slot: number): GameSave | null {
  return loadSlots()[slot] ?? null;
}

export function deleteSlot(slot: number) {
  const slots = loadSlots();
  slots[slot] = null;
  persistSlots(slots);
}

export function wipeAllSlots() {
  persistSlots(emptySlots());
  localStorage.removeItem(SAVE_LS_KEY);
}

/** VC-style “SET 100%” — max cash, full health, clear wanted, last story mission unlocked feel */
export function makeHundredPercentSave(): GameSave {
  const last = STARTER_MISSIONS[STARTER_MISSIONS.length - 1];
  const car = useCarStore.getState();
  return {
    version: SAVE_VERSION,
    worldScaleVersion: WORLD_SCALE_VERSION,
    savedAt: new Date().toISOString(),
    label: "100%",
    player: {
      lat: car.playerCoords.lat,
      lng: car.playerCoords.lng,
      health: 100,
      cash: 9_999_999,
      wantedStars: 0,
      selectedCharacter: car.selectedCharacter,
      godMode: false,
      superSpeed: false,
    },
    mission: {
      activeMission: last
        ? {
            ...last,
            objectives: last.objectives.map((o) => ({ ...o, completed: true })),
            currentObjectiveIndex: last.objectives.length,
          }
        : null,
      missionTimeRemaining: null,
      isMissionComplete: true,
    },
  };
}

export function saveToLocalStorage(): GameSave {
  return saveToSlot(getActiveSlot());
}

export function loadFromLocalStorage(): GameSave | null {
  return loadFromSlot(getActiveSlot()) ?? (() => {
    try {
      const raw = localStorage.getItem(SAVE_LS_KEY);
      return raw ? (JSON.parse(raw) as GameSave) : null;
    } catch {
      return null;
    }
  })();
}

export function hasLocalSave(): boolean {
  const slots = loadSlots();
  return Object.values(slots).some(Boolean) || !!localStorage.getItem(SAVE_LS_KEY);
}

export function downloadSaveFile(save?: GameSave, slot?: number) {
  const data = save ?? captureSave();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = data.savedAt.replace(/[:.]/g, "-").slice(0, 19);
  a.href = url;
  a.download = `gta-pnagar-slot${slot ?? getActiveSlot()}-${stamp}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function parseUploadedSave(file: File): Promise<GameSave> {
  const text = await file.text();
  return JSON.parse(text) as GameSave;
}
