import { create } from "zustand";

type VehicleType = string | null;

type VehicleDef = {
  id: string;
  type: string;
  model: string;
  lat: number;
  lng: number;
  rotation: number;
  scale: number;
  yOffset: number;
  label: string;
};

type CarStore = {
  thirdMode: boolean;
  setThirdMode: (thirdMode: boolean) => void;
  health: number;
  setHealth: (h: number) => void;
  wantedStars: number;
  setWantedStars: (s: number) => void;
  cash: number;
  setCash: (c: number) => void;
  playerCoords: { lat: number; lng: number };
  setPlayerCoords: (coords: { lat: number; lng: number }) => void;
  // Vehicle state
  isInVehicle: boolean;
  currentVehicleId: string | null;
  vehicleType: VehicleType;
  vehicleSpeed: number;
  pendingVehicleSnap: { x: number; z: number; yaw: number } | null;
  enterVehicle: (id: string, type: VehicleType, snap?: { x: number; z: number; yaw: number }) => void;
  exitVehicle: () => void;
  clearVehicleSnap: () => void;
  setVehicleSpeed: (speed: number) => void;
  // Nearby vehicle prompt
  nearbyVehicleId: string | null;
  setNearbyVehicleId: (id: string | null) => void;
  // Cheats state
  godMode: boolean;
  setGodMode: (b: boolean) => void;
  superSpeed: boolean;
  setSuperSpeed: (b: boolean) => void;
  jetpack: boolean;
  setJetpack: (b: boolean) => void;
  teleportCoords: { lat: number; lng: number; yaw?: number } | null;
  teleportTo: (coords: { lat: number; lng: number; yaw?: number }) => void;
  clearTeleport: () => void;
  customVehicles: VehicleDef[];
  addCustomVehicle: (def: VehicleDef) => void;
  pitch: number;
  roll: number;
  setSuspension: (pitch: number, roll: number) => void;
  // Character Selection
  selectedCharacter: string;
  setSelectedCharacter: (modelPath: string) => void;
  characterId: string;
  setCharacterId: (id: string) => void;
  isCharacterSelectOpen: boolean;
  setIsCharacterSelectOpen: (open: boolean) => void;
  // Camera & input state
  pointerLocked: boolean;
  setPointerLocked: (locked: boolean) => void;
  cameraDistance: number;
  setCameraDistance: (dist: number) => void;
};

export const useCarStore = create<CarStore>((set) => ({
  thirdMode: true,
  setThirdMode: (thirdMode) => set(() => ({ thirdMode: thirdMode })),
  health: 100,
  setHealth: (h) => set((state) => {
    // If god mode is active and new health is lower, ignore the change
    if (state.godMode && h < state.health) {
      return {};
    }
    const maxHp = state.characterId === "police" ? 120 : 100;
    return { health: Math.max(0, Math.min(maxHp, h)) };
  }),
  wantedStars: 0,
  setWantedStars: (s) => set(() => ({ wantedStars: Math.max(0, Math.min(5, s)) })),
  cash: 1524800,
  setCash: (c) => set(() => ({ cash: Math.max(0, c) })),
  playerCoords: { lat: 12.92148, lng: 77.56005 },
  setPlayerCoords: (playerCoords) => set(() => ({ playerCoords })),
  // Vehicle
  isInVehicle: false,
  currentVehicleId: null,
  vehicleType: null,
  vehicleSpeed: 0,
  pendingVehicleSnap: null,
  enterVehicle: (id, type, snap) => set(() => ({
    isInVehicle: true,
    currentVehicleId: id,
    vehicleType: type,
    nearbyVehicleId: null,
    pendingVehicleSnap: snap || null,
  })),
  exitVehicle: () => set(() => ({
    isInVehicle: false,
    currentVehicleId: null,
    vehicleType: null,
    vehicleSpeed: 0,
    pitch: 0,
    roll: 0,
    pendingVehicleSnap: null,
  })),
  clearVehicleSnap: () => set(() => ({ pendingVehicleSnap: null })),
  setVehicleSpeed: (speed) => set(() => ({ vehicleSpeed: speed })),
  nearbyVehicleId: null,
  setNearbyVehicleId: (id) => set(() => ({ nearbyVehicleId: id })),
  // Cheats
  godMode: false,
  setGodMode: (b) => set(() => ({ godMode: b })),
  superSpeed: false,
  setSuperSpeed: (b) => set(() => ({ superSpeed: b })),
  jetpack: false,
  setJetpack: (b) => set((state) => {
    // Toggling jetpack off resets height/grounded in the component
    return { jetpack: b };
  }),
  teleportCoords: null,
  teleportTo: (coords) => set(() => ({ teleportCoords: coords })),
  clearTeleport: () => set(() => ({ teleportCoords: null })),
  customVehicles: [],
  addCustomVehicle: (def) => set((state) => ({
    customVehicles: [...state.customVehicles, def],
  })),
  pitch: 0,
  roll: 0,
  setSuspension: (pitch, roll) => set(() => ({ pitch, roll })),
  selectedCharacter: "/human.glb",
  setSelectedCharacter: (modelPath) => set(() => ({ selectedCharacter: modelPath })),
  characterId: "citizen",
  setCharacterId: (id) => set(() => ({ characterId: id })),
  isCharacterSelectOpen: false,
  setIsCharacterSelectOpen: (open) => set(() => ({ isCharacterSelectOpen: open })),
  pointerLocked: false,
  setPointerLocked: (locked) => set(() => ({ pointerLocked: locked })),
  cameraDistance: 1.0,
  setCameraDistance: (dist) => set(() => ({ cameraDistance: Math.max(0.5, Math.min(2.5, dist)) })),
}));
