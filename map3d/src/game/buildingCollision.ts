/**
 * Building AABB spatial hash for rigid collision (static world).
 */
import { project as projectGeo } from "./geo";
import * as THREE from "three";

export type BuildingBox = {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  cx: number;
  cz: number;
};

const CELL = 40;
/** Houses that already stop you along their real walls, so their rough box is no longer used. */
const solid = new Set<string>();
/** Returns false if this house was marked before. */
export const markSolid = (id: string) => (solid.has(id) ? false : (solid.add(id), true));

function project(lat: number, lng: number) {
  const p = projectGeo(lat, lng);
  return { x: p.x, z: -p.y };
}

export function buildBuildingHash(buildings: any[]): Map<string, BuildingBox[]> {
  const grid = new Map<string, BuildingBox[]>();
  if (!buildings) return grid;

  for (const b of buildings) {
    let geom = b.geometry;
    if (typeof geom === "string") {
      try {
        geom = JSON.parse(geom);
      } catch {
        continue;
      }
    }
    if (!geom?.length) continue;

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const pt of geom) {
      const lat = parseFloat(pt.lat);
      const lng = parseFloat(pt.lng ?? pt.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const p = project(lat, lng);
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
    }
    if (!Number.isFinite(minX)) continue;

    // Slight expand so walls feel solid
    const pad = 0.25;
    const height = Math.min(Math.max(b.height || 8, 3), 40);
    const box: BuildingBox = {
      id: String(b.id),
      minX: minX - pad,
      maxX: maxX + pad,
      minZ: minZ - pad,
      maxZ: maxZ + pad,
      minY: 0,
      maxY: height,
      cx: (minX + maxX) * 0.5,
      cz: (minZ + maxZ) * 0.5,
    };

    const cx0 = Math.floor(box.minX / CELL);
    const cx1 = Math.floor(box.maxX / CELL);
    const cz0 = Math.floor(box.minZ / CELL);
    const cz1 = Math.floor(box.maxZ / CELL);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const key = `${cx}_${cz}`;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key)!.push(box);
      }
    }
  }
  return grid;
}

export function queryBuildingBoxes(
  grid: Map<string, BuildingBox[]>,
  x: number,
  z: number,
  rangeCells = 1
): BuildingBox[] {
  const gx = Math.floor(x / CELL);
  const gz = Math.floor(z / CELL);
  const seen = new Set<BuildingBox>();
  const out: BuildingBox[] = [];
  for (let dx = -rangeCells; dx <= rangeCells; dx++) {
    for (let dz = -rangeCells; dz <= rangeCells; dz++) {
      const cells = grid.get(`${gx + dx}_${gz + dz}`);
      if (!cells) continue;
      for (const b of cells) {
        if (seen.has(b) || solid.has(b.id)) continue;
        seen.add(b);
        out.push(b);
      }
    }
  }
  return out;
}

/** Resolve circle (player) vs AABB — returns separation vector in XZ */
export function separateCircleFromAabb(
  x: number,
  z: number,
  radius: number,
  box: BuildingBox
): THREE.Vector2 | null {
  const closestX = THREE.MathUtils.clamp(x, box.minX, box.maxX);
  const closestZ = THREE.MathUtils.clamp(z, box.minZ, box.maxZ);
  let dx = x - closestX;
  let dz = z - closestZ;
  const d2 = dx * dx + dz * dz;
  if (d2 >= radius * radius) return null;

  // Center inside AABB — push out via min penetration
  if (d2 < 1e-8) {
    const left = x - box.minX;
    const right = box.maxX - x;
    const bottom = z - box.minZ;
    const top = box.maxZ - z;
    const m = Math.min(left, right, bottom, top);
    if (m === left) return new THREE.Vector2(-(left + radius), 0);
    if (m === right) return new THREE.Vector2(right + radius, 0);
    if (m === bottom) return new THREE.Vector2(0, -(bottom + radius));
    return new THREE.Vector2(0, top + radius);
  }

  const d = Math.sqrt(d2);
  const pen = radius - d;
  dx /= d;
  dz /= d;
  return new THREE.Vector2(dx * pen, dz * pen);
}

/** Circle vs circle separation */
export function separateCircles(
  ax: number,
  az: number,
  ar: number,
  bx: number,
  bz: number,
  br: number
): THREE.Vector2 | null {
  const dx = ax - bx;
  const dz = az - bz;
  const d2 = dx * dx + dz * dz;
  const min = ar + br;
  if (d2 >= min * min) return null;
  if (d2 < 1e-8) return new THREE.Vector2(min, 0);
  const d = Math.sqrt(d2);
  const pen = min - d;
  return new THREE.Vector2((dx / d) * pen, (dz / d) * pen);
}
