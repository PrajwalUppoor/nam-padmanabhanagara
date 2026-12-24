import React, { useRef, useEffect, useState, useCallback } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useCarStore } from "@/state/carStore";
import { useAdminStore } from "@/state/adminStore";
import { GROUND_Y } from "@/game/vehicles";

type PoliceUnit = {
  id: string;
  position: THREE.Vector3;
  rotation: number;
  speed: number;
  spawnTimer: number;
};

function PoliceUnitMesh({
  unit,
  playerRef,
  onCatch,
}: {
  unit: PoliceUnit;
  playerRef: React.RefObject<THREE.Group | null>;
  onCatch: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const local = useRef({ ...unit, position: unit.position.clone() });
  const flash = useRef(true);

  useEffect(() => {
    const id = setInterval(() => { flash.current = !flash.current; }, 160);
    return () => clearInterval(id);
  }, []);

  useFrame((_s, delta) => {
    if (!groupRef.current || !playerRef.current) return;
    const dt = Math.min(delta, 0.05);
    local.current.spawnTimer += dt;
    if (local.current.spawnTimer < 1) return;

    const playerPos = playerRef.current.position;
    const dir = new THREE.Vector3().subVectors(playerPos, local.current.position);
    dir.y = 0;
    const dist = dir.length();
    if (dist > 5) {
      dir.normalize();
      // Weave slightly so pursuit isn't a perfect laser
      const weave = Math.sin(local.current.spawnTimer * 2.2) * 0.35;
      const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(weave);
      const step =
        local.current.speed *
        dt *
        (0.85 + useAdminStore.getState().policeAggressiveLevel * 0.05);
      local.current.position.add(dir.multiplyScalar(step)).add(side);
      local.current.rotation = Math.atan2(dir.x, dir.z);
    }
    local.current.position.y = GROUND_Y;
    groupRef.current.position.copy(local.current.position);
    groupRef.current.rotation.y = local.current.rotation;

    if (dist < 4) {
      onCatch();
      const a = Math.random() * Math.PI * 2;
      local.current.position.set(
        playerPos.x + Math.cos(a) * 100,
        GROUND_Y,
        playerPos.z + Math.sin(a) * 100
      );
      local.current.spawnTimer = 0;
    }
  });

  return (
    <group ref={groupRef}>
      <mesh position={[0, 0.65, 0]}>
        <boxGeometry args={[1.85, 1.3, 4.2]} />
        <meshStandardMaterial color="#1e3a5f" roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.4, 0]}>
        <boxGeometry args={[1.0, 0.15, 0.3]} />
        <meshStandardMaterial
          color={flash.current ? "#ef4444" : "#3b82f6"}
          emissive={flash.current ? "#ef4444" : "#3b82f6"}
          emissiveIntensity={2}
        />
      </mesh>
    </group>
  );
}

export default function PoliceChase({ playerRef }: { playerRef: React.RefObject<THREE.Group | null> }) {
  const wantedStars = useCarStore((s) => s.wantedStars);
  const setWantedStars = useCarStore((s) => s.setWantedStars);
  const setHealth = useCarStore((s) => s.setHealth);
  const health = useCarStore((s) => s.health);
  const policeAggressiveLevel = useAdminStore((s) => s.policeAggressiveLevel);
  const [units, setUnits] = useState<PoliceUnit[]>([]);
  const maxUnits = Math.min(wantedStars, 3);

  useEffect(() => {
    if (wantedStars === 0) {
      setUnits([]);
      return;
    }
    setUnits((prev) => {
      const need = maxUnits - prev.length;
      if (need <= 0) return prev.slice(0, maxUnits);
      const playerPos = playerRef.current?.position ?? new THREE.Vector3();
      const next = [...prev];
      for (let i = 0; i < need; i++) {
        const a = Math.random() * Math.PI * 2;
        next.push({
          id: `pc_${Date.now()}_${i}`,
          position: new THREE.Vector3(
            playerPos.x + Math.cos(a) * (70 + Math.random() * 40),
            GROUND_Y,
            playerPos.z + Math.sin(a) * (70 + Math.random() * 40)
          ),
          rotation: a + Math.PI,
          speed: 28 + wantedStars * 6 + policeAggressiveLevel * 4,
          spawnTimer: 0,
        });
      }
      return next.slice(0, maxUnits);
    });
  }, [wantedStars, maxUnits, policeAggressiveLevel, playerRef]);

  const handleCatch = useCallback(() => {
    const fee = useAdminStore.getState().hospitalFee || 5000;
    const stars = useCarStore.getState().wantedStars;
    const cash = useCarStore.getState().cash;
    const bribe = Math.round(fee * (0.25 + stars * 0.12) * (policeAggressiveLevel / 2));
    useCarStore.getState().setCash(Math.max(0, cash - bribe));
    setHealth(Math.max(0, useCarStore.getState().health - (8 + policeAggressiveLevel * 3)));
    // Low heat: busted / bribed clear. High heat: lose one star.
    if (stars <= 2) setWantedStars(0);
    else setWantedStars(stars - 1);
  }, [policeAggressiveLevel, setHealth, setWantedStars]);

  if (wantedStars === 0) return null;
  return (
    <>
      {units.map((u) => (
        <PoliceUnitMesh key={u.id} unit={u} playerRef={playerRef} onCatch={handleCatch} />
      ))}
    </>
  );
}
