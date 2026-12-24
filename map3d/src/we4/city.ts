import { GROUND_Y } from "@/game/vehicles";
import { hasAuthoredBuilding } from "@/game/authoredBuildings";
import textures from "./textures.json";
import { buildStreets, dressRoads, type City } from "./streetBuilder";
import { meshThings, type Dressing } from "./dressing";
import type { WallIndex } from "./walls";

/** Height of the verge: just under the asphalt, so roads always draw on top. */
export const VERGE_Y = GROUND_Y - 0.065;
export type DressedCity = City & Dressing;
let cached: { buildings: any[]; city: DressedCity } | null = null;

export function getCity(buildings: any[], roads: any[]): DressedCity {
  if (cached?.buildings === buildings) return cached.city;
  const city = buildStreets(buildings, roads, textures, { base: VERGE_Y, isAuthored: hasAuthoredBuilding });
  const dressed = Object.assign(city, meshThings(city, dressRoads(roads, city), VERGE_Y));
  cached = { buildings, city: dressed };
  return dressed;
}
export const kitWalls = (): WallIndex | null => cached?.city.walls ?? null;
