import * as THREE from "three";
import { project } from "@/game/geo";
import { GROUND_Y } from "@/game/vehicles";
import type { LatLng } from "./types";

export function latLngToWorld(lat: number, lng: number, y = GROUND_Y): THREE.Vector3 {
  const p = project(lat, lng);
  return new THREE.Vector3(p.x, y, -p.y);
}

export function polylineToXZ(points: LatLng[]): THREE.Vector2[] {
  return points.map((pt) => {
    const p = project(pt.lat, pt.lng);
    return new THREE.Vector2(p.x, p.y);
  });
}

/** Flat ribbon along polyline on XZ (Y up). */
export function buildRibbonGeometry(
  points: LatLng[],
  halfWidth: number,
  height: number
): THREE.BufferGeometry {
  const projected = polylineToXZ(points);
  const geom = new THREE.BufferGeometry();
  if (projected.length < 2) return geom;

  const vertices: number[] = [];
  const indices: number[] = [];
  const uvs: number[] = [];
  let dist = 0;

  for (let i = 0; i < projected.length; i++) {
    const curr = projected[i];
    let dir: THREE.Vector2;
    if (i === 0) dir = projected[1].clone().sub(curr).normalize();
    else if (i === projected.length - 1) dir = curr.clone().sub(projected[i - 1]).normalize();
    else {
      dir = projected[i + 1]
        .clone()
        .sub(projected[i - 1])
        .normalize();
    }
    const n = new THREE.Vector2(-dir.y, dir.x);
    const left = curr.clone().add(n.clone().multiplyScalar(halfWidth));
    const right = curr.clone().add(n.clone().multiplyScalar(-halfWidth));
    vertices.push(left.x, height, -left.y, right.x, height, -right.y);
    uvs.push(0, dist / 6, 1, dist / 6);
    if (i < projected.length - 1) {
      const v = i * 2;
      indices.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
      dist += curr.distanceTo(projected[i + 1]);
    }
  }

  geom.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
