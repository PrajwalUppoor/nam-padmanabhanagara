import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Splat } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { latLngToWorld } from "./geoWorld";
import { GROUND_Y } from "@/game/vehicles";

export type SplatTile = {
  id: string;
  lat: number;
  lng: number;
  y?: number;
  src: string;
  enabled?: boolean;
  scale?: number;
  rotationEuler?: [number, number, number];
  maxDistanceM?: number;
  minDistanceM?: number;
  alphaTest?: number;
  label?: string;
};

type SplatsDoc = {
  version: number;
  enabled?: boolean;
  defaults?: Partial<SplatTile>;
  tiles: SplatTile[];
};

const _player = new THREE.Vector3();
const _tile = new THREE.Vector3();

/**
 * Photoreal Street View Gaussian splat tiles (streetview-to-3dgs → .splat).
 * Backdrop / hero LOD only — does not replace playable collision world.
 */
export function GaussianSplatLayer() {
  const [doc, setDoc] = useState<SplatsDoc | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/world/splats.json", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (alive && j) setDoc(j as SplatsDoc);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!doc || doc.enabled === false || !doc.tiles?.length) return null;

  return (
    <group name="gaussian-splats">
      {doc.tiles
        .filter((t) => t.enabled !== false && t.src)
        .map((t) => (
          <SplatTileMesh key={t.id} tile={t} defaults={doc.defaults || {}} />
        ))}
    </group>
  );
}

function SplatTileMesh({
  tile,
  defaults,
}: {
  tile: SplatTile;
  defaults: Partial<SplatTile>;
}) {
  const maxD = tile.maxDistanceM ?? defaults.maxDistanceM ?? 140;
  const minD = tile.minDistanceM ?? defaults.minDistanceM ?? 8;
  const scale = tile.scale ?? defaults.scale ?? 1;
  const alphaTest = tile.alphaTest ?? defaults.alphaTest ?? 0.08;
  const rot = tile.rotationEuler ?? defaults.rotationEuler ?? ([Math.PI, 0, 0] as [number, number, number]);
  const pos = useMemo(
    () => latLngToWorld(tile.lat, tile.lng, tile.y ?? GROUND_Y),
    [tile.lat, tile.lng, tile.y]
  );
  const [visible, setVisible] = useState(false);
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ camera }) => {
    camera.getWorldPosition(_player);
    _tile.set(pos.x, pos.y, pos.z);
    const d = _player.distanceTo(_tile);
    const next = d <= maxD && d >= minD;
    setVisible((v) => (v === next ? v : next));
  });

  if (!visible) return null;

  return (
    <group ref={groupRef} position={[pos.x, pos.y, pos.z]} rotation={rot} scale={[scale, scale, scale]}>
      <Suspense fallback={null}>
        <Splat src={tile.src} alphaTest={alphaTest} toneMapped={false} />
      </Suspense>
    </group>
  );
}
