import React, { useRef, useMemo, useState, Suspense, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { WorldLabel as Html } from "@/components/WorldLabel";
import * as THREE from "three";
import { useCarStore } from "@/state/carStore";
import { useMissionStore } from "@/state/missionStore";
import { heroLift } from "@/we4/flyover";
import { ALL_VEHICLES, AVAILABLE_GLBS, GROUND_Y, type VehicleDef, getVehicleModelYawOffset } from "@/game/vehicles";
import { GEO_SCALE, REF_LAT, REF_LNG } from "@/game/geo";
import { fitGroundedModel, projectRoadside } from "@/game/modelFit";
import { getFrameInput } from "@/game/input";
import { upsertObstacle, removeObstacle } from "@/game/obstacleRegistry";

const scale = GEO_SCALE;
const refLat = REF_LAT;
const refLng = REF_LNG;

/** Shared registry so one system picks nearest + handles F */
const registry = new Map<
  string,
  { def: VehicleDef; parked: THREE.Vector3; yaw: number; group: THREE.Group | null }
>();

const ENTER_RANGE = 14;

export function tryEnterNearestVehicle(playerPos: THREE.Vector3, playerYaw: number): boolean {
  let bestId: string | null = null;
  let bestDist = Infinity;
  let best: { def: VehicleDef; parked: THREE.Vector3; yaw: number; group: THREE.Group | null } | null = null;
  registry.forEach((entry, id) => {
    const d = playerPos.distanceTo(entry.parked);
    if (Math.abs(playerPos.y - entry.parked.y) > 2.5) return; // on the flyover, or under it
    if (d < bestDist) {
      bestDist = d;
      bestId = id;
      best = entry;
    }
  });
  if (!bestId || !best || bestDist > ENTER_RANGE) return false;
  useCarStore.getState().enterVehicle(bestId, best.def.type);
  playerPos.set(best.parked.x, GROUND_Y, best.parked.z);
  const mission = useMissionStore.getState().activeMission;
  const obj = mission?.objectives?.[mission.currentObjectiveIndex];
  if (obj && !obj.completed && (obj.kind === "enter_vehicle" || /auto|vehicle|rickshaw|hop into|enter/i.test(obj.text))) {
    if (!obj.vehicleType || obj.vehicleType === best.def.type) {
      useMissionStore.getState().completeObjective(obj.id);
    }
  }
  return true;
}

function ProxyMesh({ type }: { type: string }) {
  const color =
    type === "auto" ? "#1f2937" :
    type === "bus" ? "#c45c26" :
    type === "police" ? "#1e3a5f" :
    "#64748b";
  const size: [number, number, number] =
    type === "bus" ? [2.5, 2.4, 10] :
    type === "auto" ? [1.35, 1.55, 2.55] :
    [1.75, 1.35, 4.1];
  return (
    <mesh position={[0, size[1] / 2 + 0.02, 0]} castShadow={false}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.85} />
    </mesh>
  );
}

function GlbMesh({ path, targetLength }: { path: string; targetLength: number }) {
  const { scene } = useGLTF(path);
  const group = useMemo(() => {
    const g = new THREE.Group();
    const clone = scene.clone(true);
    const yawOffset = getVehicleModelYawOffset(path);
    if (yawOffset) {
      clone.rotation.y += yawOffset;
    }
    g.add(clone);
    fitGroundedModel(g, targetLength, 0);
    return g;
  }, [scene, targetLength, path]);
  return <primitive object={group} />;
}

function VehicleModel({
  def,
  playerGroupRef,
  forceLoad,
}: {
  def: VehicleDef;
  playerGroupRef: React.RefObject<THREE.Group | null>;
  forceLoad?: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const modelPath = AVAILABLE_GLBS.includes(def.model) ? def.model : "/wagonr.glb";
  const [loadGlb, setLoadGlb] = useState(!!forceLoad);

  const worldPos = useMemo(
    () =>
      projectRoadside(
        def.lat,
        def.lng,
        def.rotation,
        def.roadsideOffset ?? 3.2,
        scale,
        refLat,
        refLng
      ),
    [def]
  );
  const parkedPos = useRef(worldPos.clone());

  const isInVehicle = useCarStore((s) => s.isInVehicle);
  const currentVehicleId = useCarStore((s) => s.currentVehicleId);
  const nearbyVehicleId = useCarStore((s) => s.nearbyVehicleId);
  const pitch = useCarStore((s) => s.pitch);
  const roll = useCarStore((s) => s.roll);

  const isThisVehicle = currentVehicleId === def.id;
  const isNearby = nearbyVehicleId === def.id;

  useEffect(() => {
    parkedPos.current.copy(worldPos);
    registry.set(def.id, { def, parked: parkedPos.current, yaw: def.rotation, group: groupRef.current });
    return () => {
      registry.delete(def.id);
      removeObstacle(`parked_${def.id}`);
    };
  }, [def, worldPos]);

  useEffect(() => {
    if (groupRef.current && !isThisVehicle) {
      groupRef.current.position.copy(parkedPos.current);
      groupRef.current.rotation.y = registry.get(def.id)?.yaw ?? def.rotation;
    }
    const entry = registry.get(def.id);
    if (entry) entry.group = groupRef.current;
  }, [worldPos, def.rotation, isThisVehicle, def.id]);

  useFrame((_state, delta) => {
    if (!groupRef.current || !playerGroupRef.current) return;
    const playerPos = playerGroupRef.current.position;
    const dist = isThisVehicle ? 0 : playerPos.distanceTo(parkedPos.current);

    groupRef.current.visible = dist < 110 || isThisVehicle;
    if (!loadGlb && dist < 70) setLoadGlb(true);

    const entry = registry.get(def.id);
    if (entry) {
      entry.parked = parkedPos.current;
      entry.group = groupRef.current;
    }

    if (isThisVehicle) {
      groupRef.current.position.x = playerPos.x;
      groupRef.current.position.z = playerPos.z;
      groupRef.current.position.y = GROUND_Y + def.yOffset + heroLift.y;
      groupRef.current.rotation.y = playerGroupRef.current.rotation.y + Math.PI;
      playerPos.y = GROUND_Y + heroLift.y;
      removeObstacle(`parked_${def.id}`);
    } else {
      groupRef.current.position.y = THREE.MathUtils.damp(
        groupRef.current.position.y,
        parkedPos.current.y + def.yOffset,
        8,
        delta
      );
      const halfL = def.targetLength * 0.5;
      upsertObstacle({
        id: `parked_${def.id}`,
        kind: "vehicle",
        x: parkedPos.current.x,
        y: parkedPos.current.y,
        z: parkedPos.current.z,
        radius: Math.max(1.2, halfL * 0.45),
        height: 1.6,
        yaw: registry.get(def.id)?.yaw ?? def.rotation,
        halfExtents: [0.85, 0.75, halfL],
      });
    }
  });

  const currentPitch = isThisVehicle ? pitch : 0;
  const currentRoll = isThisVehicle ? roll : 0;

  return (
    <group ref={groupRef} position={[worldPos.x, GROUND_Y, worldPos.z]} rotation={[0, def.rotation, 0]}>
      <group rotation={[currentPitch, 0, currentRoll]}>
        {loadGlb || isThisVehicle ? (
          <Suspense fallback={null}>
            <GlbMesh path={modelPath} targetLength={def.targetLength} />
          </Suspense>
        ) : (
          <ProxyMesh type={def.type} />
        )}
        {def.type === "police" && (
          <mesh position={[0, 1.45, 0]}>
            <boxGeometry args={[0.9, 0.12, 0.22]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.2} />
          </mesh>
        )}
      </group>

      {isNearby && !isInVehicle && (
        <Html center position={[0, 2.8, 0]} style={{ pointerEvents: "none" }} distanceFactor={14}>
          <div
            style={{
              background: "#1f0d22d9",
              color: "#fff4e2",
              padding: "6px 12px",
              borderRadius: 4,
              fontFamily: "Bahnschrift, system-ui, sans-serif",
              fontSize: 16,
              whiteSpace: "nowrap",
            }}
          >
            {def.label}
          </div>
        </Html>
      )}
    </group>
  );
}

function VehicleInteract({ playerGroupRef }: { playerGroupRef: React.RefObject<THREE.Group | null> }) {
  const interactConsumed = useRef(false);
  const isInVehicle = useCarStore((s) => s.isInVehicle);
  const currentVehicleId = useCarStore((s) => s.currentVehicleId);
  const nearbyVehicleId = useCarStore((s) => s.nearbyVehicleId);
  const setNearbyVehicleId = useCarStore((s) => s.setNearbyVehicleId);
  const enterVehicle = useCarStore((s) => s.enterVehicle);
  const exitVehicle = useCarStore((s) => s.exitVehicle);
  const health = useCarStore((s) => s.health);

  useFrame(() => {
    if (!playerGroupRef.current || health <= 0) return;
    const playerPos = playerGroupRef.current.position;
    const input = getFrameInput();

    // Nearest parked vehicle
    let bestId: string | null = null;
    let bestDist = Infinity;
    let best: (typeof registry extends Map<string, infer V> ? V : never) | null = null;
    registry.forEach((entry, id) => {
      if (isInVehicle && id === currentVehicleId) return;
      const d = playerPos.distanceTo(entry.parked);
    if (Math.abs(playerPos.y - entry.parked.y) > 2.5) return; // on the flyover, or under it
      if (d < bestDist) {
        bestDist = d;
        bestId = id;
        best = entry;
      }
    });

    const nearId = !isInVehicle && bestDist < ENTER_RANGE ? bestId : null;
    if (nearId !== nearbyVehicleId) {
      setNearbyVehicleId(nearId);
    }

    if (input.interact && !interactConsumed.current) {
      interactConsumed.current = true;
      if (!isInVehicle && nearId && best) {
        enterVehicle(nearId, best.def.type, {
          x: best.parked.x,
          z: best.parked.z,
          yaw: best.yaw + Math.PI,
        });
        playerPos.set(best.parked.x, GROUND_Y, best.parked.z);
        playerGroupRef.current.rotation.y = best.yaw + Math.PI;
        const mission = useMissionStore.getState().activeMission;
        const obj = mission?.objectives?.[mission.currentObjectiveIndex];
        if (
          obj &&
          !obj.completed &&
          (obj.kind === "enter_vehicle" || /auto|vehicle|rickshaw|hop into|enter/i.test(obj.text))
        ) {
          if (!obj.vehicleType || obj.vehicleType === best.def.type) {
            useMissionStore.getState().completeObjective(obj.id);
          }
        }
      } else if (isInVehicle && currentVehicleId) {
        const cur = registry.get(currentVehicleId);
        exitVehicle();
        const side = (cur?.def.roadsideOffset ?? 3) >= 0 ? 2.8 : -2.8;
        const exitOffset = new THREE.Vector3(side, 0, 0);
        exitOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), playerGroupRef.current.rotation.y);
        if (cur) {
          cur.yaw = playerGroupRef.current.rotation.y + Math.PI;
          cur.parked.set(playerPos.x, GROUND_Y + heroLift.y, playerPos.z);
          if (cur.group) {
            cur.group.position.copy(cur.parked);
            cur.group.rotation.y = cur.yaw;
          }
        }
        playerPos.add(exitOffset);
        playerPos.y = GROUND_Y + heroLift.y;
      }
    }
    if (!input.interact) interactConsumed.current = false;
  });

  return null;
}

export default function Vehicles({ playerGroupRef }: { playerGroupRef: React.RefObject<THREE.Group | null> }) {
  const customVehicles = useCarStore((s) => s.customVehicles);
  return (
    <>
      <VehicleInteract playerGroupRef={playerGroupRef} />
      {ALL_VEHICLES.map((def) => (
        <VehicleModel
          key={def.id}
          def={def}
          playerGroupRef={playerGroupRef}
          forceLoad={def.id.startsWith("starter_")}
        />
      ))}
      {customVehicles.map((def) => (
        <VehicleModel
          key={def.id}
          def={{
            ...def,
            targetLength: (def as any).targetLength ?? 4,
            roadsideOffset: (def as any).roadsideOffset ?? 3,
          }}
          playerGroupRef={playerGroupRef}
        />
      ))}
    </>
  );
}
