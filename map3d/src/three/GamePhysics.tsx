import { project } from "@/game/geo";
import { useMemo, useRef, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Physics,
  RigidBody,
  CuboidCollider,
  RapierRigidBody,
} from "@react-three/rapier";
import * as THREE from "three";
import { useCarStore } from "@/state/carStore";
import { useAdminStore } from "@/state/adminStore";
import { GROUND_Y } from "@/game/vehicles";
import { buildBuildingHash, queryBuildingBoxes, type BuildingBox } from "@/game/buildingCollision";
import { getAllObstacles, queryObstacles } from "@/game/obstacleRegistry";

const OBSTACLE_POOL = 40;

function Ground() {
  return (
    <RigidBody type="fixed" position={[0, GROUND_Y - 0.05, 0]} colliders={false}>
      <CuboidCollider args={[4000, 0.05, 4000]} friction={1.2} restitution={0.05} />
    </RigidBody>
  );
}

/** Pool unused — accurate colliders only */
function BuildingColliderPool({ buildings }: { buildings: any[] }) {
  const hash = useMemo(() => buildBuildingHash(buildings), [buildings]);
  return <AccurateBuildingColliders hash={hash} />;
}

function AccurateBuildingColliders({ hash }: { hash: Map<string, BuildingBox[]> }) {
  const playerCoords = useCarStore((s) => s.playerCoords);
  // Quantize so we don't remount Rapier bodies every GPS tick
  const qLat = Math.round(playerCoords.lat * 4000) / 4000;
  const qLng = Math.round(playerCoords.lng * 4000) / 4000;
  const boxes = useMemo(() => {
    const p = project(qLat, qLng);
    const px = p.x;
    const pz = -p.y;
    return queryBuildingBoxes(hash, px, pz, 1)
      .map((b) => ({ b, d: (b.cx - px) ** 2 + (b.cz - pz) ** 2 }))
      .sort((a, c) => a.d - c.d)
      .slice(0, 28)
      .map((s) => s.b);
  }, [hash, qLat, qLng]);

  return (
    <>
      {boxes.map((box, i) => {
        const hx = Math.max(0.35, (box.maxX - box.minX) * 0.5);
        const hz = Math.max(0.35, (box.maxZ - box.minZ) * 0.5);
        const hy = Math.max(1.2, (box.maxY - box.minY) * 0.5);
        return (
          <RigidBody
            key={`acc_${i}_${box.cx.toFixed(1)}_${box.cz.toFixed(1)}`}
            type="fixed"
            colliders={false}
            position={[box.cx, box.minY + hy, box.cz]}
          >
            <CuboidCollider args={[hx, hy, hz]} friction={0.95} restitution={0.02} />
          </RigidBody>
        );
      })}
    </>
  );
}

/** Kinematic bodies tracking traffic / NPC / parked registry entries */
function ObstacleColliderPool() {
  const bodies = useRef<(RapierRigidBody | null)[]>([]);
  const activeIds = useRef<string[]>([]);

  useFrame(() => {
    const { lat, lng } = useCarStore.getState().playerCoords;
    const p = project(lat, lng);
    const px = p.x;
    const pz = -p.y;

    const near = queryObstacles(px, pz, 70)
      .filter(o=>!(o.kind==='vehicle' && useCarStore.getState().currentVehicleId && o.id.includes(useCarStore.getState().currentVehicleId!)))
      .sort((a, b) => {
        const da = (a.x - px) ** 2 + (a.z - pz) ** 2;
        const db = (b.x - px) ** 2 + (b.z - pz) ** 2;
        return da - db;
      })
      .slice(0, OBSTACLE_POOL);

    activeIds.current = near.map((o) => o.id);

    for (let i = 0; i < OBSTACLE_POOL; i++) {
      const rb = bodies.current[i];
      if (!rb) continue;
      const o = near[i];
      if (!o) {
        rb.setEnabled(false);
        continue;
      }
      rb.setEnabled(true);
      const hy = (o.halfExtents?.[1] ?? o.height * 0.5) || 0.8;
      // Pedestrians must not occupy the old shared car-sized collision box.
      rb.collider(0)?.setHalfExtents({x:o.halfExtents?.[0]??o.radius,y:hy,z:o.halfExtents?.[2]??o.radius});
      rb.setNextKinematicTranslation({
        x: o.x,
        y: o.y + hy,
        z: o.z,
      });
      {
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.yaw||0);
        rb.setNextKinematicRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
      }
    }
  });

  return (
    <>
      {Array.from({ length: OBSTACLE_POOL }, (_, i) => (
        <RigidBody
          key={`ocol_${i}`}
          type="kinematicPosition"
          colliders={false}
          position={[0, -50, 0]}
          ref={(el) => {
            bodies.current[i] = el;
          }}
        >
          {/* Generic car-sized box — good for autos & hatchbacks; bikes slightly oversized OK */}
          <CuboidCollider args={[0.9, 0.75, 2.0]} friction={0.7} restitution={0.15} />
        </RigidBody>
      ))}
    </>
  );
}

/**
 * Rapier world: gravity, ground, nearby building walls, kinematic traffic/NPC blockers.
 * Player RigidBody lives in Car.tsx.
 */
export function GamePhysics({
  buildings,
  children,
}: {
  buildings: any[];
  children: React.ReactNode;
}) {
  const gravity = useAdminStore((s) => s.physics.gravity);

  useEffect(() => {
    if (typeof window !== "undefined") {
      (window as any).__GTA_PHYSICS__ = () => ({
        obstacles: [...getAllObstacles()].length,
        gravity,
      });
    }
  }, [gravity]);

  return (
    <Physics gravity={[0, -Math.abs(gravity), 0]} timeStep={1 / 60} interpolate>
      <Ground />
      <BuildingColliderPool buildings={buildings || []} />
      <ObstacleColliderPool />
      {children}
    </Physics>
  );
}
