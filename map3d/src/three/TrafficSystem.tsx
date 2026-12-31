import { project as projectGeo } from "@/game/geo";
import React, { useRef, useEffect, useState, Suspense, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import * as THREE from "three";
import { useCarStore } from "@/state/carStore";
import { useAdminStore } from "@/state/adminStore";
import { rideAt } from "@/we4/flyover";
import { GROUND_Y, getVehicleModelYawOffset } from "@/game/vehicles";
import { easeIn } from "@/we4/easeIn";
import { fitGroundedModel } from "@/game/modelFit";
import {
  TRAFFIC_FLEET,
  pickWeightedFleetEntry,
  type FleetEntry,
} from "@/game/trafficFleet";
import { advanceRoad, distanceToRoad, lanePosition, buildJunctionIndex, roadContinuation } from "@/game/trafficMotion";
import { upsertObstacle, clearObstaclesByPrefix } from "@/game/obstacleRegistry";

const BUBBLE = 90;
const RESPAWN_BEYOND = 110;
const VISIBLE = 95;

function project(lat: number, lng: number) {
  const p = projectGeo(lat, lng);
  return new THREE.Vector3(p.x, GROUND_Y, -p.y);
}

function parseGeom(road: any): { lat: number; lng: number }[] | null {
  let geom = road.geometry;
  if (typeof geom === "string") {
    try {
      geom = JSON.parse(geom);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(geom) || geom.length < 2) return null;
  const pts: { lat: number; lng: number }[] = [];
  for (const p of geom) {
    const lat = parseFloat(p.lat ?? p[1]);
    const lng = parseFloat(p.lng ?? p.lon ?? p[0]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    pts.push({ lat, lng });
  }
  return pts.length >= 2 ? pts : null;
}

function isDrivable(road: any): boolean {
  if (road.traffic_enabled === false) return false;
  const t = String(road.road_type || road.type || "").toLowerCase();
  if (!t) return true;
  if (/foot|path|cycle|step|pedestrian|proposed|bridle/.test(t)) return false;
  return /trunk|primary|secondary|tertiary|residential|unclassified|service|living|link/.test(t);
}

type PathInfo = {
  pts: THREE.Vector3[];
  length: number;
  oneWay: boolean;
  lane: number;
};

type TrafficNpc = {
  id: string;
  fleet: FleetEntry;
  path: THREE.Vector3[];
  sourcePath: {pts:THREE.Vector3[];oneWay:boolean;lane:number};
  laneTarget: number;
  pathIndex: number;
  /** Metres above the ground, on the flyover. */
  lift?: number;
  progress: number;
  speed: number;
  cruise: number;
  direction: 1 | -1;
  laneOffset: number;
  yaw: number;
  x: number;
  z: number;
};

/** Live debug for QA */
export const trafficDebug = {
  count: 0,
  nearPlayer: 0,
  paths: 0,
  nearest: 0,
};

const standIns = new Map<string, THREE.BufferGeometry>(), paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 });
/** Far away, or while the real model loads: body, dark glass and wheels in one light shape. */
function standIn({ id, proxySize: [w, h, l], proxyColor }: FleetEntry) {
  const known = standIns.get(id); if (known) return known; const parts: THREE.BufferGeometry[] = [], r = Math.min(0.32, h * 0.24);
  const add = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => { const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let k = 0; k < n; k++) c.toArray(a, k * 3); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); parts.push(g.translate(x, y, z)); };
  add(new THREE.BoxGeometry(w, h * 0.36, l), proxyColor, 0, r + h * 0.18, 0);
  const cabin = new THREE.BoxGeometry(w * 0.92, h * 0.4, l * 0.62), q = cabin.attributes.position;
  for (let k = 0; k < q.count; k++) if (q.getY(k) > 0) { q.setX(k, q.getX(k) * 0.86); q.setZ(k, q.getZ(k) * 0.74); }
  cabin.computeVertexNormals(); add(cabin, "#1d242b", 0, r + h * 0.55, -l * 0.04); add(new THREE.BoxGeometry(w * 0.78, 0.05, l * 0.45), proxyColor, 0, r + h * 0.76, -l * 0.04);
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(new THREE.CylinderGeometry(r, r, 0.18, 10).rotateZ(Math.PI / 2), "#15161a", x * (w / 2 - 0.08), r, z * l * 0.31);
  const g = mergeGeometries(parts)!; standIns.set(id, g); return g;
}
function ProxyMesh({ entry }: { entry: FleetEntry }) { return <mesh geometry={standIn(entry)} material={paint} dispose={null} />; }

function GlbMesh({ entry }: { entry: FleetEntry }) {
  const { scene } = useGLTF(entry.model), { gl, camera, scene: world } = useThree();
  const [light, setLight] = useState<THREE.Group | null>(null);
  useEffect(() => { let live = true; easeIn(scene, gl, camera, world).then((g) => live && setLight(g), (e) => { console.warn("Vehicle model left as it was:", entry.model, e); if (live) setLight(scene as THREE.Group); }); return () => { live = false; }; }, [scene, gl, camera, world, entry.model]);
  const fitted = useMemo(() => {
    if (!light) return null;
    const g = new THREE.Group();
    const clone = light.clone(true);
    const yawOffset = getVehicleModelYawOffset(entry.model);
    if (yawOffset) {
      clone.rotation.y += yawOffset;
    }
    clone.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = false;
        m.receiveShadow = false;
      }
    });
    g.add(clone);
    fitGroundedModel(g, entry.targetLength, 0);
    return g;
  }, [light, entry.targetLength, entry.model]);
  return fitted ? <primitive object={fitted} /> : <ProxyMesh entry={entry} />;
}

function TrafficVisual({ entry, loadGlb }: { entry: FleetEntry; loadGlb: boolean }) {
  if (!loadGlb) return <ProxyMesh entry={entry} />;
  return (
    <Suspense fallback={<ProxyMesh entry={entry} />}>
      <GlbMesh entry={entry} />
    </Suspense>
  );
}

function TrafficActor({
  index,
  fleet,
  npcsRef,
  playerPosRef,
  groupRef,
}: {
  index: number;
  fleet: FleetEntry;
  npcsRef: React.MutableRefObject<TrafficNpc[]>;
  playerPosRef: React.MutableRefObject<THREE.Vector3>;
  groupRef: (el: THREE.Group | null) => void;
}) {
  const [loadGlb, setLoadGlb] = useState(false);
  useFrame(() => {
    if (loadGlb) return;
    const v = npcsRef.current[index];
    if (!v) return;
    const p = playerPosRef.current;
    if (Math.hypot(v.x - p.x, v.z - p.z) < 130) setLoadGlb(true);
  });
  return (
    <group ref={groupRef}>
      <TrafficVisual entry={fleet} loadGlb={loadGlb} />
    </group>
  );
}

function buildPaths(roads: any[]): PathInfo[] {
  const paths: PathInfo[] = [];
  for (const road of roads) {
    if (!isDrivable(road)) continue;
    const raw = parseGeom(road);
    if (!raw || raw.length < 2) continue;
    const pts = raw.map((p) => project(p.lat, p.lng));
    let length = 0;
    for (let k = 1; k < pts.length; k++) length += pts[k].distanceTo(pts[k - 1]);
    if (length < 0.1) continue;
    paths.push({ pts, length, oneWay: road.one_way === true, lane: Math.max(0, Math.min(1.4, (Number(road.width) || 5) / 2 - 1)) });
  }
  return paths;
}

/** Min distance from player to any vertex on the path (not midpoint — that missed local streets) */
function pathDistToPlayer(path: PathInfo, px: number, pz: number): number {
  return distanceToRoad(path.pts, px, pz);
}

function nearbyPaths(all: PathInfo[], px: number, pz: number, radius: number): PathInfo[] {
  const scored = all
    .map((p) => ({ p, d: pathDistToPlayer(p, px, pz) }))
    .filter((s) => s.d < radius)
    .sort((a, b) => a.d - b.d);
  if (scored.length >= 4) return scored.map((s) => s.p);
  // Closest paths even if slightly outside bubble
  return all
    .map((p) => ({ p, d: pathDistToPlayer(p, px, pz) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 16)
    .map((s) => s.p);
}

/** Place NPC on the path segment closest to a target (or random near player ring) */
function placeOnPath(npc: TrafficNpc, path: PathInfo, playerPos: THREE.Vector3) {
  npc.path = path.pts;
  npc.sourcePath = path;
  npc.laneTarget = path.lane;
  npc.direction = path.oneWay || Math.random() > 0.45 ? 1 : -1;

  // Prefer a vertex ~25–90m from player so cars drive into view
  let bestIdx = 0;
  let bestScore = -1;
  for (let i = 0; i < path.pts.length; i++) {
    const d = path.pts[i].distanceTo(playerPos);
    const score = d > 20 && d < 95 ? d : d < 20 ? d * 0.2 : 100 - Math.min(d, 100);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  // Spread: sometimes pick random vertex still on this local path
  if (Math.random() > 0.55) {
    bestIdx = Math.floor(Math.random() * Math.max(1, path.pts.length - 1));
  }

  bestIdx = Math.max(npc.direction === -1 ? 1 : 0, Math.min(bestIdx, path.pts.length - (npc.direction === 1 ? 2 : 1)));
  npc.pathIndex = bestIdx;
  npc.progress = Math.random() * 0.35;
  npc.speed = npc.cruise * (0.75 + Math.random() * 0.35);
  const pt = path.pts[bestIdx];
  const next = path.pts[bestIdx + npc.direction];
  const segX = next.x - pt.x;
  const segZ = next.z - pt.z;
  const len = Math.hypot(segX, segZ) || 1;
  npc.laneOffset = path.lane; // Left side of travel in XZ coordinates.
  npc.x = pt.x + segX * npc.progress + (-segZ / len) * npc.laneOffset;
  npc.z = pt.z + segZ * npc.progress + (segX / len) * npc.laneOffset;
  npc.yaw = Math.atan2(segX, segZ);
  if(npc.direction===-1){npc.path=[...npc.path].reverse();npc.pathIndex=npc.path.length-1-npc.pathIndex;npc.direction=1;}
  const lane=lanePosition(npc.path,npc.pathIndex,npc.progress,1,npc.laneOffset);
  npc.x=lane.x;npc.z=lane.z;
}

function makeNpc(i: number, path: PathInfo, playerPos: THREE.Vector3): TrafficNpc {
  let fleet = pickWeightedFleetEntry();
  if (fleet.class === "construction" || fleet.class === "bike" || fleet.id === "loader") {
    fleet = TRAFFIC_FLEET.find((e) => e.id === "auto") || fleet;
  }
  // Bias common cars for visibility/perf near player
  if (fleet.weight < 5 && Math.random() > 0.35) {
    fleet = TRAFFIC_FLEET.find((e) => e.id === "wagonr") || fleet;
  }
  const cruise = fleet.cruiseSpeed * (0.95 + Math.random() * 0.2);
  const npc: TrafficNpc = {
    id: `t_${i}_${fleet.id}`,
    fleet,
    path: path.pts,
    sourcePath: path,
    laneTarget: path.lane,
    pathIndex: 0,
    progress: 0,
    speed: cruise,
    cruise,
    direction: 1,
    laneOffset: 1.4,
    yaw: 0,
    x: 0,
    z: 0,
  };
  placeOnPath(npc, path, playerPos);
  return npc;
}

/** Try a few spots so no vehicle appears inside another. */
function placeClear(npc: TrafficNpc, paths: PathInfo[], first: PathInfo, others: TrafficNpc[], playerPos: THREE.Vector3) {
  for (let k = 0; k < 12; k++) {
    placeOnPath(npc, k ? paths[Math.floor(Math.random() * paths.length)] : first, playerPos);
    if (!others.some((o) => o !== npc && Math.hypot(o.x - npc.x, o.z - npc.z) < 9)) return;
  }
}

export default function TrafficSystem({ roads }: { roads: any[] }) {
  const playerCoords = useCarStore((s) => s.playerCoords);
  const trafficDensity = useAdminStore((s) => s.trafficDensity);

  const allPaths = useMemo(() => buildPaths(roads || []), [roads]);
  const junctions = useMemo(() => buildJunctionIndex(allPaths), [allPaths]);
  const [list, setList] = useState<TrafficNpc[]>([]);
  const meshRefs = useRef<(THREE.Group | null)[]>([]);
  const npcState = useRef<TrafficNpc[]>([]);
  const playerPos = useRef(new THREE.Vector3());
  const _lat = useRef(new THREE.Vector3());
  const _pos = useRef(new THREE.Vector3());
  const _fwd = useRef(new THREE.Vector3());
  const hitCooldown = useRef(0);
  const reseedTimer = useRef(0);

  useEffect(() => {
    playerPos.current = project(playerCoords.lat, playerCoords.lng);
  }, [playerCoords]);

  useEffect(() => {
    clearObstaclesByPrefix("traffic_");
    trafficDebug.paths = allPaths.length;
    if (!allPaths.length) {
      npcState.current = [];
      setList([]);
      trafficDebug.count = 0;
      return;
    }

    const coords = useCarStore.getState().playerCoords;
    const p = project(coords.lat, coords.lng);
    playerPos.current.copy(p);

    const local = nearbyPaths(allPaths, p.x, p.z, BUBBLE);
    const count = Math.min(Math.max(Math.round((trafficDensity ?? 12) * 1.2), 0), 18);
    const cars: TrafficNpc[] = [];
    for (let i = 0; i < count; i++) {
      const path = local[i % Math.max(local.length, 1)];
      if (!path) break;
      const car = makeNpc(i, path, p); placeClear(car, local, path, cars, p); cars.push(car);
    }
    npcState.current = cars;
    setList(cars);
    trafficDebug.count = cars.length;
    trafficDebug.nearest = cars.reduce(
      (m, c) => Math.min(m, Math.hypot(c.x - p.x, c.z - p.z)),
      Infinity
    );
    if (typeof window !== "undefined") {
      (window as any).__GTA_TRAFFIC__ = () => ({ ...trafficDebug, actors: npcState.current.map(v => ({id:v.id, x:v.x, y:v.lift??0, z:v.z, speed:v.speed, lane:v.laneOffset, roadDistance:distanceToRoad(v.path,v.x,v.z), class:v.fleet.class})) });
    }
    return () => clearObstaclesByPrefix("traffic_");
  }, [allPaths, trafficDensity]);

  // Models load on proximity; avoid eagerly decoding the entire common fleet.

  useFrame((_s, delta) => {
    const dt = Math.min(delta, 0.05);
    hitCooldown.current = Math.max(0, hitCooldown.current - dt);
    reseedTimer.current += dt;

    const npcs = npcState.current;
    const pPos = playerPos.current;
    if (!npcs.length || !allPaths.length) return;

    if (reseedTimer.current > 0.9) {
      reseedTimer.current = 0;
      const local = nearbyPaths(allPaths, pPos.x, pPos.z, BUBBLE);
      let near = 0;
      for (let i = 0; i < npcs.length; i++) {
        const v = npcs[i];
        const dist = Math.hypot(v.x - pPos.x, v.z - pPos.z);
        if (dist < 80) near++;
        if (dist > RESPAWN_BEYOND || v.path.length < 2) {
          if (!local.length) continue;
          const path = local[Math.floor(Math.random() * local.length)];
          placeClear(v, local, path, npcs, pPos);
          const g = meshRefs.current[i];
          if (g) {
            g.visible = true;
            { const r = rideAt(v.x, v.z, v.path[v.pathIndex], v.path[v.pathIndex + 1]); g.position.set(r.x, GROUND_Y + r.y, r.z); }
            g.rotation.y = v.yaw;
          }
        }
      }
      trafficDebug.nearPlayer = near;
      trafficDebug.nearest = npcs.reduce(
        (m, c) => Math.min(m, Math.hypot(c.x - pPos.x, c.z - pPos.z)),
        Infinity
      );
    }

    for (let idx = 0; idx < npcs.length; idx++) {
      const v = npcs[idx];
      const g = meshRefs.current[idx];
      if (!g || v.path.length < 2) continue;

      // Extend before reaching a junction so the vertex lane normal is shared on both sides.
      let remaining=0;
      for(let k=v.pathIndex+1;k<v.path.length;k++) remaining+=v.path[k].distanceTo(v.path[k-1])*(k===v.pathIndex+1?1-v.progress:1);
      if(remaining<30){
        const continuation=roadContinuation(junctions,v.path[v.path.length-1],v.path[v.path.length-2],v.sourcePath);
        if(continuation){v.path=[...v.path,...continuation.points];v.sourcePath=continuation.road;v.laneTarget=continuation.road.lane;}
      }
      if(v.pathIndex>64){v.path=v.path.slice(v.pathIndex-1);v.pathIndex=1;}
      v.laneOffset=THREE.MathUtils.damp(v.laneOffset,v.laneTarget,2,dt);
      const nextIdx = v.pathIndex + v.direction;
      if (nextIdx < 0 || nextIdx >= v.path.length) { v.speed = 0; continue; }
      const from = v.path[v.pathIndex];
      const to = v.path[nextIdx];
      const segX = to.x - from.x;
      const segZ = to.z - from.z;
      const len = Math.hypot(segX, segZ);
      if (len < 0.08) {
        v.pathIndex = nextIdx;
        v.progress = 0;
        continue;
      }

      const inv = 1 / len;
      _fwd.current.set(segX * inv, 0, segZ * inv);
      _lat.current.set(-segZ * inv * v.laneOffset, 0, segX * inv * v.laneOffset);

      let target = v.cruise;
      const currentLane=lanePosition(v.path,v.pathIndex,v.progress,1,v.laneOffset);
      const here = rideAt(currentLane.x, currentLane.z, from, to);
      _pos.current.set(here.x,GROUND_Y+here.y,here.z);
      const distPlayer = _pos.current.distanceTo(pPos);

      if (distPlayer < 18) {
        const toPlayerX = pPos.x - _pos.current.x;
        const toPlayerZ = pPos.z - _pos.current.z;
        const ahead = toPlayerX * _fwd.current.x + toPlayerZ * _fwd.current.z;
        if (ahead > 0.5 && ahead < 14) {
          const side = Math.abs(-toPlayerZ * _fwd.current.x + toPlayerX * _fwd.current.z);
          if (side < 3.2) {
            target = distPlayer < 5 ? 0 : Math.max(0, v.cruise * ((distPlayer - 3) / 12));
          }
        }
      }

      for (let j = 0; j < npcs.length; j++) {
        if (j === idx) continue;
        const o = npcs[j];
        if (Math.abs((o.lift ?? 0) - here.y) > 2.5) continue; // one on the flyover, one under it
        const dx = o.x - _pos.current.x;
        const dz = o.z - _pos.current.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 140) continue;
        const ahead = dx * _fwd.current.x + dz * _fwd.current.z;
        const lateral = Math.abs(-dz * _fwd.current.x + dx * _fwd.current.z);
        if (ahead > 0.8 && ahead < 10 && lateral < (v.fleet.proxySize[0] + o.fleet.proxySize[0]) / 2 + 0.3) {
          const gap = Math.sqrt(d2);
          target = Math.min(target, gap < 4 ? 0 : Math.max(0, Math.min(o.speed, (gap - 4) * 2)));
        }
      }

      target = Math.max(target, 0);
      if (v.speed < target) v.speed = Math.min(target, v.speed + v.fleet.accel * dt);
      else v.speed = Math.max(target, v.speed - v.fleet.brake * dt);
      v.speed = Math.max(v.speed, 0);

      const step = advanceRoad(v.path, v.pathIndex, v.progress, v.direction, v.speed * dt);
      v.pathIndex = step.index;
      v.progress = step.progress;
      if (step.ended) {
        if (v.path.length >= 2) {
          v.path = [...v.path].reverse();
          v.pathIndex = 0;
          v.progress = 0;
        } else {
          v.speed = 0;
        }
      }
      const start = v.path[step.index];
      const end = v.path[step.index + v.direction] || start;
      const dx = end.x - start.x, dz = end.z - start.z;
      const size = Math.hypot(dx, dz);
      if (size > 0.0001) _lat.current.set(-dz / size * v.laneOffset, 0, dx / size * v.laneOffset);
      const nextLane=lanePosition(v.path,step.index,step.progress,1,v.laneOffset);
      const there = rideAt(nextLane.x, nextLane.z, start, end);
      _pos.current.set(there.x,GROUND_Y+there.y,there.z);
      v.x = _pos.current.x;
      v.z = _pos.current.z;
      v.lift = there.y;

      upsertObstacle({
        id: `traffic_${v.id}`,
        kind: "traffic",
        x: v.x,
        y: _pos.current.y,
        z: v.z,
        radius: v.fleet.radius,
        height: v.fleet.proxySize[1],
        yaw: v.yaw,
        halfExtents: [v.fleet.proxySize[0] * 0.5, v.fleet.proxySize[1] * 0.5, v.fleet.proxySize[2] * 0.5],
      });

      const desiredYaw = size > 0.0001 ? Math.atan2(dx, dz) : v.yaw;
      let dy = desiredYaw - v.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      v.yaw += THREE.MathUtils.clamp(dy, -v.fleet.turnRate * dt, v.fleet.turnRate * dt);

      const hitR = v.fleet.radius + (useCarStore.getState().isInVehicle ? 1.8 : 0.55);
      if (distPlayer < hitR && hitCooldown.current <= 0) {
        hitCooldown.current = 0.5;
        v.speed = Math.max(0, v.speed * 0.4);
        const car = useCarStore.getState();
        if (car.isInVehicle && Math.abs(car.vehicleSpeed) > 12 && car.health > 0) {
          car.setHealth(Math.max(0, car.health - 3));
        }
      }

      g.visible = distPlayer < VISIBLE;
      g.position.copy(_pos.current);
      g.rotation.y = v.yaw;
    }
  });

  return (
    <>
      {list.map((v, i) => (
        <TrafficActor
          key={v.id}
          index={i}
          fleet={v.fleet}
          npcsRef={npcState}
          playerPosRef={playerPos}
          groupRef={(el) => {
            meshRefs.current[i] = el;
            if (el && npcState.current[i]) {
              const n = npcState.current[i];
              el.position.set(n.x, GROUND_Y, n.z);
              el.rotation.y = n.yaw;
              el.visible = true;
            }
          }}
        />
      ))}
    </>
  );
}
