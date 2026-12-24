/** The first finished part of the neighbourhood: the friends' streets. */
export const WE4_ROAD_IDS: string[] = [
  "road_41196287", "road_41196284", "road_41196243", "road_794238872", "road_41196249", "road_41196257",
];
export const AREA = { south: 12.9160, north: 12.9201, west: 77.5546, east: 77.5630 } as const;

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
/** Real open grounds where the map data wrongly has buildings. */
export const OPEN_PLOTS = [
  { lat: 12.9165, lng: 77.5575, radiusM: 40 }, // Puttalingaiah Ground
  { lat: 12.9188, lng: 77.5568, radiusM: 35 }, // Banagiri Park open area
  { lat: 12.9154, lng: 77.5615, radiusM: 32 }, // Kadirenahalli Park open zone
  { lat: 12.9175, lng: 77.5555, radiusM: 20 }, // Devegowda forecourt
];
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
