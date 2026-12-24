/**
 * Padmanabhanagar traffic fleet — weighted by how common each vehicle is on local roads.
 * Rare SUVs / construction gear appear occasionally; autos & hatchbacks dominate.
 */
export type TrafficClass =
  | "auto"
  | "hatch"
  | "suv"
  | "bike"
  | "rare"
  | "construction";

export type FleetEntry = {
  id: string;
  type: string;
  model: string;
  label: string;
  /** Relative spawn weight (higher = more common) */
  weight: number;
  class: TrafficClass;
  /** Length along Z used by fitGroundedModel */
  targetLength: number;
  /** Cruise speed m/s */
  cruiseSpeed: number;
  accel: number;
  brake: number;
  turnRate: number;
  /** Collision radius for NPC↔player / NPC↔NPC */
  radius: number;
  /** Proxy box when GLB not loaded [w,h,l] */
  proxySize: [number, number, number];
  proxyColor: string;
};

/**
 * Realistic Bengaluru mix for Padmanabhanagar / Banashankari roads.
 * Autos + small Marutis/Tatas are abundant; Creta/Safari/loader are rare.
 */
export const TRAFFIC_FLEET: FleetEntry[] = [
  // —— Very common ——
  {
    id: "auto",
    type: "auto",
    model: "/auto.glb",
    label: "Auto Rickshaw",
    weight: 26,
    class: "auto",
    targetLength: 2.55,
    cruiseSpeed: 11,
    accel: 6,
    brake: 14,
    turnRate: 3.6,
    radius: 1.3,
    proxySize: [1.35, 1.55, 2.55],
    proxyColor: "#166534",
  },
  {
    id: "wagonr",
    type: "wagonr",
    model: "/wagonr.glb",
    label: "Maruti Wagon R",
    weight: 16,
    class: "hatch",
    targetLength: 3.75,
    cruiseSpeed: 14,
    accel: 7,
    brake: 16,
    turnRate: 2.6,
    radius: 1.7,
    proxySize: [1.6, 1.55, 3.75],
    proxyColor: "#94a3b8",
  },
  {
    id: "alto",
    type: "alto",
    model: "/alto.glb",
    label: "Alto K10",
    weight: 15,
    class: "hatch",
    targetLength: 3.55,
    cruiseSpeed: 13,
    accel: 6.5,
    brake: 15,
    turnRate: 2.8,
    radius: 1.6,
    proxySize: [1.55, 1.45, 3.55],
    proxyColor: "#e2e8f0",
  },
  {
    id: "maruti800",
    type: "maruti800",
    model: "/maruti800.glb",
    label: "Maruti 800",
    weight: 11,
    class: "hatch",
    targetLength: 3.35,
    cruiseSpeed: 12,
    accel: 5.5,
    brake: 14,
    turnRate: 2.9,
    radius: 1.5,
    proxySize: [1.5, 1.4, 3.35],
    proxyColor: "#cbd5e1",
  },
  {
    id: "tiago",
    type: "tiago",
    model: "/tiago.glb",
    label: "Tata Tiago",
    weight: 10,
    class: "hatch",
    targetLength: 3.8,
    cruiseSpeed: 14,
    accel: 7,
    brake: 16,
    turnRate: 2.7,
    radius: 1.7,
    proxySize: [1.6, 1.5, 3.8],
    proxyColor: "#64748b",
  },
  {
    id: "rx115",
    type: "rx115",
    model: "/rx115.glb",
    label: "RX115",
    weight: 10,
    class: "bike",
    targetLength: 2.0,
    cruiseSpeed: 16,
    accel: 10,
    brake: 18,
    turnRate: 4.0,
    radius: 0.7,
    proxySize: [0.55, 1.15, 2.0],
    proxyColor: "#1e293b",
  },
  {
    id: "tatapunch",
    type: "tatapunch",
    model: "/tatapunch.glb",
    label: "Tata Punch",
    weight: 8,
    class: "suv",
    targetLength: 3.85,
    cruiseSpeed: 14,
    accel: 6.5,
    brake: 15,
    turnRate: 2.5,
    radius: 1.75,
    proxySize: [1.7, 1.6, 3.85],
    proxyColor: "#475569",
  },
  // —— Uncommon ——
  {
    id: "bullet",
    type: "bullet",
    model: "/bullet.glb",
    label: "Royal Enfield",
    weight: 6,
    class: "bike",
    targetLength: 2.2,
    cruiseSpeed: 15,
    accel: 8,
    brake: 16,
    turnRate: 3.4,
    radius: 0.75,
    proxySize: [0.6, 1.2, 2.2],
    proxyColor: "#111827",
  },
  {
    id: "i20",
    type: "i20",
    model: "/i20.glb",
    label: "Hyundai i20 N Line",
    weight: 5,
    class: "hatch",
    targetLength: 4.0,
    cruiseSpeed: 16,
    accel: 9,
    brake: 18,
    turnRate: 2.8,
    radius: 1.8,
    proxySize: [1.7, 1.45, 4.0],
    proxyColor: "#dc2626",
  },
  {
    id: "brezza",
    type: "brezza",
    model: "/brezza.glb",
    label: "Vitara Brezza",
    weight: 5,
    class: "suv",
    targetLength: 4.0,
    cruiseSpeed: 15,
    accel: 7.5,
    brake: 16,
    turnRate: 2.5,
    radius: 1.85,
    proxySize: [1.75, 1.65, 4.0],
    proxyColor: "#2563eb",
  },
  {
    id: "creta",
    type: "creta",
    model: "/creta.glb",
    label: "Hyundai Creta",
    weight: 4,
    class: "suv",
    targetLength: 4.3,
    cruiseSpeed: 16,
    accel: 8,
    brake: 17,
    turnRate: 2.4,
    radius: 1.95,
    proxySize: [1.8, 1.65, 4.3],
    proxyColor: "#1d4ed8",
  },
  {
    id: "nano",
    type: "nano",
    model: "/nano.glb",
    label: "Tata Nano",
    weight: 3,
    class: "hatch",
    targetLength: 3.1,
    cruiseSpeed: 11,
    accel: 5,
    brake: 12,
    turnRate: 3.0,
    radius: 1.4,
    proxySize: [1.5, 1.5, 3.1],
    proxyColor: "#fbbf24",
  },
  // —— Rare ——
  {
    id: "safari",
    type: "safari",
    model: "/safari.glb",
    label: "Tata Safari",
    weight: 2,
    class: "rare",
    targetLength: 4.7,
    cruiseSpeed: 15,
    accel: 7,
    brake: 16,
    turnRate: 2.1,
    radius: 2.1,
    proxySize: [1.9, 1.8, 4.7],
    proxyColor: "#0f172a",
  },
  {
    id: "loader",
    type: "loader",
    model: "/loader.glb",
    label: "Wheel Loader",
    weight: 0.4,
    class: "construction",
    targetLength: 7.5,
    cruiseSpeed: 5,
    accel: 2.5,
    brake: 8,
    turnRate: 1.1,
    radius: 3.2,
    proxySize: [2.8, 3.2, 7.5],
    proxyColor: "#ca8a04",
  },
];

const TOTAL_WEIGHT = TRAFFIC_FLEET.reduce((s, e) => s + e.weight, 0);

export function pickWeightedFleetEntry(rng: () => number = Math.random): FleetEntry {
  let r = rng() * TOTAL_WEIGHT;
  for (const e of TRAFFIC_FLEET) {
    r -= e.weight;
    if (r <= 0) return e;
  }
  return TRAFFIC_FLEET[0];
}

/** Prefetch the common models that appear most in traffic */
export const COMMON_TRAFFIC_MODELS = TRAFFIC_FLEET
  .filter((e) => e.weight >= 8)
  .map((e) => e.model);
