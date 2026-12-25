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
import { Citizen, type Looks } from "@/we4/Citizen";
import { knot, scatter, spread } from "@/we4/crowd";
import { kitWalls } from "@/we4/city";
import { getGameHour } from './DayNightCycle';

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
      let ox = 0, oz = 0, facing: number | null = null;
      if (circle) {
        const ang = (i / count) * Math.PI * 2;
        ox = Math.cos(ang) * radius * 0.7;
        oz = Math.sin(ang) * radius * 0.7;
      } else if (line) {
        ox = (i - (count - 1) / 2) * 0.85;
        oz = (h % 3) * 0.15;
      } else if (!props.roam) {
        const k = knot(i, hashStr(a.id), radius); ox = k.x; oz = k.z; facing = k.yaw;
      } else {
        const own = scatter(h); ox = ((own % 100) / 100 - 0.5) * radius * 2; oz = (((own >> 8) % 100) / 100 - 0.5) * radius * 2;
      }
      const home = center.clone().add(new THREE.Vector3(ox, 0, oz));
      const kid = !!props.kids && i % 3 === 0;
      const citizenProfile = getIndianCitizenProfile(`${scatter(h)}`);
      list.push({
        id: `n_${a.id}_${i}`,
        anchorId: a.id,
        activity: a.activity,
        home,
        pos: home.clone(),
        target: home.clone(),
        yaw: circle ? Math.atan2(-ox, -oz) + Math.PI : facing ?? (h % 628) / 100,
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

const SCHOOL = ["#dfe6ee", "#8fb3d9", "#e8ddc0"], JEANS = ["#2b3140", "#4a4238", "#5c6066", "#23303c", "#6b5a45"], SHIRTS = ["#8f3b2e", "#3d5a80", "#c9b458", "#5b7553", "#7a4e7e", "#b8b2a4", "#27666b", "#a65e2e", "#d9d4c7"];
/** Cloth, blouse or trousers, border. */
const SAREES = [["#8c2f39", "#c9a24b", "#d9a21b"], ["#2f5d50", "#b5563c", "#c99a2e"], ["#3b4a7a", "#c46a7c", "#cfa93a"], ["#c47f2c", "#6b2d3c", "#8c2f39"], ["#6d3f6b", "#d1a545", "#d9a21b"], ["#b9566b", "#38586b", "#e0c06a"], ["#4d6b8a", "#8a3a3a", "#d8c9a0"], ["#7d7a3a", "#7a2f2f", "#b98a2a"]];
const KURTAS = [["#a8485a", "#e4dac6"], ["#3f6f73", "#2b3140"], ["#c9893d", "#5a2f35"], ["#5b5688", "#ddd5c4"], ["#7f9460", "#3a3f36"], ["#b7683f", "#2f3d4a"], ["#d2b7a5", "#6d3f4c"], ["#38506f", "#d8cfba"]];
/** What somebody wears, from the citizen profile the crowd already carries. */
function looksOf(npc: LiveNpc): Looks {
  const { profile: q } = npc, h = scatter(hashStr(npc.id)) >>> 1;
  if (npc.kid) return { shirt: SCHOOL[h % 3], pants: "#2c3a5c", child: true, height: 1.2 + (h % 20) / 100 };
  const s = SAREES[(h >> 2) % SAREES.length], k = KURTAS[(h >> 2) % KURTAS.length];
  if (q.gender === "female") return q.attire === "female_saree"
    ? { woman: true, shirt: s[1], pants: s[0], border: s[2], robe: "saree", height: 1.55 + (h % 11) / 100 }
    : { woman: true, shirt: k[0], pants: q.attire === "female_salwar" ? k[1] : "#2b3140", robe: "kurta", height: 1.55 + (h % 13) / 100 };
  const height = 1.64 + (h % 17) / 100, clean = h % 5 < 2;
  if (q.attire === "male_dhoti_shirt") return { shirt: "#e9e4d6", pants: "#efebe0", border: "#a3432a", robe: "dhoti", clean, height };
  if (q.attire === "male_kurta") return { shirt: q.primaryColor, pants: "#e6dfcf", robe: "kurta", clean, height };
  return { shirt: SHIRTS[h % SHIRTS.length], pants: JEANS[(h >> 3) % JEANS.length], clean, height };
}
/** One of the crowd. */
function AnimatedPerson({ npc, showLabel, label }: { npc: LiveNpc; showLabel?: boolean; label?: string }) {
  const looks = useMemo(() => looksOf(npc), [npc]);
  return <Suspense fallback={null}><Citizen looks={looks} now={() => ({ x: npc.pos.x, y: npc.pos.y, z: npc.pos.z, yaw: npc.yaw, speed: npc.mode === "walk" ? npc.speed : 0, mode: npc.mode })}>
    {showLabel && label && <Html center position={[0, 2.1, 0]} style={{ pointerEvents: "none" }} distanceFactor={9} zIndexRange={[5, 0]}><div className="said-aloud">{label}</div></Html>}
  </Citizen></Suspense>;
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
  const cullTimer = useRef(0), wantedIds = useRef<string[]>([]);
  const playerPos = useMemo(() => {
    return project(playerCoords.lat, playerCoords.lng);
  }, [playerCoords]);

  const anchors = useMemo(() => {
    if (npcSpawns?.length) return npcSpawns;
    return fallbackAnchorsFromMap(places, landUse, roads);
  }, [npcSpawns, places, landUse, roads]);

  useEffect(() => {
    clearObstaclesByPrefix('npc_');
    // Whoever is already here stays as they are; only newcomers have to be made.
    const here = new Map(crowdRef.current.map((n) => [n.id, n]));
    crowdRef.current = buildCrowdFromAnchors(anchors, hour, pedestrianDensity,crowdCenter).map((n) => here.get(n.id) ?? n);
    const now = new Set(crowdRef.current.map((n) => n.id)); setVisibleIds((prev) => prev.filter((id) => now.has(id)));
    return ()=>clearObstaclesByPrefix('npc_');
  }, [anchors, hour, pedestrianDensity,crowdCenter]);

  useFrame((_s, delta) => {
    const dt = Math.min(delta, 0.05);
    const crowd = crowdRef.current;
    const pp = playerPos;

    spread(crowd, dt); const walls = kitWalls();
    for (const npc of crowd) {
      const out = walls?.resolve(npc.pos.x, npc.pos.z, 0.32); if (out) { npc.pos.x = out.x; npc.pos.z = out.z; }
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
        if (toHome.lengthSq() > 1.6) {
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
      (window as any).__GTA_NPCS__={people:import.meta.env.DEV?crowd.map(n=>({x:n.pos.x,z:n.pos.z,yaw:n.yaw,kid:!!n.kid,attire:n.profile.attire,mode:n.mode})):undefined,total:crowd.length,walking:crowd.filter(n=>n.mode==='walk').length,visible:crowd.filter(n=>n.pos.distanceTo(pp)<95).length};
      wantedIds.current = crowd.filter((n) => n.pos.distanceTo(pp) < 95).sort((a, b) => a.pos.distanceTo(pp) - b.pos.distanceTo(pp)).map((n) => n.id);
      setVisibleIds((prev) => { const keep = new Set(wantedIds.current), next = prev.filter((id) => keep.has(id)); return next.length === prev.length ? prev : next; });
    }
    // One new person a frame at most, nearest first, so a crowd never arrives as a stutter.
    if (wantedIds.current.length > visibleIds.length) { const id = wantedIds.current.find((q) => !visibleIds.includes(q)); if (id) setVisibleIds((prev) => (prev.includes(id) ? prev : [...prev, id])); }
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
      {visibleIds.map((id) => {
        const npc = byId.get(id) || crowdRef.current.find((n) => n.id === id);
        if (!npc) return null;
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
