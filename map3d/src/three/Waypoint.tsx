import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useMissionStore } from "@/state/missionStore";
import { project } from "@/game/geo";

export function Waypoint() {
  const activeMission = useMissionStore((state) => state.activeMission);
  const currentObjectiveIndex = useMissionStore(
    (state) => state.activeMission?.currentObjectiveIndex || 0
  );

  const meshRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += 0.05;
      meshRef.current.position.y = 2 + Math.sin(state.clock.elapsedTime * 2) * 0.5;
    }
  });

  if (!activeMission) return null;

  const currentObjective = activeMission.objectives[currentObjectiveIndex];

  if (!currentObjective || !currentObjective.targetLat || !currentObjective.targetLng) {
    return null;
  }

  const pos = project(currentObjective.targetLat, currentObjective.targetLng);

  return (
    <group position={[pos.x, 0, -pos.y]}>
      <mesh position={[0, 10, 0]}>
        <cylinderGeometry args={[1, 1, 20, 16]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.15} />
      </mesh>
      <mesh ref={meshRef} position={[0, 2, 0]}>
        <octahedronGeometry args={[1.2]} />
        <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.8} />
      </mesh>
    </group>
  );
}

export default Waypoint;
