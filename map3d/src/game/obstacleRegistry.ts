/**
 * Shared obstacle registry — traffic, NPCs, and parked cars publish here
 * so the player rigid-body solver can collide against them.
 */
export type ObstacleKind = "vehicle" | "traffic" | "npc" | "prop";

export type PhysicsObstacle = {
  id: string;
  kind: ObstacleKind;
  x: number;
  y: number;
  z: number;
  /** Horizontal radius (XZ) */
  radius: number;
  /** Full height */
  height: number;
  /** Yaw radians — used for oriented vehicle boxes */
  yaw?: number;
  /** Half extents for box vehicles [hx, hy, hz]; if set, used instead of radius */
  halfExtents?: [number, number, number];
};

const obstacles = new Map<string, PhysicsObstacle>();

export function upsertObstacle(o: PhysicsObstacle) {
  obstacles.set(o.id, o);
}

export function removeObstacle(id: string) {
  obstacles.delete(id);
}

export function clearObstaclesByPrefix(prefix: string) {
  for (const id of obstacles.keys()) {
    if (id.startsWith(prefix)) obstacles.delete(id);
  }
}

export function queryObstacles(x: number, z: number, range: number): PhysicsObstacle[] {
  const r2 = range * range;
  const out: PhysicsObstacle[] = [];
  for (const o of obstacles.values()) {
    const dx = o.x - x;
    const dz = o.z - z;
    if (dx * dx + dz * dz <= r2) out.push(o);
  }
  return out;
}

export function getAllObstacles(): IterableIterator<PhysicsObstacle> {
  return obstacles.values();
}

export function obstacleCount() {
  return obstacles.size;
}
