/**
 * Safety limits for world craft.
 * GEO_BOUNDS must stay in sync with map3d/src/game/geo.ts
 */
export const GEO_BOUNDS = {
  north: 12.9255,
  south: 12.9038,
  east: 77.567,
  /** Must match map3d/src/game/geo.ts — includes Hanumagiri / Promont */
  west: 77.534,
} as const;

/** Soft pad so agents can place slightly outside tile edge without hard fail */
export const GEO_PAD = 0.002;

export const LIMITS = {
  maxObjects: 500,
  maxPointsPerPath: 200,
  maxRooms: 20,
  maxFurniturePerRoom: 40,
  maxBackups: 20,
  maxIdLength: 64,
  maxLabelLength: 80,
  maxPromptLength: 120,
  maxTextLength: 48,
  maxWidthM: 40,
  maxHeightM: 40,
  maxDepthM: 8,
  maxSizeM: 50,
  maxScale: 20,
  maxDeckHeightM: 30,
  maxPillarSpacingM: 80,
  maxLightDistanceM: 120,
  maxLightIntensity: 8,
  maxInteractionRadiusM: 40,
  maxPhaseSeconds: 60,
  fogNearMin: 1,
  fogFarMax: 800,
  rainIntensityMax: 5,
  sunIntensityMax: 4,
  ambientIntensityMax: 3,
  npcSpeedMin: 0.1,
  npcSpeedMax: 3,
  walkBobMax: 3,
} as const;

export const WORLD_KINDS = [
  "prop",
  "sprite",
  "tree",
  "footpath",
  "road",
  "pavement",
  "drainage",
  "wall",
  "flyover",
  "traffic_signal",
  "street_lamp",
  "interior",
  "interaction",
  "light",
] as const;

export type WorldKind = (typeof WORLD_KINDS)[number];

export const PATH_KINDS = ["footpath", "road", "pavement", "drainage", "wall", "flyover"] as const;

export const CRAFT_REL = "map3d/public/world/craft.json";
export const BACKUP_DIR_REL = "map3d/public/world/.backups";
