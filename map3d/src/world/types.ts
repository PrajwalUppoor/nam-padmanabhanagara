/**
 * World Craft DSL — declarative 3D environment controlled by agents
 * (Cursor / OpenCode / Antigravity / MCP / CLI).
 */

export type Vec3 = [number, number, number];
export type LatLng = { lat: number; lng: number };

export type WorldObjectKind =
  | "prop"
  | "sprite"
  | "tree"
  | "footpath"
  | "road"
  | "pavement"
  | "wall"
  | "drainage"
  | "flyover"
  | "traffic_signal"
  | "street_lamp"
  | "interior"
  | "interaction"
  | "light";

export type AnimClip =
  | "idle"
  | "walk"
  | "run"
  | "punch"
  | "wave"
  | "sit"
  | "talk"
  | "laugh"
  | "drive";

/** Generic placed mesh / prop */
export type PropSpec = {
  id: string;
  kind: "prop";
  lat: number;
  lng: number;
  y?: number;
  rotationY?: number;
  scale?: number | Vec3;
  shape?: "box" | "cylinder" | "sphere" | "cone" | "plane";
  size?: Vec3;
  color?: string;
  metalness?: number;
  roughness?: number;
  label?: string;
  /** Site-root GLB path, e.g. /models/street-stalls/stall_chai.glb */
  modelUrl?: string;
  /** Horizontal fit length (m) when modelUrl is set */
  modelTargetLength?: number;
};

/** Billboard / environment sprite (always faces camera or fixed) */
export type SpriteSpec = {
  id: string;
  kind: "sprite";
  lat: number;
  lng: number;
  y?: number;
  width?: number;
  height?: number;
  color?: string;
  text?: string;
  textureUrl?: string;
  billboard?: boolean;
};

export type TreeSpec = {
  id: string;
  kind: "tree";
  lat: number;
  lng: number;
  height?: number;
  canopyColor?: string;
  trunkColor?: string;
  species?: "neem" | "gulmohar" | "coconut" | "generic";
};

export type PathRibbonSpec = {
  id: string;
  kind: "footpath" | "road" | "pavement" | "drainage";
  /** Polyline in lat/lng */
  points: LatLng[];
  width?: number;
  y?: number;
  color?: string;
  /** drainage: open channel depth */
  depth?: number;
};

export type WallSpec = {
  id: string;
  kind: "wall";
  points: LatLng[];
  height?: number;
  thickness?: number;
  color?: string;
  compound?: boolean;
};

export type FlyoverSpec = {
  id: string;
  kind: "flyover";
  points: LatLng[];
  width?: number;
  deckHeight?: number;
  pillarSpacing?: number;
  color?: string;
};

export type SignalSpec = {
  id: string;
  kind: "traffic_signal" | "street_lamp";
  lat: number;
  lng: number;
  phaseSeconds?: number;
};

export type InteriorRoom = {
  id: string;
  name: string;
  /** Local offsets from building centroid (meters) */
  size: Vec3;
  offset: Vec3;
  color?: string;
  furniture?: Array<{
    id: string;
    shape: "box" | "cylinder";
    size: Vec3;
    offset: Vec3;
    color?: string;
  }>;
};

export type InteriorSpec = {
  id: string;
  kind: "interior";
  /** Host building approx location */
  lat: number;
  lng: number;
  floors?: number;
  rooms: InteriorRoom[];
  entranceFacing?: number;
  open?: boolean;
};

export type InteractionSpec = {
  id: string;
  kind: "interaction";
  lat: number;
  lng: number;
  radius?: number;
  prompt: string;
  action:
    | "enter_interior"
    | "open_shop"
    | "heal"
    | "repair"
    | "talk"
    | "custom";
  targetId?: string;
  payload?: Record<string, unknown>;
};

export type LightSpec = {
  id: string;
  kind: "light";
  lat: number;
  lng: number;
  y?: number;
  lightType?: "point" | "spot" | "ambient";
  color?: string;
  intensity?: number;
  distance?: number;
};

export type WorldObject = (
  | PropSpec
  | SpriteSpec
  | TreeSpec
  | PathRibbonSpec
  | WallSpec
  | FlyoverSpec
  | SignalSpec
  | InteriorSpec
  | InteractionSpec
  | LightSpec
) &
  CraftMeta;

export type CraftMeta = {
  /** Agents cannot remove/overwrite without force:true */
  locked?: boolean;
  note?: string;
};

export type EnvCraftState = {
  fogNear: number;
  fogFar: number;
  fogColor: string;
  rainEnabled: boolean;
  rainIntensity: number;
  sunIntensity: number;
  ambientIntensity: number;
  streetLightsForced: boolean | null;
  timeOfDayHours: number | null;
};

export type AnimCraftState = {
  /** Global playback rate for procedural NPC/player loops */
  npcSpeed: number;
  playerWalkBob: number;
  enableTalkGestures: boolean;
  enableLaughBounce: boolean;
  clipOverrides: Partial<Record<AnimClip, { amp: number; freq: number }>>;
};

export type WorldCraftDocument = {
  version: 1;
  updatedAt: string;
  env: EnvCraftState;
  anim: AnimCraftState;
  objects: WorldObject[];
};

export const DEFAULT_ENV: EnvCraftState = {
  fogNear: 45,
  fogFar: 220,
  fogColor: "#cbb896",
  rainEnabled: false,
  rainIntensity: 1,
  sunIntensity: 1.1,
  ambientIntensity: 0.45,
  streetLightsForced: null,
  timeOfDayHours: null,
};

export const DEFAULT_ANIM: AnimCraftState = {
  npcSpeed: 1,
  playerWalkBob: 1,
  enableTalkGestures: true,
  enableLaughBounce: true,
  clipOverrides: {},
};

export function emptyWorldDoc(): WorldCraftDocument {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    env: { ...DEFAULT_ENV },
    anim: { ...DEFAULT_ANIM },
    objects: [],
  };
}

export const WORLD_KINDS: WorldObjectKind[] = [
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
];
