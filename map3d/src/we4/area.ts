/** The first finished part of the neighbourhood: the friends' streets. */
export const WE4_ROAD_IDS: string[] = [
  "road_41196287", "road_41196284", "road_41196243", "road_794238872", "road_41196249", "road_41196257",
];
export const AREA = { south: 12.9143, north: 12.9226, west: 77.5546, east: 77.5630 } as const;

export function isInWe4Area(lat: number, lng: number): boolean {
  return lat >= AREA.south && lat <= AREA.north && lng >= AREA.west && lng <= AREA.east;
}

export type LatLng = { lat: number; lng: number };
export function parseGeometry(raw: unknown): LatLng[] {
  let g: any = raw;
  if (typeof g === "string") { try { g = JSON.parse(g); } catch { return []; } }
  if (!Array.isArray(g)) return [];
  return g.map((p: any) => ({ lat: Number(p.lat), lng: Number(p.lng ?? p.lon) }))
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
}
/** Real open grounds where the map data wrongly has buildings. Checked by eye, December 2026. */
export const OPEN_PLOTS = [
  { lat: 12.91868, lng: 77.5592, radiusM: 26 }, // Carmel ground (officially Puttalingaiah Play Ground)
  { lat: 12.91495, lng: 77.5570, radiusM: 18 }, // RK Layout Park
  { lat: 12.9154, lng: 77.5615, radiusM: 32 }, // Kadirenahalli Park open zone
  { lat: 12.92217, lng: 77.55997, radiusM: 6 }, // DG petrol bunk: the map has its canopy as a building; drawn by PetrolBunk
];
/** Parks that get their own scattered trees. */
export const PARKS = [{ lat: 12.91808, lng: 77.5577, radiusM: 38, trees: 30 }, { lat: 12.91495, lng: 77.557, radiusM: 17, trees: 12 }];
export function onOpenPlot(raw: unknown): boolean {
  const g = parseGeometry(raw); if (!g.length) return false;
  const lat = g.reduce((s, p) => s + p.lat, 0) / g.length, lng = g.reduce((s, p) => s + p.lng, 0) / g.length;
  return OPEN_PLOTS.some((o) => Math.hypot((lat - o.lat) * 111000, (lng - o.lng) * 108000) <= o.radiusM);
}
/** Buildings whose first corner lies in the area are drawn by the street kit. */
export function inKitBounds(raw: unknown): boolean {
  const g = parseGeometry(raw);
  return g.length >= 3 && isInWe4Area(g[0].lat, g[0].lng);
}
