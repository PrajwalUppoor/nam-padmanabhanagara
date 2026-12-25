import { GROUND_Y } from "@/game/vehicles";
import { hasAuthoredBuilding } from "@/game/authoredBuildings";
import textures from "./textures.json";
import { buildStreets, dressRoads, type City } from "./streetBuilder";
import { meshThings, type Dressing } from "./dressing";
import { placeForBuilding } from "./places";
import { FILLING } from "./bunk";
import type { WallIndex } from "./walls";

/** Height of the verge: just under the asphalt, so roads always draw on top. */
export const VERGE_Y = GROUND_Y - 0.065;
/** Ground past the finished area: a finger lower, so the paved part always draws on top. */
export const EARTH_Y = VERGE_Y - 0.03;
export type DressedCity = City & Dressing;
/** Hand-made models, except where the building is now a place you can walk into. */
/** Hand models whose saved position is wrong; the street kit builds these plots from the map instead. */
const MISPLACED = new Set(["building_348101889"]); // Carmel School, was standing on the playground
export const isAuthoredHere = (id: string) => hasAuthoredBuilding(id) && !placeForBuilding(id) && !MISPLACED.has(id);
let cached: { buildings: any[]; city: DressedCity } | null = null;

export function getCity(buildings: any[], roads: any[]): DressedCity {
  if (cached?.buildings === buildings) return cached.city;
  const city = buildStreets(buildings, roads, textures, { base: VERGE_Y, isAuthored: isAuthoredHere });
  const dressed = Object.assign(city, meshThings(city, [...dressRoads(roads, city), ...FILLING.map((f) => ({ ...f, size: 1, clearance: 0 }))], VERGE_Y));
  cached = { buildings, city: dressed };
  return dressed;
}
export const kitWalls = (): WallIndex | null => cached?.city.walls ?? null;
export const kitRooms = () => cached?.city.rooms ?? [];
/** The room you are standing in, if any. */
export const kitRoomAt = (x: number, z: number) => kitRooms().find((q) => { const u = (x - q.a.x) * q.r.x + (z - q.a.z) * q.r.z, d = -((x - q.a.x) * q.n.x + (z - q.a.z) * q.n.z); return d > 0.1 && d < q.t + q.d && u > q.x0 && u < q.x0 + q.w; }) ?? null;
