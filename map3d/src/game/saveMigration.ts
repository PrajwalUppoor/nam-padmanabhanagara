import { WORLD_SCALE_VERSION } from "./geo.ts";

type LatLng = { lat: number; lng: number };

/** Where a loaded save puts the player. Saves from the old squashed world start at a road spawn. */
export function savedPosition(save: { worldScaleVersion?: number; player: LatLng }, spawn: LatLng): LatLng {
  const { lat, lng } = save.player;
  if (save.worldScaleVersion !== WORLD_SCALE_VERSION || !Number.isFinite(lat) || !Number.isFinite(lng)) return spawn;
  return { lat, lng };
}
