/**
 * Canonical map of GTA Padmanabhanagar systems for agent navigation.
 * Keep paths relative to repo root (gtapadmanabhnagar/).
 */

export type GameModule = {
  id: string;
  title: string;
  summary: string;
  paths: string[];
  alterVia: string[];
  risk: "low" | "medium" | "high";
  tags: string[];
};

export const REPO_ROOT_MARKER = "map3d/package.json";

export const GAME_MODULES: GameModule[] = [
  {
    id: "player-car",
    title: "Player / vehicle physics",
    summary: "RigidBody player, walk/drive, camera, punch, mission proximity checks.",
    paths: ["map3d/src/three/Car.tsx", "map3d/src/game/vehicles.ts", "map3d/src/game/input.ts"],
    alterVia: ["VEHICLE_SPECS", "GROUND_Y", "admin physics", "character perks"],
    risk: "high",
    tags: ["gameplay", "physics", "input"],
  },
  {
    id: "vehicles-interact",
    title: "Parked vehicles + F enter",
    summary: "Spawn vehicles, registry, enter/exit, mission enter_vehicle objectives.",
    paths: ["map3d/src/three/Vehicles.tsx", "map3d/src/game/vehicles.ts", "map3d/src/game/modelFit.ts"],
    alterVia: ["SPAWN_VEHICLES", "ENTER_RANGE", "roadsideOffset"],
    risk: "medium",
    tags: ["vehicles", "missions"],
  },
  {
    id: "traffic",
    title: "NPC traffic fleet",
    summary: "Weighted GLB traffic in bubble around player; admin trafficDensity.",
    paths: [
      "map3d/src/three/TrafficSystem.tsx",
      "map3d/src/game/trafficFleet.ts",
      "map3d/scripts/sync_vehicle_assets.js",
    ],
    alterVia: ["BUBBLE", "trafficDensity", "fleet weights"],
    risk: "medium",
    tags: ["ai", "perf", "vehicles"],
  },
  {
    id: "npcs",
    title: "Pedestrian life",
    summary: "Crowds, chai stalls, laughing clubs; pedestrianDensity scales counts.",
    paths: ["map3d/src/three/NPCSystem.tsx", "map3d/src/game/npcLife.ts"],
    alterVia: ["pedestrianDensity", "anchors", "schedules"],
    risk: "medium",
    tags: ["ai", "perf", "world"],
  },
  {
    id: "police",
    title: "Wanted + police chase",
    summary: "Stars, decay, homing pursuit units, bribe on catch.",
    paths: [
      "map3d/src/three/PoliceChase.tsx",
      "map3d/src/three/WantedDecay.tsx",
      "map3d/src/state/carStore.ts",
    ],
    alterVia: ["policeAggressiveLevel", "wantedDecayRate", "catch bribe"],
    risk: "medium",
    tags: ["ai", "gameplay"],
  },
  {
    id: "missions",
    title: "Mission system",
    summary: "Objectives (reach / enter_vehicle / wanted), payout once, HUD.",
    paths: [
      "map3d/src/game/missions.ts",
      "map3d/src/state/missionStore.ts",
      "map3d/src/components/MissionUI.tsx",
      "map3d/src/three/Waypoint.tsx",
    ],
    alterVia: ["STARTER_MISSIONS", "ObjectiveKind", "missionRewardMultiplier"],
    risk: "high",
    tags: ["missions", "economy"],
  },
  {
    id: "world-roads",
    title: "Roads / terrain / tiles",
    summary: "Ribbon roads, asphalt UVs, LOD tiles, buildings, landuse.",
    paths: ["map3d/src/three/Space.tsx", "map3d/src/game/pnagarTextures.ts", "map3d/src/game/geo.ts"],
    alterVia: ["ROAD_Y", "createRibbonGeometry", "LOD distance", "TileGroup"],
    risk: "high",
    tags: ["world", "rendering", "perf"],
  },
  {
    id: "physics",
    title: "Rapier world colliders",
    summary: "Gravity, ground, building cuboids, obstacle registry.",
    paths: [
      "map3d/src/three/GamePhysics.tsx",
      "map3d/src/game/obstacleRegistry.ts",
      "map3d/src/game/buildingCollision.ts",
    ],
    alterVia: ["OBSTACLE_POOL", "building hash radius"],
    risk: "high",
    tags: ["physics", "perf"],
  },
  {
    id: "day-night",
    title: "Environment cycle",
    summary: "Continuous clock, rain, fog, street lights from admin store.",
    paths: ["map3d/src/three/DayNightCycle.tsx", "map3d/src/state/adminStore.ts"],
    alterVia: ["dayNightSpeed", "fogDensity", "rainEnabled", "streetLightsOn"],
    risk: "low",
    tags: ["rendering", "admin"],
  },
  {
    id: "characters",
    title: "Character select + perks",
    summary: "Shared human.glb with tint; sprint/HP/wanted/cash perks.",
    paths: [
      "map3d/src/game/characters.ts",
      "map3d/src/components/CharacterSelect.tsx",
      "map3d/src/state/carStore.ts",
    ],
    alterVia: ["CHARACTER_PERKS", "characterId"],
    risk: "low",
    tags: ["gameplay", "economy"],
  },
  {
    id: "ui-shell",
    title: "HUD / menus / save",
    summary: "Start menu, HUD, save slots, admin panel, touch/gamepad.",
    paths: [
      "map3d/src/ui/App.tsx",
      "map3d/src/components/StartMenu.tsx",
      "map3d/src/game/saveGame.ts",
      "map3d/src/components/AdminGameEngine.tsx",
      "map3d/src/components/TouchControls.tsx",
    ],
    alterVia: ["save slots", "HUD layout", "admin tabs"],
    risk: "medium",
    tags: ["ui", "save"],
  },
  {
    id: "audio",
    title: "Radio / SFX",
    summary: "In-vehicle radio stations; placeholder WAV tones until real assets.",
    paths: ["map3d/src/components/AudioSystem.tsx", "map3d/public/audio/", "map3d/scripts/generate_placeholder_audio.js"],
    alterVia: ["RADIO_STATIONS", "public/audio/*"],
    risk: "low",
    tags: ["audio", "assets"],
  },
  {
    id: "world-craft",
    title: "Agent world craft DSL",
    summary:
      "Declarative props, sprites, trees, roads/paths, walls, drainage, flyovers, signals, interiors, lights, interactions, fog/rain/anim — controlled via craft.json + MCP tools.",
    paths: [
      "map3d/src/world/",
      "map3d/public/world/craft.json",
      "agent-engine/src/tools/worldTools.ts",
    ],
    alterVia: ["world_* MCP tools", "window.__GTA_WORLD__", "craft.json"],
    risk: "medium",
    tags: ["world", "rendering", "tools", "agents"],
  },
  {
    id: "gdevelop-hybrid",
    title: "GDevelop hybrid interiors & cutscenes",
    summary:
      "Embed GDevelop (or lightweight islands) for shops, interiors, cutscenes, multiplayer slices via postMessage bridge — city stays in map3d.",
    paths: [
      "map3d/src/gdevelop/",
      "map3d/public/gdevelop/",
      "GDevelop/Extensions/PNagarBridge/",
      "agent-engine/src/tools/gdTools.ts",
      "agent-engine/GDEVELOP_HYBRID.md",
    ],
    alterVia: ["gd_* MCP tools", "window.__GTA_GD__", "scenes.json", "craft interaction payload"],
    risk: "medium",
    tags: ["world", "gdevelop", "interiors", "tools", "agents"],
  },
  {
    id: "pnagar-landmarks",
    title: "Padmanabhanagar iconic landmarks + visual quality",
    summary:
      "Tata Promont skyline, Banagiri Park, hospitals, petrol, flyover, playgrounds, traditional houses, cinematic lighting presets.",
    paths: [
      "map3d/src/game/pnagarLandmarks.ts",
      "map3d/src/world/IconicLandmarksLayer.tsx",
      "map3d/src/three/VisualQuality.tsx",
      "map3d/src/three/DayNightCycle.tsx",
      "map3d/public/world/landmarks.json",
      "map3d/public/world/visual.json",
      "agent-engine/src/tools/landmarkTools.ts",
    ],
    alterVia: ["landmark_*", "visual_*", "landmark_seed_dressing", "IconicLandmarksLayer kits"],
    risk: "medium",
    tags: ["world", "landmarks", "graphics", "tools", "agents"],
  },
];

export function getModule(id: string): GameModule | undefined {
  return GAME_MODULES.find((m) => m.id === id);
}

export function modulesByTag(tag: string): GameModule[] {
  return GAME_MODULES.filter((m) => m.tags.includes(tag));
}
