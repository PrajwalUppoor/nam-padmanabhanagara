import React, { useMemo } from "react";
import * as THREE from "three";
import { useGrassTextures } from "./grassTextures";
import { GROUND_Y } from "@/game/vehicles";

type ParkGrassProps = {
  radius?: number;
  /** rectangular playground grass */
  size?: [number, number];
  flowerCount?: number;
};

function FlowerScatter({
  count = 48,
  radius = 18,
  atlas,
}: {
  count?: number;
  radius?: number;
  atlas: THREE.Texture;
}) {
  const geom = useMemo(() => new THREE.PlaneGeometry(0.45, 0.55), []);
  const mat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      map: atlas,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.85,
      depthWrite: false,
    });
  }, [atlas]);

  const positions = useMemo(() => {
    const out: [number, number, number][] = [];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * radius;
      out.push([Math.cos(a) * r, 0.35, Math.sin(a) * r]);
    }
    return out;
  }, [count, radius]);

  return (
    <group>
      {positions.map((p, i) => (
        <mesh key={i} position={p} geometry={geom} material={mat} rotation={[0, (i * 0.7) % Math.PI, 0]} />
      ))}
    </group>
  );
}

/** Textured park grass — Unity Grass Flowers Pack when present, else procedural turf. */
export function ParkGrassGround({ radius = 22, size, flowerCount = 36 }: ParkGrassProps) {
  const grass = useGrassTextures();
  if (!grass) {
    return (
      <mesh position={[0, GROUND_Y + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        {size ? <planeGeometry args={size} /> : <circleGeometry args={[radius, 28]} />}
        <meshStandardMaterial color="#4d7c0f" roughness={1} />
      </mesh>
    );
  }

  return (
    <group>
      <mesh position={[0, GROUND_Y + 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        {size ? <planeGeometry args={size} /> : <circleGeometry args={[radius, 32]} />}
        <meshStandardMaterial
          map={grass.map}
          normalMap={grass.normalMap || undefined}
          color={grass.source === "procedural" ? "#d9f99d" : "#ffffff"}
          roughness={0.92}
          metalness={0}
        />
      </mesh>
      {grass.flowerAtlas ? (
        <group position={[0, GROUND_Y, 0]}>
          <FlowerScatter
            atlas={grass.flowerAtlas}
            count={flowerCount}
            radius={size ? Math.min(size[0], size[1]) * 0.4 : radius * 0.75}
          />
        </group>
      ) : null}
    </group>
  );
}
