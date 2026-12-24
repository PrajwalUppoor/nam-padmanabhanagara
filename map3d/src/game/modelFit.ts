import * as THREE from "three";
import { GROUND_Y } from "@/game/vehicles";

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();

/**
 * Fit a GLB so its longest horizontal axis ≈ targetLength meters,
 * and its lowest point sits on GROUND_Y.
 */
export function fitGroundedModel(
  root: THREE.Object3D,
  targetLength: number,
  groundY: number = GROUND_Y
): number {
  root.scale.set(1, 1, 1);
  root.position.set(0, 0, 0);
  root.updateMatrixWorld(true);

  _box.setFromObject(root);
  if (_box.isEmpty()) return 1;

  _box.getSize(_size);
  const horizontal = Math.max(_size.x, _size.z, 0.001);
  const s = targetLength / horizontal;
  root.scale.setScalar(s);

  root.updateMatrixWorld(true);
  _box.setFromObject(root);
  // After scale, min.y is in world space relative to root at origin
  root.position.y = groundY - _box.min.y;

  return s;
}

/** Fit a humanoid so height ≈ targetHeight meters, feet on ground. */
export function fitGroundedHuman(
  root: THREE.Object3D,
  targetHeight: number = 1.75,
  groundY: number = GROUND_Y
): number {
  root.scale.set(1, 1, 1);
  root.position.set(0, 0, 0);
  root.updateMatrixWorld(true);

  _box.setFromObject(root);
  if (_box.isEmpty()) return 1;

  _box.getSize(_size);
  const s = targetHeight / Math.max(_size.y, 0.001);
  root.scale.setScalar(s);

  root.updateMatrixWorld(true);
  _box.setFromObject(root);
  root.position.y = groundY - _box.min.y;
  return s;
}

export function projectRoadside(
  lat: number,
  lng: number,
  rotation: number,
  roadsideOffset: number,
  scale: number,
  refLat: number,
  refLng: number
): THREE.Vector3 {
  const x = (lng - refLng) * scale * Math.cos((refLat * Math.PI) / 180);
  const y = (lat - refLat) * scale;
  // Lateral offset in XZ: perpendicular to facing (rotation around Y)
  const rightX = Math.cos(rotation);
  const rightZ = -Math.sin(rotation);
  return new THREE.Vector3(
    x + rightX * roadsideOffset,
    GROUND_Y,
    -y + rightZ * roadsideOffset
  );
}
