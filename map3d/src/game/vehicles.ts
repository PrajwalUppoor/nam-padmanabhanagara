/**
 * Shared world constants + vehicle registry for Padmanabhanagar.
 */

export const GROUND_Y = 0.42; // clear of asphalt ribbon + landuse overlays

export type VehicleDef = {
  id: string;
  type: string;
  model: string;
  lat: number;
  lng: number;
  rotation: number;
  /** Target length in meters along Z (auto-fit from GLB bbox) */
  targetLength: number;
  /** Extra lift after grounding wheels */
  yOffset: number;
  label: string;
  /** Park offset from road center (meters, lateral) — keeps vehicles off lane center */
  roadsideOffset?: number;
};

/**
 * Spawn cluster — staggered on roadside near clear spawn (not mid-lane).
 * Lat/lng picked just off the main carriageway so models sit on curb/shoulder.
 */
export const SPAWN_VEHICLES: VehicleDef[] = [
  {
    id: "starter_auto",
    type: "auto",
    model: "/auto.glb",
    lat: 12.92148,
    lng: 77.56005,
    rotation: Math.PI * 0.5,
    targetLength: 2.6,
    yOffset: 0.05,
    label: "Auto Rickshaw",
    roadsideOffset: 3.2,
  },
  {
    id: "starter_wagonr",
    type: "wagonr",
    model: "/wagonr.glb",
    lat: 12.92185,
    lng: 77.56015,
    rotation: Math.PI * 0.5,
    targetLength: 3.8,
    yOffset: 0,
    label: "Maruti Wagon R",
    roadsideOffset: -3.5,
  },
  {
    id: "starter_creta",
    type: "creta",
    model: "/creta.glb",
    lat: 12.92110,
    lng: 77.56020,
    rotation: -Math.PI * 0.15,
    targetLength: 4.3,
    yOffset: 0,
    label: "Hyundai Creta",
    roadsideOffset: 3.8,
  },
];

export const LANDMARK_VEHICLES: VehicleDef[] = [
  {
    id: "slv_auto",
    type: "auto",
    model: "/auto.glb",
    lat: 12.91785,
    lng: 77.5573,
    rotation: 0.1,
    targetLength: 2.6,
    yOffset: 0,
    label: "Auto Rickshaw",
    roadsideOffset: 0,
  },
  {
    id: "auto_stand",
    type: "auto",
    model: "/auto.glb",
    lat: 12.92005,
    lng: 77.55995,
    rotation: 0.2,
    targetLength: 2.6,
    yOffset: 0,
    label: "Auto Rickshaw",
    roadsideOffset: 3.0,
  },
  {
    id: "bus_1",
    type: "bus",
    model: "/bus.glb",
    lat: 12.9150,
    lng: 77.5560,
    rotation: 0.1,
    targetLength: 10.5,
    yOffset: 0,
    label: "BMTC Bus",
    roadsideOffset: 6.2,
  },
  {
    id: "police_1",
    type: "police",
    model: "/creta.glb",
    lat: 12.92195,
    lng: 77.56005,
    rotation: -0.4,
    targetLength: 4.3,
    yOffset: 0,
    label: "Police Cruiser",
    roadsideOffset: -3.2,
  },
];

export const ALL_VEHICLES: VehicleDef[] = [...SPAWN_VEHICLES, ...LANDMARK_VEHICLES];

export const AVAILABLE_GLBS = [
  "/auto.glb",
  "/wagonr.glb",
  "/alto.glb",
  "/maruti800.glb",
  "/tiago.glb",
  "/tatapunch.glb",
  "/nano.glb",
  "/i20.glb",
  "/brezza.glb",
  "/creta.glb",
  "/safari.glb",
  "/bullet.glb",
  "/rx115.glb",
  "/loader.glb",
  "/bus.glb",
  "/bmw.glb",
  "/bicycle.glb",
];

export const VEHICLE_SPECS: Record<string, { maxSpeed: number; accel: number; turnSpeed: number; cameraOffset: [number, number, number] }> = {
  bmw: { maxSpeed: 80, accel: 18, turnSpeed: 2.8, cameraOffset: [0, 4.5, 10] },
  auto: { maxSpeed: 42, accel: 10, turnSpeed: 3.8, cameraOffset: [0, 3.8, 7] },
  bus: { maxSpeed: 32, accel: 6, turnSpeed: 1.6, cameraOffset: [0, 6, 14] },
  bullet: { maxSpeed: 70, accel: 14, turnSpeed: 3.2, cameraOffset: [0, 3.5, 7] },
  rx115: { maxSpeed: 65, accel: 16, turnSpeed: 3.6, cameraOffset: [0, 3.5, 7] },
  bicycle: { maxSpeed: 25, accel: 5, turnSpeed: 4.0, cameraOffset: [0, 3, 5] },
  wagonr: { maxSpeed: 55, accel: 12, turnSpeed: 2.6, cameraOffset: [0, 4, 9] },
  creta: { maxSpeed: 75, accel: 14, turnSpeed: 2.7, cameraOffset: [0, 4.2, 10] },
  tatapunch: { maxSpeed: 60, accel: 11, turnSpeed: 2.5, cameraOffset: [0, 4, 9] },
  alto: { maxSpeed: 50, accel: 10, turnSpeed: 2.8, cameraOffset: [0, 3.8, 8] },
  maruti800: { maxSpeed: 48, accel: 9, turnSpeed: 2.9, cameraOffset: [0, 3.8, 8] },
  tiago: { maxSpeed: 58, accel: 11, turnSpeed: 2.7, cameraOffset: [0, 4, 9] },
  nano: { maxSpeed: 45, accel: 8, turnSpeed: 3.0, cameraOffset: [0, 3.6, 7.5] },
  i20: { maxSpeed: 72, accel: 15, turnSpeed: 2.8, cameraOffset: [0, 4, 9.5] },
  brezza: { maxSpeed: 68, accel: 13, turnSpeed: 2.5, cameraOffset: [0, 4.2, 10] },
  safari: { maxSpeed: 70, accel: 12, turnSpeed: 2.2, cameraOffset: [0, 4.5, 11] },
  loader: { maxSpeed: 22, accel: 4, turnSpeed: 1.2, cameraOffset: [0, 6, 14] },
  police: { maxSpeed: 85, accel: 18, turnSpeed: 2.8, cameraOffset: [0, 4.2, 10] },
  ambulance: { maxSpeed: 70, accel: 12, turnSpeed: 2.3, cameraOffset: [0, 4.5, 11] },
  taxi: { maxSpeed: 60, accel: 12, turnSpeed: 2.6, cameraOffset: [0, 4, 9] },
};

export const PADMANABHANAGAR_LANDMARKS = [
  { id: "tata_promount", name: "Tata The Promont", nameKn: "ಟಾಟಾ ಪ್ರೋಮಾಂಟ್", lat: 12.9206, lng: 77.5369 },
  { id: "banagiri_park", name: "Banagiri Park", nameKn: "ಬನಗಿರಿ ಪಾರ್ಕ್", lat: 12.9229, lng: 77.5586 },
  { id: "puttalingaiah_ground", name: "Puttalingaiah Ground", nameKn: "ಪುಟ್ಟಲಿಂಗಯ್ಯ ಮೈದಾನ", lat: 12.91868, lng: 77.5592 },
  { id: "bus_stand", name: "Padmanabhanagar Bus Stand", nameKn: "ಪದ್ಮನಾಭನಗರ ಬಸ್ ನಿಲ್ದಾಣ", lat: 12.91874, lng: 77.55966 },
  { id: "isro", name: "ISRO Layout Junction", nameKn: "ಇಸ್ರೋ ಲೇಔಟ್", lat: 12.9180, lng: 77.5580 },
  { id: "uttarahalli", name: "Uttarahalli Main Road", nameKn: "ಉತ್ತರಹಳ್ಳಿ ಮುಖ್ಯ ರಸ್ತೆ", lat: 12.9120, lng: 77.5530 },
  { id: "big_bazaar", name: "Big Bazaar Area", nameKn: "ಬಿಗ್ ಬಜಾರ್", lat: 12.9200, lng: 77.5600 },
  { id: "banashankari", name: "Banashankari Temple Road", nameKn: "ಬನಶಂಕರಿ", lat: 12.9250, lng: 77.5610 },
  { id: "devegowda", name: "Devegowda Petrol Bunk", nameKn: "ದೇವೇಗೌಡ ಪೆಟ್ರೋಲ್", lat: 12.92218, lng: 77.55995 },
  { id: "yogananda_hospital", name: "Yogananda Hospital", nameKn: "ಯೋಗಾನಂದ ಆಸ್ಪತ್ರೆ", lat: 12.91797, lng: 77.55953 },
  { id: "devegowda_hospital", name: "Devegowda Hospital", nameKn: "ದೇವೇಗೌಡ ಆಸ್ಪತ್ರೆ", lat: 12.9207, lng: 77.55983 },
];

/**
 * Normalizes vehicle front facing orientation so all traffic and drivable models
 * face in the standard forward direction (-Z in Three.js).
 * Models whose geometry was modeled facing +Z are rotated by Math.PI.
 */
export const VEHICLE_YAW_CORRECTIONS: Record<string, number> = {
  "/maruti800.glb": Math.PI,
  "/tiago.glb": Math.PI,
  "/brezza.glb": Math.PI,
  "/safari.glb": Math.PI,
};

export function getVehicleModelYawOffset(modelPath: string): number {
  if (!modelPath) return 0;
  const clean = modelPath.startsWith("/") ? modelPath : "/" + modelPath;
  return VEHICLE_YAW_CORRECTIONS[clean] || 0;
}
