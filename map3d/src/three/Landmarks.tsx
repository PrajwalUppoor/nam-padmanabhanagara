import React, { useMemo } from "react";
import { WorldLabel as Html } from "@/components/WorldLabel";
import * as THREE from "three";
import { project } from "@/game/geo";
import { PADMANABHANAGAR_LANDMARKS } from "@/game/vehicles";
import { useCarStore } from "@/state/carStore";

function toWorld(lat: number, lng: number) {
  const v = project(lat, lng);
  return new THREE.Vector3(v.x, 0, -v.y);
}

/** Floating landmark markers for authentic Padmanabhanagar orientation */
export default function Landmarks() {
  const playerCoords = useCarStore((s) => s.playerCoords);

  const visible = useMemo(() => {
    return PADMANABHANAGAR_LANDMARKS.filter((lm) => {
      const dLat = Math.abs(lm.lat - playerCoords.lat);
      const dLng = Math.abs(lm.lng - playerCoords.lng);
      return dLat < 0.01 && dLng < 0.01;
    });
  }, [playerCoords]);

  return (
    <>
      {visible.map((lm) => {
        const pos = toWorld(lm.lat, lm.lng);
        return (
          <group key={lm.id} position={[pos.x, 0, pos.z]}>
            <mesh position={[0, 4, 0]}>
              <cylinderGeometry args={[0.15, 0.2, 8, 8]} />
              <meshStandardMaterial color="#f59e0b" emissive="#b45309" emissiveIntensity={0.3} />
            </mesh>
            <mesh position={[0, 8.5, 0]}>
              <sphereGeometry args={[0.4, 8, 8]} />
              <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.5} />
            </mesh>
            <Html center position={[0, 10, 0]} distanceFactor={40} style={{ pointerEvents: "none" }}>
              <div
                style={{
                  background: "rgba(15,23,42,0.9)",
                  color: "#fbbf24",
                  padding: "4px 10px",
                  borderRadius: 4,
                  fontFamily: "monospace",
                  fontSize: 11,
                  fontWeight: "bold",
                  border: "1px solid #f59e0b",
                  whiteSpace: "nowrap",
                  textAlign: "center",
                }}
              >
                <div style={{ color: "#fde68a", fontSize: 12 }}>{lm.nameKn}</div>
                <div style={{ color: "#e2e8f0" }}>{lm.name}</div>
              </div>
            </Html>
          </group>
        );
      })}
    </>
  );
}
