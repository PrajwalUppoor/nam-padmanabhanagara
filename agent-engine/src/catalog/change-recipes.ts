/**
 * Declarative change recipes — tell any agent HOW to alter the game safely.
 */

export type ChangeRecipe = {
  id: string;
  title: string;
  intent: string;
  modules: string[];
  steps: string[];
  verify: string[];
  dont: string[];
};

export const CHANGE_RECIPES: ChangeRecipe[] = [
  {
    id: "add-mission",
    title: "Add a story/side mission",
    intent: "Create a new mission with typed objectives and reward",
    modules: ["missions"],
    steps: [
      "Edit map3d/src/game/missions.ts — append to STARTER_MISSIONS",
      "Use ObjectiveKind: reach | enter_vehicle | wanted_min | wanted_clear",
      "For enter_vehicle: omit targetLat/Lng so proximity cannot auto-complete",
      "For reach: set landmark coords from PADMANABHANAGAR_LANDMARKS in vehicles.ts",
      "Wire start via App.tsx mission picker / M key if needed",
    ],
    verify: [
      "npx tsc -p map3d/tsconfig.app.json --noEmit",
      "Start mission in-game; confirm objectives only advance on correct kind",
      "Confirm MissionUI shows reward once (no cash spam)",
    ],
    dont: [
      "Do not put spawn coords on wanted objectives",
      "Do not credit cash inside useEffect deps that include cash",
    ],
  },
  {
    id: "tune-vehicle",
    title: "Tune vehicle handling",
    intent: "Change top speed / accel / turn of a vehicle type",
    modules: ["player-car", "vehicles-interact"],
    steps: [
      "Edit VEHICLE_SPECS in map3d/src/game/vehicles.ts",
      "Optional: adminStore physics.carTopSpeed / carAcceleration scale factors",
      "Character auto_driver perk multiplies auto type — keep that in mind",
    ],
    verify: ["Drive the vehicle; confirm feel", "Typecheck"],
    dont: ["Do not hardcode speeds only in Car.tsx — keep specs table canonical"],
  },
  {
    id: "add-spawn-vehicle",
    title: "Add a parked starter vehicle",
    intent: "Place a new enterable vehicle near spawn or landmark",
    modules: ["vehicles-interact"],
    steps: [
      "Add VehicleDef to SPAWN_VEHICLES or LANDMARK_VEHICLES in vehicles.ts",
      "Ensure GLB exists under map3d/public (npm run sync:vehicles)",
      "Set roadsideOffset so it sits off carriageway",
      "forceLoad for starter_* ids already handled in Vehicles.tsx",
    ],
    verify: ["Approach and press F within ~14m", "Model visible / grounded"],
    dont: ["Do not park at exact road centerline midpoints"],
  },
  {
    id: "improve-roads",
    title: "Improve road rendering",
    intent: "Asphalt, markings, sidewalks, junction cleanliness",
    modules: ["world-roads"],
    steps: [
      "Edit createRibbonGeometry / RoadMesh / makeRoadMaterials in Space.tsx",
      "Keep ROAD_Y near GROUND_Y; use distance UVs; arterial-only markings",
      "Prefer procedural asphalt over baked center-stripe atlas",
    ],
    verify: ["Screenshot intersections", "No white sky gaps under ribbons"],
    dont: ["Do not reintroduce terrain scale 1.15", "Do not bake lane paint into tiling asphalt"],
  },
  {
    id: "wire-admin-knob",
    title: "Wire a dead admin control",
    intent: "Make an adminStore field affect gameplay/rendering",
    modules: ["day-night", "traffic", "npcs", "police"],
    steps: [
      "Confirm field exists in adminStore.ts",
      "Subscribe in the consuming three/* or system component",
      "Avoid reading only inside AdminGameEngine UI",
    ],
    verify: ["Toggle in Admin Game Engine live", "Grep that non-admin files import the field"],
    dont: ["Do not add duplicate knobs"],
  },
  {
    id: "perf-lod",
    title: "Performance / LOD pass",
    intent: "Raise FPS by culling and lowering density",
    modules: ["world-roads", "traffic", "npcs", "physics"],
    steps: [
      "Tighten TileGroup high-LOD distance in Space.tsx",
      "Reduce TrafficSystem BUBBLE / count caps",
      "Scale NPC crowd_count via pedestrianDensity",
      "Avoid per-building accurate colliders far from player",
    ],
    verify: ["FPS counter / headless playwright", "Visual quality near player still OK"],
    dont: ["Do not load all 17k buildings as detailed meshes at once"],
  },
  {
    id: "character-perk",
    title: "Add/alter character perk",
    intent: "Change gameplay bonuses for a selectable character",
    modules: ["characters"],
    steps: [
      "Edit CHARACTER_PERKS in map3d/src/game/characters.ts",
      "Ensure Car.tsx / WantedDecay / missionStore read getCharacterPerks(characterId)",
      "Update CharacterSelect stats labels to match",
    ],
    verify: ["Select character; confirm speed/decay/cash", "Save/load keeps characterId"],
    dont: ["Do not store only model path — all share human.glb"],
  },
  {
    id: "craft-world",
    title: "Craft 3D environment via DSL (safe)",
    intent:
      "Add roads, trees, walls, flyovers, interiors, lighting, fog/rain, interactions without breaking craft.json or Space.tsx",
    modules: ["world-craft"],
    steps: [
      "Call world_guidelines then world_schemas",
      "Optional: world_dry_run with a proposed document for batch changes",
      "Mutate via world_add_* / world_upsert_object / world_set_env / world_set_anim (auto-validates + backups)",
      "Respect GEO_BOUNDS; never remove locked demos without force:true",
      "Call world_validate after edits",
      "Game polls craft.json ~2.5s — or use window.__GTA_WORLD__ for live preview",
    ],
    verify: [
      "npm run validate:world (or world_validate)",
      "world_get_state shows new ids",
      "Objects visible near spawn; no console [world-craft] drop spam",
      "run_typecheck if any .ts/.tsx changed",
    ],
    dont: [
      "Do not edit Space.tsx for one-off props — use craft DSL",
      "Do not bypass validation by hand-writing invalid craft.json",
      "Do not clear_kind wholesale on locked demos",
      "Do not place objects outside Padmanabhanagar bounds",
      "Do not set fogNear >= fogFar or extreme rain/sun intensities",
    ],
  },
  {
    id: "gdevelop-interior",
    title: "Add GDevelop interior / shop / cutscene",
    intent: "Author an interior or cutscene via GDevelop hybrid islands without rewriting the open world",
    modules: ["gdevelop-hybrid", "world-craft"],
    steps: [
      "Call gd_guidelines then gd_list_scenes",
      "Add HTML island under map3d/public/gdevelop/islands/<id>/ (or GDJS export under exports/)",
      "gd_upsert_scene with entryUrl / gdjsExportUrl",
      "gd_link_interaction near a landmark (writes craft.json payload.gdevelopScene)",
      "Optional: author in GDevelop IDE using Extensions/PNagarBridge then replace island",
    ],
    verify: [
      "Press F at interaction — GDevelopHost opens",
      "Buy/exit applies cash/health via pnagar:exit",
      "npm run validate:world still passes",
    ],
    dont: [
      "Do not import full OSM city into GDevelop",
      "Do not duplicate exterior props in GDevelop — use world_*",
    ],
  },
  {
    id: "add-weapon",
    title: "Add a melee/ranged weapon",
    intent: "Give the player a usable weapon beyond fists (cricket bat, pipe, etc.)",
    modules: ["player-car", "ui-shell"],
    steps: [
      "Introduce a weaponStore (Zustand) holding equipped weapon + inventory (mirror carStore patterns)",
      "Define weapon stats (damage, range, cooldown, reach) in a new map3d/src/game/weapons.ts",
      "Wire Left Click: if equipped weapon, swing/shoot instead of punch (Car.tsx)",
      "Add pickup via world_add_prop with an interaction payload, or spawn near landmarks",
      "Show current weapon in HUD bottom-right (App.tsx)",
    ],
    verify: [
      "Pick up weapon, equip, damage an NPC / raise wanted",
      "Weapon persists in save (saveGame.ts) if intended",
      "npx tsc -p map3d/tsconfig.app.json --noEmit",
    ],
    dont: [
      "Do not add firearms with projectiles before melee works",
      "Do not store ammo in carStore — use a dedicated weapon store",
    ],
  },
  {
    id: "add-shop",
    title: "Add an interactable shop / economy sink",
    intent: "Give the player somewhere to spend money (chai stall, clinic, mechanic)",
    modules: ["gdevelop-hybrid", "world-craft", "ui-shell"],
    steps: [
      "Prefer gd_link_interaction (GDevelop island) for rich shop UI — see gdevelop-interior recipe",
      "For lightweight options: world_add_interaction with payload {type:'shop', kind, prices}",
      "Deduct/credit via carStore cash atomically; never inside an effect depending on cash",
      "Refund/limit: validate cash >= price before purchase",
    ],
    verify: [
      "Interact with F, buy item, cash decreases exactly once",
      "Health/fuel/tool benefit actually applies",
      "npm run validate:world",
    ],
    dont: [
      "Do not implement shops purely in GDevelop with no cash sync",
      "Do not allow negative cash",
    ],
  },
  {
    id: "npc-variants",
    title: "Distinct NPC appearance variants",
    intent: "Make NPCs/traffic look different without new GLB assets",
    modules: ["npcs", "characters", "traffic"],
    steps: [
      "Build a small palette of procedural tints/materials per NPC role (citizen/police/vendor)",
      "Apply mesh.material color variant + slight scale variance at spawn (NPCSystem.tsx)",
      "Reuse CHARACTER_PERKS tint logic already in Car.tsx:128-132",
      "Cache material instances; do not clone heavy skinned materials per NPC per frame",
    ],
    verify: [
      "Two nearby NPCs look visibly different",
      "FPS impact negligible (no per-frame material churn)",
    ],
    dont: [
      "Do not load unique .glb per NPC until assets exist — tint/material first",
    ],
  },
  {
    id: "police-pursuit",
    title: "Deepen police pursuit AI",
    intent: "Replace pure homing with speed/unit scaling and catch/fine/bribe consequences",
    modules: ["police"],
    steps: [
      "Scale squad size + unit speed with wanted level in PoliceChase.tsx",
      "Add catch logic: fine deduction, star reset, brief arrested state",
      "Wire policeAggressiveLevel to unit accel/ramming",
      "Add escape conditions (distance for N seconds) that end the chase cleanly",
    ],
    verify: [
      "Wanted 1 → 1 unit; 3+ → more, faster units",
      "Caught → fine deducted once; escaped → stars decay",
      "npx tsc -p map3d/tsconfig.app.json --noEmit",
    ],
    dont: [
      "Do not spawn cops inside buildings or on the player",
      "Do not make police despawn instantly at 400 m — that breaks 'lose the cops'",
    ],
  },
  {
    id: "side-job",
    title: "Add a repeatable side job mission",
    intent: "Create an auto-driver / taxi / delivery earning loop",
    modules: ["missions"],
    steps: [
      "Add a mission template (repeatable: true) in missions.ts with pickup→dropoff objectives",
      "Use kind reach with landmark coords; enter_vehicle for 'start in the auto'",
      "Ensure payout goes through missionStore.claimReward / finishMission (never setCash in effect)",
      "Allow re-acceptance after completion (missionStore flag)",
    ],
    verify: [
      "Complete → cash credited once, mission can restart",
      "Payout respects missionRewardMultiplier + character cashRewardMult",
    ],
    dont: [
      "Do not reuse STARTER_MISSIONS ids",
      "Do not gate enter_vehicle by spawn proximity",
    ],
  },
  {
    id: "promount-skyline",
    title: "Tata Promont skyline + pleasant Padmanabhanagar dressing",
    intent:
      "Make Promont the Hollywood-sign skyline icon, dress parks/hospitals/petrol/trees, and set cinematic sunset lighting",
    modules: ["pnagar-landmarks", "world-craft"],
    steps: [
      "Call landmark_guidelines + visual_guidelines",
      "visual_set_preset cinematic",
      "landmark_list with iconicOnly true — confirm tata_promount",
      "landmark_seed_dressing for tree rings + hospital heal + petrol repair",
      "Admin timeOfDay sunset or let DayNightCycle hit golden hour west toward Hanumagiri",
      "Optional world_set_env warm fogColor #e8a87c fogFar 160",
    ],
    verify: [
      "Promont four towers visible on west ridge",
      "Banagiri Park / Puttalingaiah kits present",
      "validate:world passes after seed",
    ],
    dont: [
      "Do not claim pixel-perfect Uncharted/GTA6 parity — aim for readable cinematic neighbourhood",
      "Do not enable shadows on weak GPUs without FPS check",
    ],
  },
];

export function getRecipe(id: string): ChangeRecipe | undefined {
  return CHANGE_RECIPES.find((r) => r.id === id);
}

export function findRecipes(query: string): ChangeRecipe[] {
  const q = query.toLowerCase();
  return CHANGE_RECIPES.filter(
    (r) =>
      r.id.includes(q) ||
      r.title.toLowerCase().includes(q) ||
      r.intent.toLowerCase().includes(q) ||
      r.modules.some((m) => m.includes(q))
  );
}
