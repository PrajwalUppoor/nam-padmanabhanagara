/**
 * Living Padmanabhanagar NPC system:
 * - Laughing clubs in parks (circle + laugh bounce)
 * - Queues at hospitals / ATMs / bus stops
 * - Crowds at hotels, temples, schools, eateries
 * - Sidewalk pedestrians with walk-cycle animation
 * - Vendors & chai stalls
 */
import React, { Suspense, useRef, useMemo, useEffect, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { WorldLabel as Html } from "@/components/WorldLabel";
import * as THREE from "three";
import { useCarStore } from "@/state/carStore";
import { useAdminStore } from "@/state/adminStore";
import { GROUND_Y } from "@/game/vehicles";
import { project as projectGeo } from "@/game/geo";
import {
  type NpcSpawnAnchor,
  hashStr,
  skinTone,
  shirtColor,
  isScheduleActive,
  activityLabel,
  getIndianCitizenProfile,
  IndianCitizenProfile,
} from "@/game/npcLife";
import { upsertObstacle, clearObstaclesByPrefix } from "@/game/obstacleRegistry";
import { getAnimState } from "@/world/anim";
import { TexturedHuman, CITIZEN_MODELS } from "./TexturedHuman";
import { getGameHour } from './DayNightCycle';
import { createLocomotionState, evaluateLocomotion } from "@/game/animationEngine";

function project(lat: number, lng: number) {
  const p=projectGeo(lat,lng);
  return new THREE.Vector3(p.x, GROUND_Y, -p.y);
}

type AnimMode = "idle" | "walk" | "laugh" | "talk" | "pray" | "wait" | "stretch" | "vendor" | "drink" | "eat";

type LiveNpc = {
  id: string;
  anchorId: string;
  activity: string;
  home: THREE.Vector3;
  pos: THREE.Vector3;
  target: THREE.Vector3;
  yaw: number;
  phase: number;
  mode: AnimMode;
  speed: number;
  shirt: string;
  skin: string;
  scale: number;
  roamR: number;
  timer: number;
  kid?: boolean;
  profile: IndianCitizenProfile;
};

function modeForActivity(activity: string, props: any): AnimMode {
  if (activity === "laughing_club") return "laugh";
  if (activity === "yoga_group") return "stretch";
  if (props?.gesture === "pray" || activity === "temple_devotees") return "pray";
  if (props?.gesture === "wait" || props?.line) return "wait";
  if (props?.gesture === "talk") return "talk";
  if (props?.gesture === "vendor") return "vendor";
  if (props?.gesture === "drink") return "drink";
  if (props?.gesture === "eat") return "eat";
  if (props?.roam || activity.includes("walk") || activity === "sidewalk_pedestrian" || activity === "visitor") {
    return "walk";
  }
  return "idle";
}

function buildCrowdFromAnchors(anchors: NpcSpawnAnchor[], hour: number, density = 5, center={lat:12.9215,lng:77.5601}): LiveNpc[] {
  const priority: Record<string, number> = {
    laughing_club: 0,
    chai_stall: 1,
    street_vendor: 2,
    yoga_group: 3,
    hotel_entrance: 4,
    temple_devotees: 5,
    school_gate: 6,
    bus_stand_crowd: 7,
    bus_stop_wait: 8,
    eatery_crowd: 9,
    hospital_queue: 10,
    park_walker: 11,
    sidewalk_pedestrian: 12,
  };
  const sorted = [...anchors].filter(a=>project(Number(a.lat),Number(a.lng)).distanceTo(project(center.lat,center.lng))<130).sort((a, b) => {
    const pa = priority[a.activity] ?? 50;
    const pb = priority[b.activity] ?? 50;
    // Prefer spawn neighborhood (near 12.9215, 77.560)
    const da = Math.abs(Number(a.lat) - center.lat) + Math.abs(Number(a.lng) - center.lng);
    const db = Math.abs(Number(b.lat) - center.lat) + Math.abs(Number(b.lng) - center.lng);
    return da - db || pa - pb;
  });

  const list: LiveNpc[] = [];
  let idx = 0;
  for (const a of sorted) {
    if (!isScheduleActive(a.schedule, hour)) continue;
    const dens = Math.max(0.25, Math.min(2, (density || 5) / 5));
    const count = Math.min(8, Math.max(1, Math.round((a.crowd_count || 3) * dens)));
    const center = project(Number(a.lat), Number(a.lng));
    const radius = Number(a.radius) || 3.5;
    const props = typeof a.properties === "string" ? JSON.parse(a.properties) : a.properties || {};
    const mode = modeForActivity(a.activity, props);
    const circle = !!props.circle || a.activity === "laughing_club";
    const line = !!props.line;

    for (let i = 0; i < count; i++) {
      const h = hashStr(`${a.id}_${i}`);
      let ox = 0, oz = 0;
      if (circle) {
        const ang = (i / count) * Math.PI * 2;
        ox = Math.cos(ang) * radius * 0.7;
        oz = Math.sin(ang) * radius * 0.7;
      } else if (line) {
        ox = (i - (count - 1) / 2) * 0.7;
        oz = (h % 3) * 0.15;
      } else {
        ox = ((h % 100) / 100 - 0.5) * radius * 2;
        oz = (((h >> 8) % 100) / 100 - 0.5) * radius * 2;
      }
      const home = center.clone().add(new THREE.Vector3(ox, 0, oz));
      const kid = !!props.kids && i % 3 === 0;
      const citizenProfile = getIndianCitizenProfile(a.id + i);
      list.push({
        id: `n_${idx++}`,
        anchorId: a.id,
        activity: a.activity,
        home,
        pos: home.clone(),
        target: home.clone(),
        yaw: circle ? Math.atan2(-ox, -oz) + Math.PI : (h % 628) / 100,
        phase: (h % 1000) / 100,
        mode,
        speed: kid ? 1.2 + (h % 10) / 20 : 1.4 + (h % 20) / 20,
        shirt: citizenProfile.primaryColor,
        skin: citizenProfile.skinTone,
        scale: kid ? 0.72 : (citizenProfile.gender === "female" ? 0.88 : 0.94) + (h % 10) / 100,
        roamR: props.roam ? radius : 0,
        timer: (h % 50) / 10,
        kid,
        profile: citizenProfile,
      });
      if (list.length >= 40) return list;
    }
  }
  return list;
}

/** Textured adult male variants; female and child models remain separate. */
function DetailedPerson({npc}: {npc:LiveNpc}) {
  const group=useRef<THREE.Group>(null);
  const state=useRef(createLocomotionState());
  const pose=useRef(evaluateLocomotion(state.current,0));
  useFrame((_,delta)=>{
    if(!group.current)return;
    state.current.speed=npc.mode==='walk'?npc.speed:0;
    state.current.mode=npc.mode;
    pose.current=evaluateLocomotion(state.current,Math.min(delta,.05));
    group.current.position.copy(npc.pos);
    group.current.position.y+=pose.current.rootY;
    group.current.rotation.y=npc.yaw;
    group.current.scale.setScalar(npc.scale);
  });
  return <group ref={group}><TexturedHuman height={1.75} poseRef={pose} url={CITIZEN_MODELS[0]}/></group>;
}

/** Single animated person — body + limbs with activity poses */
function AnimatedPerson({
  npc,
  showLabel,
  label,
}: {
  npc: LiveNpc;
  showLabel?: boolean;
  label?: string;
}) {
  const group = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const animStateRef = useRef(createLocomotionState());

  useFrame((state, delta) => {
    if (!group.current) return;
    const anim = getAnimState();
    const t = (state.clock.elapsedTime + npc.phase) * (anim.npcSpeed || 1);
    group.current.position.copy(npc.pos);
    group.current.rotation.y = npc.yaw;
    group.current.scale.setScalar(npc.scale);

    const la = leftArm.current;
    const ra = rightArm.current;
    const ll = leftLeg.current;
    const rl = rightLeg.current;
    const bd = body.current;
    if (!la || !ra || !ll || !rl || !bd) return;

    const dt = THREE.MathUtils.clamp(delta, 0.001, 0.05);
    const animState = animStateRef.current;
    animState.speed = npc.mode === "walk" ? Math.max(1.8, npc.speed * (anim.npcSpeed || 1)) : 0;
    animState.isGrounded = true;
    animState.isSprinting = false;
    animState.mode = npc.mode as any;

    const pose = evaluateLocomotion(animState, dt * (anim.npcSpeed || 1));

    // Apply natural kinematics from the animation engine
    la.rotation.set(pose.leftArm.shoulderPitch, pose.leftArm.shoulderYaw, pose.leftArm.shoulderRoll);
    ra.rotation.set(pose.rightArm.shoulderPitch, pose.rightArm.shoulderYaw, pose.rightArm.shoulderRoll);
    ll.rotation.set(pose.leftLeg.hipPitch, 0, pose.leftLeg.hipRoll);
    rl.rotation.set(pose.rightLeg.hipPitch, 0, pose.rightLeg.hipRoll);

    bd.position.y = pose.hips.y + pose.torso.breathY;
    bd.position.x = pose.hips.sway;
    bd.rotation.x = pose.hips.leanPitch;
    bd.rotation.y = pose.torso.yaw;
    bd.rotation.z = pose.hips.tilt;
  });

  const { profile } = npc;
  const isFemale = profile?.gender === "female";
  const isSaree = profile?.attire === "female_saree";
  const isDhoti = profile?.attire === "male_dhoti_shirt";
  const isKurta = profile?.attire === "male_kurta";

  return (
    <group ref={group}>
      <group ref={body}>
        {/* Torso / Upper Attire */}
        <mesh position={[0, 1.05, 0]} castShadow={false}>
          <capsuleGeometry args={[isFemale ? 0.16 : 0.18, 0.44, 4, 8]} />
          <meshStandardMaterial color={profile.primaryColor} roughness={0.7} />
        </mesh>

        {/* Saree Pallu / Kurta Flap / Scarf */}
        {isSaree && (
          <>
            {/* Saree Pallu draped diagonally over shoulder across back */}
            <mesh position={[0.04, 1.10, -0.06]} rotation={[0.2, 0.25, -0.4]}>
              <boxGeometry args={[0.22, 0.42, 0.05]} />
              <meshStandardMaterial color={profile.secondaryColor} roughness={0.65} />
            </mesh>
            {/* Saree Zari / Golden Border Accent */}
            <mesh position={[0.04, 0.88, -0.08]} rotation={[0.2, 0.25, -0.4]}>
              <boxGeometry args={[0.23, 0.04, 0.06]} />
              <meshStandardMaterial color={profile.borderGold} metalness={0.6} roughness={0.3} />
            </mesh>
          </>
        )}

        {isKurta && (
          /* Kurta extended lower hem hanging past waist */
          <mesh position={[0, 0.82, 0]}>
            <cylinderGeometry args={[0.19, 0.23, 0.25, 8]} />
            <meshStandardMaterial color={profile.primaryColor} roughness={0.75} />
          </mesh>
        )}

        {/* Head with authentic Indian skin tone */}
        <mesh position={[0, 1.55, 0]}>
          <sphereGeometry args={[isFemale ? 0.14 : 0.15, 12, 12]} />
          <meshStandardMaterial color={profile.skinTone} roughness={0.6} />
        </mesh>

        {/* Traditional Hair style (Braid / Bun for female, cropped for male) */}
        {isFemale ? (
          <group position={[0, 1.56, 0]}>
            {/* Hair volume */}
            <mesh position={[0, 0.04, -0.04]}>
              <sphereGeometry args={[0.145, 10, 10]} />
              <meshStandardMaterial color={profile.hairColor} roughness={0.9} />
            </mesh>
            {/* Traditional Kondé (Hair Bun) */}
            <mesh position={[0, 0.0, -0.14]}>
              <sphereGeometry args={[0.07, 8, 8]} />
              <meshStandardMaterial color={profile.hairColor} roughness={0.9} />
            </mesh>
            {/* Jasmine flower garland (Gajra / Mallige) */}
            <mesh position={[0, 0.0, -0.12]}>
              <torusGeometry args={[0.075, 0.015, 6, 12]} />
              <meshStandardMaterial color="#ffffff" roughness={0.9} />
            </mesh>
            {/* Vermillion Bindi */}
            <mesh position={[0, 0.04, 0.145]}>
              <circleGeometry args={[0.015, 8]} />
              <meshStandardMaterial color="#dc2626" roughness={0.4} />
            </mesh>
          </group>
        ) : (
          <group position={[0, 1.56, 0]}>
            {/* Male cropped hair */}
            <mesh position={[0, 0.05, -0.02]}>
              <sphereGeometry args={[0.155, 10, 10, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
              <meshStandardMaterial color={profile.hairColor} roughness={0.9} />
            </mesh>
            {/* Tilak / Vibhuti on forehead */}
            {profile.hasBindi && (
              <mesh position={[0, 0.05, 0.152]}>
                <boxGeometry args={[0.012, 0.035, 0.01]} />
                <meshStandardMaterial color="#dc2626" roughness={0.4} />
              </mesh>
            )}
          </group>
        )}

        {/* Left arm */}
        <group ref={leftArm} position={[isFemale ? 0.20 : 0.22, 1.25, 0]}>
          {/* Shoulder sleeve with attire color */}
          <mesh position={[0, -0.06, 0]}>
            <sphereGeometry args={[0.07, 6, 6]} />
            <meshStandardMaterial color={profile.primaryColor} roughness={0.7} />
          </mesh>
          {/* Forearm with Indian skin tone */}
          <mesh position={[0, -0.22, 0]}>
            <capsuleGeometry args={[0.05, 0.28, 3, 6]} />
            <meshStandardMaterial color={profile.skinTone} roughness={0.65} />
          </mesh>
          {/* Female Glass Bangles (Kankana) */}
          {isFemale && (
            <mesh position={[0, -0.32, 0]}>
              <cylinderGeometry args={[0.055, 0.055, 0.04, 8]} />
              <meshStandardMaterial color={profile.borderGold} metalness={0.7} roughness={0.3} />
            </mesh>
          )}
        </group>

        {/* Right arm */}
        <group ref={rightArm} position={[isFemale ? -0.20 : -0.22, 1.25, 0]}>
          {/* Shoulder sleeve with attire color */}
          <mesh position={[0, -0.06, 0]}>
            <sphereGeometry args={[0.07, 6, 6]} />
            <meshStandardMaterial color={profile.primaryColor} roughness={0.7} />
          </mesh>
          {/* Forearm with Indian skin tone */}
          <mesh position={[0, -0.22, 0]}>
            <capsuleGeometry args={[0.05, 0.28, 3, 6]} />
            <meshStandardMaterial color={profile.skinTone} roughness={0.65} />
          </mesh>
          {/* Female Glass Bangles (Kankana) */}
          {isFemale && (
            <mesh position={[0, -0.32, 0]}>
              <cylinderGeometry args={[0.055, 0.055, 0.04, 8]} />
              <meshStandardMaterial color={profile.borderGold} metalness={0.7} roughness={0.3} />
            </mesh>
          )}
        </group>

        {/* Left leg / Dhoti / Saree lower pleats */}
        <group ref={leftLeg} position={[0.08, 0.7, 0]}>
          <mesh position={[0, -0.28, 0]}>
            <capsuleGeometry args={[isFemale || isDhoti ? 0.085 : 0.07, 0.38, 3, 6]} />
            <meshStandardMaterial
              color={isFemale ? profile.secondaryColor : (isDhoti ? "#fafaf9" : "#1e293b")}
              roughness={0.8}
            />
          </mesh>
          {/* Traditional footwear / Kolhapuri / Chappals */}
          <mesh position={[0, -0.47, 0.04]}>
            <boxGeometry args={[0.09, 0.04, 0.18]} />
            <meshStandardMaterial color="#78350f" roughness={0.9} />
          </mesh>
        </group>

        {/* Right leg / Dhoti / Saree lower pleats */}
        <group ref={rightLeg} position={[-0.08, 0.7, 0]}>
          <mesh position={[0, -0.28, 0]}>
            <capsuleGeometry args={[isFemale || isDhoti ? 0.085 : 0.07, 0.38, 3, 6]} />
            <meshStandardMaterial
              color={isFemale ? profile.secondaryColor : (isDhoti ? "#fafaf9" : "#1e293b")}
              roughness={0.8}
            />
          </mesh>
          {/* Traditional footwear / Kolhapuri / Chappals */}
          <mesh position={[0, -0.47, 0.04]}>
            <boxGeometry args={[0.09, 0.04, 0.18]} />
            <meshStandardMaterial color="#78350f" roughness={0.9} />
          </mesh>
        </group>
      </group>
      {showLabel && label && (
        <Html center position={[0, 2.1, 0]} style={{ pointerEvents: "none" }} distanceFactor={18}>
          <div
            style={{
              background: "rgba(0,0,0,0.65)",
              color: "#fde68a",
              fontSize: 11,
              padding: "2px 8px",
              borderRadius: 4,
              whiteSpace: "nowrap",
              fontFamily: "system-ui,sans-serif",
            }}
          >
            {label}
          </div>
        </Html>
      )}
    </group>
  );
}

function fallbackAnchorsFromMap(places: any[], landUse: any[], roads: any[]): NpcSpawnAnchor[] {
  const out: NpcSpawnAnchor[] = [];
  for (const z of landUse || []) {
    const t = (z.use_type || "").toLowerCase();
    if (!["park", "garden", "recreation_ground", "playground"].includes(t)) continue;
    let geom = z.geometry;
    if (typeof geom === "string") {
      try { geom = JSON.parse(geom); } catch { continue; }
    }
    if (!geom?.length) continue;
    let lat = 0, lng = 0;
    geom.forEach((p: any) => { lat += p.lat; lng += p.lng; });
    lat /= geom.length; lng /= geom.length;
    out.push({
      id: `fb_laugh_${z.id}`,
      activity: "laughing_club",
      lat, lng,
      radius: 3.5,
      crowd_count: 7,
      label: z.name ? `${z.name} Laughing Club` : "Laughing Club",
      schedule: "morning",
      properties: { circle: true, gesture: "laugh" },
    });
    out.push({
      id: `fb_park_${z.id}`,
      activity: "park_walker",
      lat, lng,
      radius: 10,
      crowd_count: 4,
      schedule: "day",
      properties: { roam: true },
    });
  }

  for (const p of places || []) {
    const typ = `${p.primary_type || ""} ${p.display_name || ""}`.toLowerCase();
    const lat = Number(p.lat);
    const lng = Number(p.lng);
    if (!lat || !lng) continue;
    if (/hospital|clinic|pharma/.test(typ)) {
      out.push({
        id: `fb_h_${p.id}`,
        activity: "hospital_queue",
        lat, lng,
        crowd_count: 5,
        radius: 3,
        label: p.display_name,
        properties: { line: true, gesture: "wait" },
      });
    } else if (/hotel|lodge|guest/.test(typ)) {
      out.push({
        id: `fb_ht_${p.id}`,
        activity: "hotel_entrance",
        lat, lng,
        crowd_count: 4,
        radius: 3,
        label: p.display_name,
        properties: { gesture: "talk" },
      });
    } else if (/temple|mandir|mosque|church/.test(typ)) {
      out.push({
        id: `fb_t_${p.id}`,
        activity: "temple_devotees",
        lat, lng,
        crowd_count: 6,
        radius: 4,
        label: p.display_name,
        properties: { gesture: "pray", circle: true },
      });
    } else if (/school|college/.test(typ)) {
      out.push({
        id: `fb_s_${p.id}`,
        activity: "school_gate",
        lat, lng,
        crowd_count: 7,
        radius: 4,
        label: p.display_name,
        properties: { kids: true, gesture: "talk" },
      });
    } else if (/restaurant|darshini|cafe|bakery/.test(typ) && hashStr(p.id) % 2 === 0) {
      out.push({
        id: `fb_e_${p.id}`,
        activity: "eatery_crowd",
        lat, lng,
        crowd_count: 3,
        radius: 2.5,
        label: p.display_name,
        properties: { gesture: "eat" },
      });
    }
  }

  // A few sidewalk seeds from roads
  let n = 0;
  for (const road of roads || []) {
    if (n >= 25) break;
    if (hashStr(road.id) % 5 !== 0) continue;
    let geom = road.geometry;
    if (typeof geom === "string") {
      try { geom = JSON.parse(geom); } catch { continue; }
    }
    if (!geom?.length) continue;
    const mid = geom[Math.floor(geom.length / 2)];
    out.push({
      id: `fb_sw_${n++}`,
      activity: "sidewalk_pedestrian",
      lat: mid.lat,
      lng: mid.lng,
      radius: 8,
      crowd_count: 2,
      schedule: "day",
      properties: { roam: true },
    });
  }

  // Spawn-area chai / vendor life
  out.push({
    id: "fb_chai",
    activity: "chai_stall",
    lat: 12.9215,
    lng: 77.5601,
    crowd_count: 5,
    radius: 3,
    label: "Chai stall",
    properties: { gesture: "drink", talk: true },
  });
  out.push({
    id: "fb_vendor",
    activity: "street_vendor",
    lat: 12.9214,
    lng: 77.5600,
    crowd_count: 3,
    radius: 2.5,
    label: "Vendor",
    properties: { gesture: "vendor" },
  });

  return out;
}

export default function NPCSystem({
  roads = [],
  places = [],
  landUse = [],
  npcSpawns = [],
}: {
  roads?: any[];
  places?: any[];
  landUse?: any[];
  npcSpawns?: NpcSpawnAnchor[];
}) {
  const playerCoords = useCarStore((s) => s.playerCoords);
  const vehicleSpeed = useCarStore((s) => s.vehicleSpeed);
  const pedestrianDensity = useAdminStore((s) => s.pedestrianDensity);
  const [hour,setHour] = useState(() => Math.floor(getGameHour()));
  const [crowdCenter,setCrowdCenter]=useState(()=>useCarStore.getState().playerCoords);
  const crowdRef = useRef<LiveNpc[]>([]);
  const [visibleIds, setVisibleIds] = useState<string[]>([]);
  const cullTimer = useRef(0);
  const playerPos = useMemo(() => {
    return project(playerCoords.lat, playerCoords.lng);
  }, [playerCoords]);

  const anchors = useMemo(() => {
    if (npcSpawns?.length) return npcSpawns;
    return fallbackAnchorsFromMap(places, landUse, roads);
  }, [npcSpawns, places, landUse, roads]);

  useEffect(() => {
    clearObstaclesByPrefix('npc_');
    crowdRef.current = buildCrowdFromAnchors(anchors, hour, pedestrianDensity,crowdCenter);
    setVisibleIds(crowdRef.current.map((n) => n.id));
    return ()=>clearObstaclesByPrefix('npc_');
  }, [anchors, hour, pedestrianDensity,crowdCenter]);

  useFrame((_s, delta) => {
    const dt = Math.min(delta, 0.05);
    const crowd = crowdRef.current;
    const pp = playerPos;

    for (const npc of crowd) {
      npc.timer -= dt;
      const dist = npc.pos.distanceTo(pp);

      if (dist < 8 && vehicleSpeed > 12) {
        const flee = npc.pos.clone().sub(pp).normalize();
        npc.target.copy(npc.pos).add(flee.multiplyScalar(8));
        npc.mode = "walk";
        npc.timer = 2;
      } else if (dist < 2.2) {
        const flee = npc.pos.clone().sub(pp).normalize();
        npc.target.copy(npc.pos).add(flee.multiplyScalar(4));
        npc.mode = "walk";
        npc.timer = 1.5;
      }

      if (npc.roamR > 0 && npc.timer <= 0) {
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * npc.roamR;
        npc.target.set(
          npc.home.x + Math.cos(ang) * r,
          GROUND_Y,
          npc.home.z + Math.sin(ang) * r
        );
        npc.mode = "walk";
        npc.timer = 3 + Math.random() * 5;
      }

      if (npc.mode === "walk") {
        const dir = npc.target.clone().sub(npc.pos);
        dir.y = 0;
        if (dir.lengthSq() > 0.05) {
          dir.normalize();
          npc.pos.addScaledVector(dir, npc.speed * dt);
          npc.pos.y = GROUND_Y;
          npc.yaw = Math.atan2(dir.x, dir.z);
        } else if (npc.roamR <= 0) {
          npc.mode = modeForActivity(npc.activity, {});
          if (npc.activity === "laughing_club") npc.mode = "laugh";
          else if (npc.activity === "temple_devotees") npc.mode = "pray";
          else if (npc.activity.includes("queue") || npc.activity.includes("bus")) npc.mode = "wait";
          else if (npc.activity === "chai_stall") npc.mode = "drink";
          else if (npc.activity === "street_vendor") npc.mode = "vendor";
          else if (npc.activity === "eatery_crowd") npc.mode = "eat";
          else if (npc.activity === "hotel_entrance" || npc.activity === "school_gate") npc.mode = "talk";
          else if (npc.activity === "yoga_group") npc.mode = "stretch";
        }
      } else {
        const toHome = npc.home.clone().sub(npc.pos);
        if (toHome.lengthSq() > 0.4) {
          toHome.normalize();
          npc.pos.addScaledVector(toHome, 0.4 * dt);
        }
        npc.pos.y = GROUND_Y;
      }

      // Solid body for player/vehicle collision
      upsertObstacle({
        id: `npc_${npc.id}`,
        kind: "npc",
        x: npc.pos.x,
        y: GROUND_Y,
        z: npc.pos.z,
        radius: 0.4,
        height: 1.7,
      });
    }

    cullTimer.current += dt;
    if (cullTimer.current > 0.4) {
      cullTimer.current = 0;
      const nextHour=Math.floor(getGameHour());
      if(nextHour!==hour)setHour(nextHour);
      if(pp.distanceTo(project(crowdCenter.lat,crowdCenter.lng))>65) setCrowdCenter({...useCarStore.getState().playerCoords});
      (window as any).__GTA_NPCS__={total:crowd.length,walking:crowd.filter(n=>n.mode==='walk').length,visible:crowd.filter(n=>n.pos.distanceTo(pp)<95).length};
      const next = crowd.filter((n) => n.pos.distanceTo(pp) < 95).map((n) => n.id);
      setVisibleIds((prev) => {
        if (prev.length === next.length && prev.every((id, i) => id === next[i])) return prev;
        return next;
      });
    }
  });

  const byId = useMemo(() => {
    const m = new Map<string, LiveNpc>();
    crowdRef.current.forEach((n) => m.set(n.id, n));
    return m;
  }, [visibleIds, anchors, hour]);

  const labeled = useRef(new Set<string>());
  labeled.current.clear();

  return (
    <group>
      {visibleIds.map((id,index) => {
        const npc = byId.get(id) || crowdRef.current.find((n) => n.id === id);
        if (!npc) return null;
        if(index<12 && !npc.kid && npc.profile.gender==='male' && npc.pos.distanceTo(playerPos)<30) return <Suspense key={npc.id} fallback={<AnimatedPerson npc={npc}/>}><DetailedPerson npc={npc}/></Suspense>;
        const isClub = npc.activity === "laughing_club";
        let showLabel = false;
        let label = "";
        if (isClub && !labeled.current.has(npc.anchorId)) {
          labeled.current.add(npc.anchorId);
          showLabel = npc.pos.distanceTo(playerPos) < 28;
          label = "Laughing Club";
        } else if (
          ["chai_stall", "street_vendor", "temple_devotees", "hospital_queue", "hotel_entrance"].includes(npc.activity) &&
          !labeled.current.has(npc.anchorId) &&
          npc.pos.distanceTo(playerPos) < 20
        ) {
          labeled.current.add(npc.anchorId);
          showLabel = true;
          label = activityLabel(npc.activity);
        }
        return (
          <AnimatedPerson
            key={npc.id}
            npc={npc}
            showLabel={showLabel}
            label={label}
          />
        );
      })}
    </group>
  );
}
