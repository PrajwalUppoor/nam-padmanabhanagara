/**
 * Shared geographic projection for Padmanabhanagar world space.
 * Keep a single source of truth — do not copy these constants elsewhere.
 */
import * as THREE from "three";

export const GEO_SCALE = 111195; // metres per degree: 1 world unit = 1 real metre
/** Bumped whenever the world scale changes, so old saved positions are not reused. */
export const WORLD_SCALE_VERSION = 2;
export const GEO_BOUNDS = {
  north: 12.9255,
  south: 12.9038,
  east: 77.5670,
  /** Includes Hanumagiri / Tata Promont ridge west of Padmanabhanagar core */
  west: 77.5340,
} as const;

export const REF_LAT = (GEO_BOUNDS.south + GEO_BOUNDS.north) / 2;
export const REF_LNG = (GEO_BOUNDS.west + GEO_BOUNDS.east) / 2;

/** Project lat/lng → local XY (Y is map-north; use -Y as Three.js Z). */
export function project(latInput: number | string, lngInput: number | string): THREE.Vector2 {
  const lat = parseFloat(String(latInput));
  const lng = parseFloat(String(lngInput));
  if (isNaN(lat) || isNaN(lng)) return new THREE.Vector2(0, 0);
  const x = (lng - REF_LNG) * GEO_SCALE * Math.cos((REF_LAT * Math.PI) / 180);
  const y = (lat - REF_LAT) * GEO_SCALE;
  return new THREE.Vector2(x, y);
}

/** Inverse of project (pass map-Y, not Three Z). */
export function unproject(x: number, mapY: number): { lat: number; lng: number } {
  const lat = mapY / GEO_SCALE + REF_LAT;
  const lng = x / (GEO_SCALE * Math.cos((REF_LAT * Math.PI) / 180)) + REF_LNG;
  return { lat, lng };
}

/** Haversine distance in meters between two WGS84 points. */
export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
