import { palmCrownGeometry } from "./palmGeometry";
import { AuthoredBuilding, PipelineReplacement } from "./AuthoredBuilding";
import StreetCorners from "@/we4/StreetCorners";
import StreetLifeLayer from "@/we4/StreetLifeLayer";
import PostFX from "@/we4/PostFX";
import { dressAsphalt } from "@/we4/asphalt";
import StreetKit from "@/we4/StreetKit";
import { getCity, isAuthoredHere } from "@/we4/city";
import { isInWe4Area, onOpenPlot } from "@/we4/area";
import { hasAuthoredBuilding, pipelineAsset } from "@/game/authoredBuildings";
import React, { useEffect, useState, useMemo, useRef } from "react";
import { Canvas, useThree, useFrame } from "@react-three/fiber";
import { WorldLabel as Html } from "@/components/WorldLabel";
import * as THREE from "three";
import { useActionStore } from "@/state/exportStore";
import { GLTFExporter } from "three/examples/jsm/Addons.js";
import { useCarStore } from "@/state/carStore";
import {
  ensurePnagarManifest,
  getPnagarFacadeTexture,
  getPnagarSharedTexture,
  getPnagarLodTexture,
  hasPnagarAssets,
  onPnagarReady,
  PNAGAR_WALL_UV,
} from "@/game/pnagarTextures";
import Car from "./Car";
import Vehicles from "./Vehicles";
import DayNightCycle from "./DayNightCycle";
import { WeatherAtmosphereSystem } from "./WeatherAtmosphereSystem";
import NPCSystem from "./NPCSystem";
import Waypoint from "./Waypoint";
import PoliceChase from "./PoliceChase";
import TrafficSystem from "./TrafficSystem";
import WantedDecay from "./WantedDecay";
import InputFrame from "./InputFrame";
import FpsLimiter from "./FpsLimiter";
import RenderBudget from "./RenderBudget";
import { GamePhysics } from "./GamePhysics";
import { useSettingsStore } from "@/state/settingsStore";
import { useAdminStore } from "@/state/adminStore";
import { GROUND_Y } from "@/game/vehicles";
import { WorldCraftLayer, WorldCraftBootstrap, InteractionSystem } from "@/world";
import { IconicLandmarksLayer } from "@/world/IconicLandmarksLayer";
import { StreetStallsLayer } from "@/world/StreetStallsLayer";
import { GaussianSplatLayer } from "@/world/GaussianSplatLayer";
import { VisualQualityController, useVisualQualityStore } from "@/three/VisualQuality";

import { project, unproject, GEO_BOUNDS } from "@/game/geo";

/** Road layers sit just under the player/vehicle ground plane */
const ROAD_Y = GROUND_Y - 0.05;
const MARKING_Y = GROUND_Y - 0.038;
const CURB_Y = GROUND_Y - 0.01;
const SIDEWALK_Y = GROUND_Y - 0.018;
/** World meters per asphalt/sidewalk texture tile */
const ROAD_TILE_M = 8;
const NO_ROADS: any[] = [];

function roadSurfaceY(roadType: string): number {
  if (["motorway", "trunk", "primary"].includes(roadType)) return ROAD_Y + 0.014;
  if (["secondary", "trunk_link", "motorway_link"].includes(roadType)) return ROAD_Y + 0.01;
  if (roadType === "tertiary") return ROAD_Y + 0.006;
  if (["residential", "living_street", "unclassified"].includes(roadType)) return ROAD_Y + 0.003;
  return ROAD_Y;
}
// Authentic South Bangalore building color palette
const BANGALORE_COLORS = [
  '#F5E6C8', // Cream/ivory wash
  '#EDE0D0', // Off-white plaster
  '#D4A87C', // Terracotta wash
  '#D4845C', // Deep terracotta
  '#EAC4C4', // Light pink wash
  '#C8DCC8', // Pale green wash
  '#D4C490', // Warm ochre
  '#F0EDE8', // Plain white
  '#E8D5B7', // Sand beige
  '#D6C4A8', // Warm stone
  '#C9B8A0', // Khaki plaster
  '#E8C4A0', // Peach wash (common in PNagar)
  '#B8C9A8', // Mint green compound
  '#DEC4A0', // Laterite beige
];

function getBangaloreColor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return BANGALORE_COLORS[Math.abs(h) % BANGALORE_COLORS.length];
}

function createProceduralFacade(color = "#cccccc", type = "residential") {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  // South Bangalore plaster wash
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 256, 256);

  // Damp stain at base (monsoon weathering)
  const g = ctx.createLinearGradient(0, 200, 0, 256);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(40,30,20,0.22)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 200, 256, 56);

  if (type === "commercial" || type === "retail") {
    // Roll-up shutters
    ctx.fillStyle = "#6b7280";
    ctx.fillRect(12, 168, 100, 80);
    ctx.fillRect(144, 168, 100, 80);
    ctx.strokeStyle = "#4b5563";
    ctx.lineWidth = 1;
    for (let y = 172; y < 245; y += 5) {
      ctx.beginPath();
      ctx.moveTo(14, y); ctx.lineTo(110, y); ctx.stroke();
      ctx.moveTo(146, y); ctx.lineTo(242, y); ctx.stroke();
    }
    // Bright Indian signboards
    const signs = [
      { c: "#dc2626", t: "DARSHINI" },
      { c: "#1d4ed8", t: "PROVISIONS" },
      { c: "#047857", t: "MEDICALS" },
      { c: "#b45309", t: "TEA STALL" },
    ];
    const s1 = signs[Math.abs(color.length * 3) % signs.length];
    const s2 = signs[Math.abs(color.length * 7) % signs.length];
    ctx.fillStyle = s1.c;
    ctx.fillRect(10, 140, 104, 26);
    ctx.fillStyle = s2.c;
    ctx.fillRect(142, 140, 104, 26);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "center";
    ctx.fillText(s1.t, 62, 158);
    ctx.fillText(s2.t, 194, 158);
    // Upper grilled windows
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        const wx = 20 + c * 78;
        const wy = 20 + r * 55;
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(wx, wy, 50, 40);
        ctx.strokeStyle = "#94a3b8";
        ctx.strokeRect(wx, wy, 50, 40);
        ctx.strokeStyle = "#334155";
        for (let bx = wx + 8; bx < wx + 48; bx += 8) {
          ctx.beginPath();
          ctx.moveTo(bx, wy); ctx.lineTo(bx, wy + 40); ctx.stroke();
        }
      }
    }
  } else if (type === "apartments") {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        const wx = 18 + c * 80;
        const wy = 12 + r * 60;
        ctx.fillStyle = (r + c) % 2 === 0 ? "#fef3c7" : "#1e293b";
        ctx.fillRect(wx + 10, wy, 50, 36);
        // Balcony slab + railing
        ctx.fillStyle = "#cbd5e1";
        ctx.fillRect(wx, wy + 36, 70, 6);
        ctx.strokeStyle = "#475569";
        for (let bx = wx + 4; bx < wx + 66; bx += 7) {
          ctx.beginPath();
          ctx.moveTo(bx, wy + 36); ctx.lineTo(bx, wy + 48); ctx.stroke();
        }
      }
    }
  } else {
    // Residential house — grilled windows + AC box
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const wx = 22 + c * 78;
        const wy = 18 + r * 70;
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(wx - 3, wy - 3, 60, 52);
        ctx.fillStyle = (r + c) % 2 === 0 ? "#fde68a" : "#0f172a";
        ctx.fillRect(wx, wy, 54, 46);
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1.5;
        for (let bx = wx + 8; bx < wx + 50; bx += 9) {
          ctx.beginPath();
          ctx.moveTo(bx, wy); ctx.lineTo(bx, wy + 46); ctx.stroke();
        }
      }
    }
    // Outdoor AC unit
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(200, 40, 40, 28);
    ctx.strokeStyle = "#64748b";
    ctx.strokeRect(200, 40, 40, 28);
  }

  // Mangalore tile roof stripe at top edge cue
  ctx.fillStyle = "#9a3412";
  ctx.fillRect(0, 0, 256, 8);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Pure asphalt grain — no baked lane paint (paint is separate ribbons). */
function createAsphaltTexture() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#3b3937";
    ctx.fillRect(0, 0, size, size);
    // Aggregate / bitumen noise — dense enough to read from camera distance
    for (let i = 0; i < 22000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const g = 38 + Math.floor(Math.random() * 42);
      ctx.fillStyle = `rgba(${g}, ${g - 1}, ${g - 3}, ${0.2 + Math.random() * 0.5})`;
      ctx.fillRect(x, y, 1 + (Math.random() > 0.65 ? 1 : 0), 1 + (Math.random() > 0.75 ? 1 : 0));
    }
    // Tar patches / resealed strips
    for (let i = 0; i < 5; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      ctx.fillStyle = `rgba(40, 40, 42, ${0.12 + Math.random() * 0.1})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 10 + Math.random() * 32, 5 + Math.random() * 14, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Faint tire wear bands
    for (let lane = 0; lane < 4; lane++) {
      const lx = 60 + lane * 110;
      ctx.fillStyle = "rgba(18, 18, 20, 0.07)";
      ctx.fillRect(lx, 0, 22 + Math.random() * 12, size);
    }
    // Small potholes / aggregate loss
    for (let i = 0; i < 3; i++) {
      const px = 40 + Math.random() * (size - 80);
      const py = 40 + Math.random() * (size - 80);
      ctx.fillStyle = `rgba(32, 32, 34, ${0.15 + Math.random() * 0.12})`;
      ctx.beginPath();
      ctx.ellipse(px, py, 3 + Math.random() * 8, 2 + Math.random() * 6, Math.random(), 0, Math.PI * 2);
      ctx.fill();
    }
    // Light crack lines
    ctx.strokeStyle = "rgba(15, 15, 16, 0.35)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      let cx = Math.random() * size;
      let cy = Math.random() * size;
      ctx.moveTo(cx, cy);
      for (let j = 0; j < 6; j++) {
        cx += (Math.random() - 0.5) * 40;
        cy += (Math.random() - 0.5) * 40;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/** BBMP-style concrete sidewalk tiles */
function createSidewalkTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#9a9a96";
    ctx.fillRect(0, 0, size, size);
    const tile = 32;
    for (let y = 0; y < size; y += tile) {
      for (let x = 0; x < size; x += tile) {
        const shade = 145 + Math.floor(Math.random() * 28);
        ctx.fillStyle = `rgb(${shade}, ${shade - 1}, ${shade - 4})`;
        ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
        // Grout
        ctx.strokeStyle = "rgba(70, 70, 68, 0.55)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, tile - 1, tile - 1);
      }
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(60, 60, 58, ${0.08 + Math.random() * 0.12})`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 2 + Math.random() * 6, 1 + Math.random() * 3);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** Dashed center-line paint (V = along road). */
function createDashedMarkingTexture(hex = "#f2f2f0") {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 128;
  const ctx = canvas.getContext("2d", { alpha: true });
  if (ctx) {
    ctx.clearRect(0, 0, 32, 128);
    ctx.fillStyle = hex;
    // ~half period painted → ~3m dash / 3m gap when tileMeters≈6
    ctx.fillRect(4, 4, 24, 56);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

const facadeTextureCache: Record<string, THREE.CanvasTexture> = {};
let roadTexture: THREE.CanvasTexture | null = null;
let sidewalkTexture: THREE.CanvasTexture | null = null;
let dashWhiteTexture: THREE.CanvasTexture | null = null;
let dashYellowTexture: THREE.CanvasTexture | null = null;

function getProceduralFacadeTexture(color = "#cccccc", type = "residential") {
  // Prefer commercial look for ~35% of residential blocks (Padmanabhanagar mixed streets)
    if (type === "residential") {
      let h = 0;
      for (let i = 0; i < color.length; i++) h = (h * 31 + color.charCodeAt(i)) | 0;
      if (Math.abs(h) % 100 < 35) type = "commercial";
    }
    const cacheKey = `v4_${color}_${type}`;
  if (facadeTextureCache[cacheKey]) {
    return facadeTextureCache[cacheKey];
  }
  const tex = createProceduralFacade(color, type);
  facadeTextureCache[cacheKey] = tex;
  return tex;
}

function configureRoadMap(tex: THREE.Texture) {
  const map = tex.clone();
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 1);
  map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}

function getRoadTexture() {
  // Prefer procedural asphalt: baked atlas embeds a center stripe that tiles wrong on wide ribbons
  if (!roadTexture) {
    roadTexture = createAsphaltTexture();
  }
  return configureRoadMap(roadTexture);
}

function getSidewalkTexture() {
  // Procedural pavers read clearer than the dark baked atlas tile
  if (!sidewalkTexture) sidewalkTexture = createSidewalkTexture();
  return configureRoadMap(sidewalkTexture);
}

function getDashMarkingTexture(yellow: boolean) {
  if (yellow) {
    if (!dashYellowTexture) dashYellowTexture = createDashedMarkingTexture("#e8b923");
    return dashYellowTexture;
  }
  if (!dashWhiteTexture) dashWhiteTexture = createDashedMarkingTexture("#f4f4f2");
  return dashWhiteTexture;
}

/**
 * Road ribbon with distance-based UVs (meters) and clamped miters at sharp bends.
 * UV.x = lateral meters / tileMeters (or 0..1 if uvNormalized), UV.y = distance / tileMeters.
 */
function createRibbonGeometry(
  roadGeometry: any[],
  startOffset: number,
  endOffset: number,
  height: number,
  tileMeters: number = ROAD_TILE_M,
  miterLimit: number = 2.2,
  uvNormalized: boolean = false
) {
  const geom = new THREE.BufferGeometry();
  const vertices: number[] = [];
  const indices: number[] = [];
  const uvs: number[] = [];

  const rawProjected = roadGeometry.map((pt: any) => project(pt.lat, pt.lng));
  const projected: THREE.Vector2[] = [];

  rawProjected.forEach((pt) => {
    if (projected.length === 0 || projected[projected.length - 1].distanceToSquared(pt) > 0.01) {
      projected.push(pt);
    }
  });

  if (projected.length < 2) return geom;

  const perp = (t: THREE.Vector2) => new THREE.Vector2(-t.y, t.x);

  let dist = 0;
  for (let i = 0; i < projected.length; i++) {
    const curr = projected[i];
    let dir: THREE.Vector2;

    if (i === 0) {
      dir = projected[1].clone().sub(curr).normalize();
    } else if (i === projected.length - 1) {
      dir = curr.clone().sub(projected[i - 1]).normalize();
    } else {
      const prevT = curr.clone().sub(projected[i - 1]).normalize();
      const nextT = projected[i + 1].clone().sub(curr).normalize();
      dir = prevT.add(nextT);
      if (dir.lengthSq() < 1e-6) dir = nextT;
      else dir.normalize();
    }

    let miter = perp(dir);
    let miterScale = 1;
    if (i > 0 && i < projected.length - 1) {
      const prevT = curr.clone().sub(projected[i - 1]).normalize();
      const nextT = projected[i + 1].clone().sub(curr).normalize();
      const n1 = perp(prevT);
      const n2 = perp(nextT);
      const m = n1.clone().add(n2);
      if (m.lengthSq() > 1e-6) {
        m.normalize();
        const cos = Math.abs(m.dot(n1));
        miterScale = Math.min(miterLimit, 1 / Math.max(0.25, cos));
        miter = m;
      }
    }

    const left = curr.clone().add(miter.clone().multiplyScalar(startOffset * miterScale));
    const right = curr.clone().add(miter.clone().multiplyScalar(endOffset * miterScale));

    vertices.push(left.x, height, -left.y);
    vertices.push(right.x, height, -right.y);

    const u0 = uvNormalized ? 0 : startOffset / tileMeters;
    const u1 = uvNormalized ? 1 : endOffset / tileMeters;
    const v = dist / tileMeters;
    uvs.push(u0, v, u1, v);

    if (i < projected.length - 1) {
      const vIdx = i * 2;
      indices.push(vIdx, vIdx + 2, vIdx + 1);
      indices.push(vIdx + 1, vIdx + 2, vIdx + 3);
      dist += curr.distanceTo(projected[i + 1]);
    }
  }

  geom.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

function isDevegowdaKadirenahalliCorridor(road: any): boolean {
  const name = (road.name || "").toLowerCase();
  if (name.includes("outer ring") || name.includes("puttalingaiah") || name.includes("100 feet") || name.includes("devegowda")) {
    return true;
  }
  let geom = road.geometry;
  if (typeof geom === "string") {
    try { geom = JSON.parse(geom); } catch { return false; }
  }
  if (!geom || !geom.length) return false;
  // Bounding box between Devegowda Petrol Bunk (12.9175, 77.5555) and Kadirenahalli (12.915, 77.561)
  const inCorridor = geom.some((pt: any) => pt.lat >= 12.914 && pt.lat <= 12.923 && pt.lng >= 77.552 && pt.lng <= 77.564);
  const isMajorType = ["trunk", "primary", "secondary", "trunk_link", "motorway", "motorway_link"].includes(road.road_type);
  return inCorridor && isMajorType;
}

function roadCarriagewayWidth(road: any): number {
  if (["footway", "path", "steps", "cycleway", "pedestrian"].includes(road.road_type)) return Math.min(4, Math.max(0.8, Number(road.width) || 2));
  
  // Devegowda Petrol Bunk to Kadirenahalli arterial corridor is a major wide dual-carriageway (Outer Ring / 100ft road)
  if (isDevegowdaKadirenahalliCorridor(road)) {
    return 22; // full arterial width instead of shrunk 8m
  }

  if (road.width_source && Number(road.width)>0) return Math.min(22, Math.max(2, Number(road.width)));
  const lanes = parseInt(road.lanes, 10);
  if (!isNaN(lanes) && lanes > 0) return Math.min(22, Math.max(3.5, lanes * 3.5));
  const w = parseFloat(road.width);
  if (!isNaN(w) && w > 0) return Math.min(22, Math.max(3.5, w));
  const t = road.road_type || "";
  if (t === "trunk" || t === "motorway") return 18;
  if (t === "primary" || t === "trunk_link" || t === "motorway_link") return 14;
  if (t === "secondary") return 10;
  if (t === "tertiary") return 7.5;
  if (t === "residential" || t === "living_street" || t === "unclassified") return 5.5;
  if (t === "service" || t === "alley") return 3.8;
  if (["footway", "path", "steps", "cycleway", "pedestrian"].includes(t)) return 2.4;
  return 5.5;
}

function roadSidewalkWidth(road: any): number {
  if (road.sidewalk === "no" || road.sidewalk === "none" || road.sidewalk === "unknown") return 0;
  const t = road.road_type || "";
  if (["footway", "path", "steps", "cycleway", "pedestrian", "service", "alley"].includes(t)) return 0;
  if (isDevegowdaKadirenahalliCorridor(road)) {
    return 3.5; // broad pedestrian footpath for Devegowda to Kadirenahalli stretch
  }
  if (t === "primary" || t === "trunk") return 2.6;
  if (t === "secondary") return 2.0;
  if (t === "tertiary") return 1.6;
  return 1.2;
}

function CompoundWall({ geometry, height = 1.5, thickness = 0.25 }: any) {
  const segments = useMemo(() => {
    let geom = geometry;
    if (typeof geom === "string") {
      try { geom = JSON.parse(geom); } catch(e) { return []; }
    }
    if (!geom || geom.length < 2) return [];
    const projected = geom.map((pt: any) => project(pt.lat, pt.lng));
    const list = [];
    for (let i = 0; i < projected.length; i++) {
      const p1 = projected[i];
      const p2 = projected[(i + 1) % projected.length];
      
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.sqrt(dx * dx + dy * dy);
      const angle = Math.atan2(dy, dx);
      const cx = (p1.x + p2.x) / 2;
      const cy = (p1.y + p2.y) / 2;
      
      if (i === 0) continue; // Gate opening
      
      list.push({ cx, cy, len, angle });
    }
    return list;
  }, [geometry]);

  return (
    <group userData={{ exportToGLB: true }}>
      {segments.map((seg, idx) => (
        <mesh
          key={idx}
          position={[seg.cx, height / 2, -seg.cy]}
          rotation={[0, seg.angle, 0]}
          receiveShadow
          castShadow
        >
          <boxGeometry args={[seg.len, height, thickness]} />
          <meshStandardMaterial
            map={getPnagarSharedTexture("compound") || undefined}
            color={getPnagarSharedTexture("compound") ? "#ffffff" : "#c0c0c0"}
            roughness={0.9}
          />
        </mesh>
      ))}
    </group>
  );
}

function BangaloreRoofProps({ buildingId, buildingType, centroid, color }: any) {
  // Use buildingId hash for deterministic procedural generation of props
  const hash = useMemo(() => {
    let h = 0;
    for (let i = 0; i < buildingId.length; i++) {
      h = (h * 31 + buildingId.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
  }, [buildingId]);

  const hasSintex = hash % 10 < 8; // 80% have Sintex tanks
  const hasSolar = hash % 10 >= 3 && hash % 10 < 7; // 40% have solar water heaters
  const hasDish = hash % 10 >= 5; // 50% have satellite dish antennas

  return (
    <group position={[centroid.x, centroid.y, centroid.z]} userData={{ exportToGLB: true }}>
      {/* Staircase Cabin room on roof */}
      {(hash % 2 === 0 || buildingType === "apartments") && (
        <mesh position={[0, 1.5, 0]}>
          <boxGeometry args={[4, 3, 4]} />
          <meshStandardMaterial color={color || "#cccccc"} roughness={0.8} />
        </mesh>
      )}

      {/* Sintex Water Tank */}
      {hasSintex && (
        <group position={[(hash % 3 - 1) * 2, 0.75, (hash % 2 === 0 ? 1 : -1) * 2]}>
          {/* Main tank body */}
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.7, 0.7, 1.5, 12]} />
            <meshStandardMaterial color="#111111" roughness={0.6} />
          </mesh>
          {/* Lid */}
          <mesh position={[0, 0.8, 0]}>
            <cylinderGeometry args={[0.55, 0.55, 0.15, 12]} />
            <meshStandardMaterial color="#111111" roughness={0.4} />
          </mesh>
          {/* Tank ribs (horizontal rings) */}
          <mesh position={[0, 0.3, 0]}>
            <torusGeometry args={[0.71, 0.03, 8, 24]} />
            <meshStandardMaterial color="#111111" />
          </mesh>
          <mesh position={[0, -0.3, 0]}>
            <torusGeometry args={[0.71, 0.03, 8, 24]} />
            <meshStandardMaterial color="#111111" />
          </mesh>
        </group>
      )}

      {/* Tata Play Dish Antenna */}
      {hasDish && (
        <group position={[(hash % 2 === 0 ? -1.5 : 1.5), 0, (hash % 3 === 0 ? -1.5 : 1.5)]} rotation={[0, (hash % 3) * 1.2, 0]}>
          {/* Pole */}
          <mesh position={[0, 0.6, 0]}>
            <cylinderGeometry args={[0.03, 0.03, 1.2, 6]} />
            <meshStandardMaterial color="#7f8c8d" metalness={0.9} />
          </mesh>
          {/* Slanted dish */}
          <mesh position={[0, 1.1, 0.15]} rotation={[0.5, 0, 0]}>
            <cylinderGeometry args={[0.45, 0.45, 0.03, 16]} />
            <meshStandardMaterial color="#bdc3c7" roughness={0.5} />
          </mesh>
          {/* LNB Arm */}
          <mesh position={[0, 0.95, 0.4]} rotation={[-0.4, 0, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 0.5, 6]} />
            <meshStandardMaterial color="#333" />
          </mesh>
        </group>
      )}

      {/* Sloped Mangalore tile chajja / portico awning for residential houses */}
      {buildingType !== "apartments" && (
        <group position={[0, 0.2, -1.8]} rotation={[0.26, 0, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[4.5, 0.12, 1.8]} />
            <meshStandardMaterial color="#9a3412" roughness={0.9} />
          </mesh>
        </group>
      )}

      {/* Clothes drying line / T-pole on terrace (typical Bangalore home) */}
      {(hash % 2 === 1) && (
        <group position={[(hash % 2 === 0 ? -2.2 : 2.2), 0.8, (hash % 3 === 0 ? -1.8 : 1.8)]}>
          <mesh position={[0, 0.8, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 1.6, 6]} />
            <meshStandardMaterial color="#64748b" metalness={0.8} />
          </mesh>
          <mesh position={[0, 1.6, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.02, 0.02, 1.2, 6]} />
            <meshStandardMaterial color="#64748b" metalness={0.8} />
          </mesh>
        </group>
      )}

      {/* Solar Water Heater */}
      {hasSolar && (
        <group position={[(hash % 2 === 0 ? 2 : -2), 0, (hash % 2 === 0 ? -1.5 : 1.5)]} rotation={[0, 1.8, 0]}>
          {/* Tubes (blue array) */}
          <mesh position={[0, 0.4, 0]} rotation={[0.4, 0, 0]} castShadow>
            <boxGeometry args={[1.6, 0.08, 1.2]} />
            <meshStandardMaterial color="#1e3a8a" roughness={0.4} />
          </mesh>
          {/* Hot water cylinder tank */}
          <mesh position={[0, 0.85, -0.45]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.25, 0.25, 1.8, 12]} />
            <meshStandardMaterial color="#f8fafc" metalness={0.7} roughness={0.2} />
          </mesh>
          {/* Support legs */}
          <mesh position={[-0.75, 0.35, 0]} rotation={[0, 0, 0]}>
            <boxGeometry args={[0.05, 0.7, 1.2]} />
            <meshStandardMaterial color="#64748b" metalness={0.8} />
          </mesh>
          <mesh position={[0.75, 0.35, 0]} rotation={[0, 0, 0]}>
            <boxGeometry args={[0.05, 0.7, 1.2]} />
            <meshStandardMaterial color="#64748b" metalness={0.8} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function Building({
  id,
  name,
  nameKn,
  placeName,
  placeType,
  geometry,
  height,
  streetview_image,
  color,
  tags,
  buildingType,
  selected,
  onSelect
}: any) {
  const groupRef = useRef<THREE.Group>(null);

  const shape = useMemo(() => {
    let geom = geometry;
    if (typeof geom === "string") {
      try { geom = JSON.parse(geom); } catch(e) { return null; }
    }
    if (!geom || geom.length < 3) return null;
    const shapePoints = geom.map((pt: any) => project(pt.lat, pt.lng));
    if (!shapePoints[0].equals(shapePoints[shapePoints.length - 1])) {
      shapePoints.push(shapePoints[0]);
    }
    return new THREE.Shape(shapePoints);
  }, [geometry]);

  const extrudeSettings = useMemo(() => ({
    steps: 1,
    depth: Math.max(2.5, Math.min(Number(height) || 6, 200)), // Padmanabhanagar low/mid-rise
    bevelEnabled: false,
    UVGenerator: PNAGAR_WALL_UV,
  }), [height]);

  const buildingTypeCategory = useMemo(() => {
    let t = tags;
    if (typeof t === "string") {
      try { t = JSON.parse(t); } catch(e) {}
    }
    const fromCol = (buildingType || "").toLowerCase();
    if (
      fromCol.includes("shop") ||
      fromCol.includes("commercial") ||
      fromCol.includes("retail") ||
      fromCol.includes("restaurant") ||
      fromCol.includes("fuel") ||
      fromCol.includes("bank") ||
      fromCol.includes("pharmacy") ||
      fromCol.includes("clinic")
    ) {
      return "commercial";
    }
    if (["apartments", "dormitory", "residential_block"].includes(fromCol)) {
      return "apartments";
    }
    if (!t) return fromCol === "apartments" ? "apartments" : "residential";
    const bType = t.building || t.amenity || fromCol || "";
    if (["commercial", "retail", "office", "supermarket", "bank", "hotel", "restaurant", "shop"].includes(bType) || String(bType).startsWith("shop_")) {
      return "commercial";
    }
    if (["apartments", "dormitory", "residential_block"].includes(bType)) {
      return "apartments";
    }
    return "residential";
  }, [tags, buildingType]);

  const [pnagarReady, setPnagarReady] = useState(hasPnagarAssets());
  useEffect(() => {
    ensurePnagarManifest().then((m) => {
      if (m?.assets?.length) setPnagarReady(true);
    });
    return onPnagarReady(() => setPnagarReady(true));
  }, []);

  const wallTexture = useMemo(() => {
    if (pnagarReady) {
      const baked = getPnagarFacadeTexture(id || "default", buildingTypeCategory);
      if (baked) return baked;
    }
    // Procedural fallback only if bake missing
    const facadeColor = getBangaloreColor(id || "default");
    return getProceduralFacadeTexture(facadeColor, buildingTypeCategory);
  }, [id, buildingTypeCategory, pnagarReady]);

  const centroid = useMemo(() => {
    let geom = geometry;
    if (typeof geom === "string") {
      try { geom = JSON.parse(geom); } catch(e) { return new THREE.Vector3(0, 0, 0); }
    }
    if (!geom || geom.length === 0) return new THREE.Vector3(0, 0, 0);
    let xSum = 0;
    let ySum = 0;
    geom.forEach((pt: any) => {
      const proj = project(pt.lat, pt.lng);
      xSum += proj.x;
      ySum += proj.y;
    });
    return new THREE.Vector3(xSum / geom.length, height, -ySum / geom.length);
  }, [geometry, height]);

  if (!shape) return null;

  return (
    <group ref={groupRef}>
      <mesh
        onClick={(e) => {
          if (onSelect) onSelect(id, "building");
          e.stopPropagation();
        }}
        rotation={[-Math.PI / 2, 0, 0]}
        userData={{ exportToGLB: true }}
      >
        <extrudeGeometry args={[shape, extrudeSettings]} />
        <meshStandardMaterial attach="material-0" color={selected ? "#3399ff" : "#b5b0a5"} roughness={0.95} />
        <meshStandardMaterial
          attach="material-1"
          map={wallTexture}
          color={selected ? "#3399ff" : "#ffffff"}
          roughness={0.88}
        />
      </mesh>
      {/* South Bangalore roof clutter (sparse — FPS) */}
      {(() => {
        let h = 0;
        const sid = id || "b";
        for (let i = 0; i < sid.length; i++) h = (h * 31 + sid.charCodeAt(i)) | 0;
        // 75% of houses have characteristic Bangalore rooftop mumty, water tanks, chajjas, dishes
        if (Math.abs(h) % 4 === 0) return null;
        return (
          <BangaloreRoofProps
            buildingId={sid}
            buildingType={buildingTypeCategory}
            centroid={centroid}
            color={getBangaloreColor(sid)}
          />
        );
      })()}
    </group>
  );
}

function RoadMesh({ road, roadMaterial, curbMaterial, sidewalkMaterial, edgeMaterial, centerDashMaterial, centerDashYellowMaterial }: any) {
  const geomData = useMemo(() => {
    let geom = road.geometry;
    if (typeof geom === "string") {
      try { geom = JSON.parse(geom); } catch(e) { return null; }
    }
    if (!geom || geom.length < 2) return null;

    const width = roadCarriagewayWidth(road);
    const walkW = roadSidewalkWidth(road);
    const curb = 0.2;
    const half = width / 2;
    const t = road.road_type || "";
    const y = roadSurfaceY(t);
    const markY = y + 0.012;
    const curbY = y + 0.045;
    const walkY = y + 0.032;
    const isPath = walkW === 0 && ["footway", "path", "steps", "cycleway", "pedestrian"].includes(t);
    const isMajor = ["primary", "trunk", "secondary", "motorway", "trunk_link", "motorway_link"].includes(t);
    const isArterial = ["primary", "trunk", "motorway"].includes(t);
    // Arterials only — keeps residential junctions clean
    const showCenter = isArterial && width >= 7;
    const showEdges = isArterial && width >= 8;
    const edgeInset = half - 0.18;
    const markHalf = 0.055;
    const pad = walkW + curb + 0.5;

    return {
      underlayGeom: !isPath ? createRibbonGeometry(geom, -half - pad, half + pad, y - 0.028) : null,
      roadGeom: createRibbonGeometry(geom, -half, half, y),
      curbLeftGeom: walkW > 0 ? createRibbonGeometry(geom, half, half + curb, curbY) : null,
      curbRightGeom: walkW > 0 ? createRibbonGeometry(geom, -half - curb, -half, curbY) : null,
      walkLeftGeom: walkW > 0 ? createRibbonGeometry(geom, half + curb, half + curb + walkW, walkY) : null,
      walkRightGeom: walkW > 0 ? createRibbonGeometry(geom, -half - curb - walkW, -half - curb, walkY) : null,
      edgeLeftGeom: showEdges ? createRibbonGeometry(geom, edgeInset - markHalf, edgeInset + markHalf, markY, 8, 2.2, true) : null,
      edgeRightGeom: showEdges ? createRibbonGeometry(geom, -edgeInset - markHalf, -edgeInset + markHalf, markY, 8, 2.2, true) : null,
      centerGeom: showCenter ? createRibbonGeometry(geom, -markHalf, markHalf, markY, 6, 2.2, true) : null,
      isMajor,
      isPath,
    };
  }, [road]);

  if (!geomData) return null;

  return (
    <group userData={{ exportToGLB: true }}>
      {geomData.underlayGeom && (
        <mesh geometry={geomData.underlayGeom} receiveShadow>
          <meshStandardMaterial color="#2c2c2e" roughness={1} side={THREE.DoubleSide} />
        </mesh>
      )}
      <mesh geometry={geomData.roadGeom} material={geomData.isPath ? undefined : roadMaterial} receiveShadow>
        {geomData.isPath && (
          <meshStandardMaterial color="#6e7278" roughness={0.95} side={THREE.DoubleSide} />
        )}
      </mesh>
      {geomData.curbLeftGeom && <mesh geometry={geomData.curbLeftGeom} material={curbMaterial} receiveShadow />}
      {geomData.curbRightGeom && <mesh geometry={geomData.curbRightGeom} material={curbMaterial} receiveShadow />}
      {geomData.walkLeftGeom && <mesh geometry={geomData.walkLeftGeom} material={sidewalkMaterial} receiveShadow />}
      {geomData.walkRightGeom && <mesh geometry={geomData.walkRightGeom} material={sidewalkMaterial} receiveShadow />}
      {geomData.edgeLeftGeom && <mesh geometry={geomData.edgeLeftGeom} material={edgeMaterial} />}
      {geomData.edgeRightGeom && <mesh geometry={geomData.edgeRightGeom} material={edgeMaterial} />}
      {geomData.centerGeom && (
        <mesh
          geometry={geomData.centerGeom}
          material={geomData.isMajor ? centerDashYellowMaterial : centerDashMaterial}
        />
      )}
    </group>
  );
}

function makeRoadMaterials() {
  const asphalt = getRoadTexture();
  const walk = getSidewalkTexture();
  const dashW = getDashMarkingTexture(false);
  const dashY = getDashMarkingTexture(true);
  return {
    roadMaterial: dressAsphalt(ROAD_TILE_M, {
      color: "#e8e8e8",
      map: asphalt,
      roughness: 0.94,
      metalness: 0,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    curbMaterial: new THREE.MeshStandardMaterial({
      color: "#5c5c58",
      roughness: 0.9,
      side: THREE.DoubleSide,
    }),
    sidewalkMaterial: new THREE.MeshStandardMaterial({
      color: "#ecece8",
      map: walk,
      roughness: 0.88,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    edgeMaterial: new THREE.MeshStandardMaterial({
      color: "#e6e6e2",
      roughness: 0.8,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
    centerDashMaterial: new THREE.MeshStandardMaterial({
      color: "#f2f2f0",
      map: dashW,
      transparent: true,
      opacity: 0.9,
      alphaTest: 0.2,
      roughness: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
    centerDashYellowMaterial: new THREE.MeshStandardMaterial({
      color: "#f0d060",
      map: dashY,
      transparent: true,
      opacity: 0.92,
      alphaTest: 0.2,
      roughness: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
  };
}

function Roads({ roads, playerRef }: { roads: any[]; playerRef: React.RefObject<THREE.Group> }) {
  const mats = useMemo(() => makeRoadMaterials(), []);

  return (
    <>
      {roads.map((road) => (
        <RoadMesh
          key={road.id}
          road={road}
          {...mats}
          playerRef={playerRef}
        />
      ))}
    </>
  );
}

function UtilityPolesForRoad({ road }: any) {
  const data = useMemo(() => {
    let geom = road.geometry;
    if (typeof geom === "string") {
      try { geom = JSON.parse(geom); } catch(e) { return null; }
    }
    if (!geom || geom.length < 2) return null;
    const projected = geom.map((pt: any) => project(pt.lat, pt.lng));
    const width = roadCarriagewayWidth(road) + roadSidewalkWidth(road) * 2;
    
    const polesList: any[] = [];
    let distanceSinceLastPole = 0; 
    for (let i = 0; i < projected.length - 1; i++) {
      const p1 = projected[i];
      const p2 = projected[i + 1];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.sqrt(dx * dx + dy * dy);
      
      distanceSinceLastPole += len;
      if (distanceSinceLastPole >= 45) {
        distanceSinceLastPole = 0;
        const tangent = new THREE.Vector2(dx, dy).normalize();
        const normal = new THREE.Vector2(-tangent.y, tangent.x);
        const offsetDist = width / 2 + 0.3;
        const pos = p1.clone().add(normal.multiplyScalar(offsetDist));
        
        polesList.push({
          x: pos.x,
          z: -pos.y,
          angle: Math.atan2(dy, dx)
        });
      }
    }

    const wiresList: any[] = [];
    for (let i = 0; i < polesList.length - 1; i++) {
      const p1 = polesList[i];
      const p2 = polesList[i + 1];
      const points = [];
      const segments = 8;
      for (let s = 0; s <= segments; s++) {
        const t = s / segments;
        const x = p1.x + (p2.x - p1.x) * t;
        const z = p1.z + (p2.z - p1.z) * t;
        const sag = Math.sin(t * Math.PI) * 1.2; 
        points.push(new THREE.Vector3(x, 7.5 - sag, z));
      }
      wiresList.push(points);
    }

    const midPoint = projected[Math.floor(projected.length / 2)];

    return { polesList, wiresList, midPoint };
  }, [road]);

  if (!data) return null;

  return (
    <group userData={{ exportToGLB: true }}>
      {data.polesList.map((pole, idx) => (
        <PoleWithLight key={idx} pole={pole} />
      ))}
      {data.wiresList.map((wirePoints, idx) => {
        const geom = new THREE.BufferGeometry().setFromPoints(wirePoints);
        const mat = new THREE.LineBasicMaterial({ color: "#111111" });
        return <primitive key={idx} object={new THREE.Line(geom, mat)} />;
      })}
    </group>
  );
}

function PoleWithLight({ pole }: { pole: any }) {
  const on = useAdminStore((s) => s.streetLightsOn);
  const timeOfDay = useAdminStore((s) => s.timeOfDay);
  const lit = on || timeOfDay === "night" || timeOfDay === "sunset";

  return (
    <group position={[pole.x, 0, pole.z]} rotation={[0, pole.angle, 0]}>
      {/* Concrete post */}
      <mesh position={[0, 4, 0]}>
        <cylinderGeometry args={[0.09, 0.14, 8, 8]} />
        <meshStandardMaterial color="#555555" roughness={0.9} />
      </mesh>
      {/* Upper cross arm for electric wires */}
      <mesh position={[0, 7.5, 0]}>
        <boxGeometry args={[1.5, 0.12, 0.12]} />
        <meshStandardMaterial color="#333333" />
      </mesh>
      {/* Transformer box */}
      <mesh position={[0, 5, 0]}>
        <boxGeometry args={[0.3, 0.5, 0.3]} />
        <meshStandardMaterial color="#222222" />
      </mesh>
      {/* Street light luminaire arm angling over the road */}
      <mesh position={[0.7, 6.4, 0]} rotation={[0, 0, -0.3]}>
        <cylinderGeometry args={[0.04, 0.04, 1.5, 6]} />
        <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.3} />
      </mesh>
      {/* Street light fixture */}
      <mesh position={[1.4, 6.15, 0]}>
        <boxGeometry args={[0.5, 0.12, 0.28]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      {/* Yellow/amber glowing bulb */}
      <mesh position={[1.4, 6.08, 0]}>
        <sphereGeometry args={[0.16, 12, 12]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive="#fbbf24"
          emissiveIntensity={lit ? 2.5 : 0.05}
        />
      </mesh>
      {/* Actual road illumination light */}
      {lit && (
        <pointLight
          position={[1.4, 5.8, 0]}
          intensity={1.8}
          distance={28}
          decay={2}
          color="#fed7aa"
        />
      )}
    </group>
  );
}

function UtilityPoles({ roads }: { roads: any[]; playerRef: React.RefObject<THREE.Group> }) {
  return (
    <>
      {roads.map(road => (
        <UtilityPolesForRoad key={road.id} road={road} />
      ))}
    </>
  );
}

function TreeModel({ lat, lng }: any) {
  const pos = project(lat, lng);
  const isCoconut = useMemo(() => Math.random() > 0.5, [lat, lng]);
  
  if (isCoconut) {
    return (
      <group position={[pos.x, 0, -pos.y]} userData={{ exportToGLB: true }}>
        <mesh position={[0, 4, 0]}>
          <cylinderGeometry args={[0.1, 0.22, 8, 6]} />
          <meshStandardMaterial color="#8a6d4d" roughness={0.9} />
        </mesh>
        <group position={[0, 8, 0]}>
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <mesh
               key={idx}
               rotation={[0.3, (idx * Math.PI) / 3, 0.1]}
               position={[0, 0, 0]}
            >
              <boxGeometry args={[3, 0.05, 0.6]} />
              <meshStandardMaterial color="#2d7e35" roughness={0.8} />
            </mesh>
          ))}
        </group>
      </group>
    );
  }

  return (
    <group position={[pos.x, 0, -pos.y]} userData={{ exportToGLB: true }}>
      <mesh position={[0, 2.5, 0]}>
        <cylinderGeometry args={[0.2, 0.35, 5, 8]} />
        <meshStandardMaterial color="#4a3b2b" roughness={0.9} />
      </mesh>
      <mesh position={[0, 6, 0]}>
        <sphereGeometry args={[2.5, 8, 8]} />
        <meshStandardMaterial color="#1c5520" roughness={0.8} />
      </mesh>
    </group>
  );
}

function InstancedTrees({ trees }: { trees: any[] }) {
  const palmCrown=useMemo(palmCrownGeometry,[]);
  useEffect(()=>()=>palmCrown.dispose(),[palmCrown]);
  const coconutTrunksRef = useRef<THREE.InstancedMesh>(null);
  const coconutLeavesRef = useRef<THREE.InstancedMesh>(null);
  const regularTrunksRef = useRef<THREE.InstancedMesh>(null);
  const regularLeavesRef = useRef<THREE.InstancedMesh>(null);

  const coconutTrees = useMemo(() => {
    return trees.filter((t) => (Math.floor(t.lat * 100000) + Math.floor(t.lng * 100000)) % 2 === 0);
  }, [trees]);

  const regularTrees = useMemo(() => {
    return trees.filter((t) => (Math.floor(t.lat * 100000) + Math.floor(t.lng * 100000)) % 2 !== 0);
  }, [trees]);

  useEffect(() => {
    const tempObject = new THREE.Object3D();

    // 1. Coconut Trunks
    if (coconutTrunksRef.current && coconutTrees.length > 0) {
      coconutTrees.forEach((t, idx) => {
        const pos = project(t.lat, t.lng);
        tempObject.position.set(pos.x, 4, -pos.y);
        tempObject.rotation.set(0, 0, 0);
        tempObject.scale.set(1, 1, 1);
        tempObject.updateMatrix();
        coconutTrunksRef.current!.setMatrixAt(idx, tempObject.matrix);
      });
      coconutTrunksRef.current.instanceMatrix.needsUpdate = true;
    }

    // 2. Coconut Leaves
    if (coconutLeavesRef.current && coconutTrees.length > 0) {
      coconutTrees.forEach((t, idx) => {
        const pos = project(t.lat, t.lng);
        tempObject.position.set(pos.x, 8, -pos.y);
        tempObject.rotation.set(0, 0, 0);
        tempObject.scale.set(1, 1, 1);
        tempObject.updateMatrix();
        coconutLeavesRef.current!.setMatrixAt(idx, tempObject.matrix);
      });
      coconutLeavesRef.current.instanceMatrix.needsUpdate = true;
    }

    // 3. Regular Trunks
    if (regularTrunksRef.current && regularTrees.length > 0) {
      regularTrees.forEach((t, idx) => {
        const pos = project(t.lat, t.lng);
        tempObject.position.set(pos.x, 2.5, -pos.y);
        tempObject.rotation.set(0, 0, 0);
        tempObject.scale.set(1, 1, 1);
        tempObject.updateMatrix();
        regularTrunksRef.current!.setMatrixAt(idx, tempObject.matrix);
      });
      regularTrunksRef.current.instanceMatrix.needsUpdate = true;
    }

    // 4. Regular Leaves
    if (regularLeavesRef.current && regularTrees.length > 0) {
      regularTrees.forEach((t, idx) => {
        const pos = project(t.lat, t.lng);
        // Broad, varied street-tree crowns instead of identical green balls.
        // Keep the existing mapped positions and the single instanced draw.
        const variation = Math.abs(Math.sin(t.lat * 127.1 + t.lng * 311.7));
        tempObject.position.set(pos.x, 5.8 + variation * 0.6, -pos.y);
        tempObject.rotation.set(0, variation * Math.PI, 0);
        tempObject.scale.set(1.25 + variation * 0.45, 0.8 + variation * 0.2, 1.15 + variation * 0.35);
        tempObject.updateMatrix();
        regularLeavesRef.current!.setMatrixAt(idx, tempObject.matrix);
      });
      regularLeavesRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [coconutTrees, regularTrees]);

  return (
    <>
      {coconutTrees.length > 0 && (
        <>
          <instancedMesh ref={coconutTrunksRef} args={[null as any, null as any, coconutTrees.length]} castShadow receiveShadow>
            <cylinderGeometry args={[0.1, 0.22, 8, 6]} />
            <meshStandardMaterial color="#8a6d4d" roughness={0.9} />
          </instancedMesh>
          <instancedMesh ref={coconutLeavesRef} args={[null as any, null as any, coconutTrees.length]} castShadow receiveShadow>
            <primitive object={palmCrown} attach="geometry"/>
            <meshStandardMaterial color="#496e35" roughness={0.88} side={THREE.DoubleSide} />
          </instancedMesh>
        </>
      )}

      {regularTrees.length > 0 && (
        <>
          <instancedMesh ref={regularTrunksRef} args={[null as any, null as any, regularTrees.length]} castShadow receiveShadow>
            <cylinderGeometry args={[0.2, 0.35, 5, 8]} />
            <meshStandardMaterial color="#4a3b2b" roughness={0.9} />
          </instancedMesh>
          <instancedMesh ref={regularLeavesRef} args={[null as any, null as any, regularTrees.length]} castShadow receiveShadow>
            <sphereGeometry args={[2.5, 8, 8]} />
            <meshStandardMaterial color="#426936" roughness={0.95} />
          </instancedMesh>
        </>
      )}
    </>
  );
}

function Terrain({ elevation }: { elevation: any[] }) {
  const { geometry } = useMemo(() => {
    const sw = project(GEO_BOUNDS.south, GEO_BOUNDS.west);
    const ne = project(GEO_BOUNDS.north, GEO_BOUNDS.east);
    // Keep terrain below the planar roads until roads and colliders share relief.
    return { geometry: new THREE.PlaneGeometry(ne.x - sw.x, ne.y - sw.y) };
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <>
      {/* Base fill so gaps never punch through to sky */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, ROAD_Y - 0.28, 0]} receiveShadow={false}>
        <planeGeometry args={[3200, 3200]} />
        <meshStandardMaterial color="#918d7e" roughness={1} />
      </mesh>
    <mesh 
      geometry={geometry} 
      rotation={[-Math.PI / 2, 0, 0]} 
      position={[0, ROAD_Y - 0.2, 0]}
      receiveShadow={false}
      userData={{ exportToGLB: true }}
    >
      <meshStandardMaterial 
        color="#aaa596"
        roughness={0.97}
        flatShading={false}
      />
    </mesh>
    </>
  );
}


export function Export() {
  const { scene } = useThree();
  const action = useActionStore((state) => state.action);
  const setAction = useActionStore((state) => state.setAction);

  useEffect(() => {
    if (action) {
      setAction(false);
      const exporter = new GLTFExporter();
      exporter.parse(
        scene,
        (gltf) => {
          const output = JSON.stringify(gltf, null, 2);
          const blob = new Blob([output], { type: "text/plain" });
          if (typeof window !== "undefined") {
            const link = document.createElement("a");
            link.style.display = "none";
            document.body.appendChild(link);
            link.href = URL.createObjectURL(blob);
            link.download = "padmanabhnagar_gta.glb";
            link.click();
            document.body.removeChild(link);
          }
        },
        (error) => console.error("Export failed", error),
        { binary: true }
      );
    }
  }, [action, setAction, scene]);

  return null;
}

// Performance-optimized merged buildings — textured walls (Padmanabhanagar atlas)
function MergedBuildings({ buildings }: { buildings: any[]; selectedId?: string; onSelect?: any }) {
  const [pnagarReady, setPnagarReady] = useState(hasPnagarAssets());
  useEffect(() => onPnagarReady(() => setPnagarReady(true)), []);

  const mergedGeometry = useMemo(() => {
    const allVertices: number[] = [];
    const allIndices: number[] = [];
    const allColors: number[] = [];
    const allUvs: number[] = [];
    let indexOffset = 0;

    const colorCache: Record<string, [number, number, number]> = {};
    function hexToRgb(hex: string): [number, number, number] {
      if (colorCache[hex]) return colorCache[hex];
      const h = hex.replace("#", "");
      const r = parseInt(h.substring(0, 2), 16) / 255;
      const g = parseInt(h.substring(2, 4), 16) / 255;
      const b = parseInt(h.substring(4, 6), 16) / 255;
      colorCache[hex] = [r, g, b];
      return [r, g, b];
    }

    for (const bld of buildings) {
      try {
        let geom = bld.geometry;
        if (typeof geom === "string") geom = JSON.parse(geom);
        if (!geom || geom.length < 3) continue;
        const h = Math.max(2.5, Math.min(Number(bld.height) || 6, 200));
        const color = getBangaloreColor(String(bld.id || bld.color || "x"));
        const [cr, cg, cb] = hexToRgb(color);
        const pts = geom.map((pt: any) => project(pt.lat, pt.lng));

        for (let i = 0; i < pts.length - 1; i++) {
          const p1 = pts[i];
          const p2 = pts[i + 1];
          const v0 = [p1.x, 0, -p1.y];
          const v1 = [p2.x, 0, -p2.y];
          const v2 = [p2.x, h, -p2.y];
          const v3 = [p1.x, h, -p1.y];
          const vi = indexOffset;
          allVertices.push(...v0, ...v1, ...v2, ...v3);
          allColors.push(cr, cg, cb, cr, cg, cb, cr, cg, cb, cr, cg, cb);
          // Full facade UV per wall face (matches baked ClampToEdge textures)
          allUvs.push(0, 0, 1, 0, 1, 1, 0, 1);
          allIndices.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3);
          indexOffset += 4;
        }

        const cx = pts.reduce((s: number, p: THREE.Vector2) => s + p.x, 0) / pts.length;
        const cy = pts.reduce((s: number, p: THREE.Vector2) => s + p.y, 0) / pts.length;
        const roofCenterIdx = indexOffset;
        const rc = Math.min(1, cr * 0.55);
        const gc = Math.min(1, cg * 0.4);
        const bc = Math.min(1, cb * 0.35);
        allVertices.push(cx, h, -cy);
        allColors.push(rc, gc, bc);
        allUvs.push(0.5, 0.5);
        indexOffset++;

        for (let i = 0; i < pts.length - 1; i++) {
          const pi = indexOffset;
          allVertices.push(pts[i].x, h, -pts[i].y);
          allColors.push(rc, gc, bc);
          allUvs.push(0, 0);
          indexOffset++;

          const pni = indexOffset;
          allVertices.push(pts[i + 1].x, h, -pts[i + 1].y);
          allColors.push(rc, gc, bc);
          allUvs.push(1, 0);
          indexOffset++;

          allIndices.push(roofCenterIdx, pi, pni);
        }
      } catch {
        // skip malformed
      }
    }

    const geomResult = new THREE.BufferGeometry();
    geomResult.setAttribute("position", new THREE.Float32BufferAttribute(allVertices, 3));
    geomResult.setIndex(allIndices);
    geomResult.setAttribute("color", new THREE.Float32BufferAttribute(allColors, 3));
    geomResult.setAttribute("uv", new THREE.Float32BufferAttribute(allUvs, 2));
    geomResult.computeVertexNormals();
    return geomResult;
  }, [buildings]);

  const map = pnagarReady ? getPnagarLodTexture() : null;

  return (
    <mesh geometry={mergedGeometry} receiveShadow={false} castShadow={false}>
      <meshStandardMaterial
        map={map || undefined}
        vertexColors={!map}
        roughness={0.9}
        metalness={0.02}
        color="#ffffff"
      />
    </mesh>
  );
}

// Traffic signal 3D model
function TrafficSignal({ lat, lng }: { lat: number; lng: number }) {
  const pos = project(lat, lng);
  return (
    <group position={[pos.x, 0, -pos.y]}>
      {/* Pole */}
      <mesh position={[0, 2.5, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 5]} />
        <meshStandardMaterial color="#374151" metalness={0.8} />
      </mesh>
      {/* Signal box */}
      <mesh position={[0, 4.5, 0]}>
        <boxGeometry args={[0.4, 1.2, 0.3]} />
        <meshStandardMaterial color="#1f2937" />
      </mesh>
      {/* Red light */}
      <mesh position={[0, 4.9, 0.16]}>
        <circleGeometry args={[0.12]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.8} />
      </mesh>
      {/* Yellow light */}
      <mesh position={[0, 4.5, 0.16]}>
        <circleGeometry args={[0.12]} />
        <meshStandardMaterial color="#eab308" emissive="#eab308" emissiveIntensity={0.4} />
      </mesh>
      {/* Green light */}
      <mesh position={[0, 4.1, 0.16]}>
        <circleGeometry args={[0.12]} />
        <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.3} />
      </mesh>
    </group>
  );
}

// Bus stop shelter — positioned on sidewalk with authentic BMTC styling
function BusStop({ lat, lng, offset = [0, 0] }: { lat: number; lng: number; offset?: [number, number] }) {
  const pos = project(lat, lng);
  const posX = pos.x + (offset[0] || 0);
  const posZ = -pos.y + (offset[1] || 0);
  return (
    <group position={[posX, 0, posZ]}>
      {/* Concrete shelter base / footpath platform */}
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[4.2, 0.2, 2.4]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
      </mesh>
      {/* Blue arched / slanted BMTC bus shelter roof */}
      <mesh position={[0, 2.85, -0.2]} rotation={[0.08, 0, 0]} castShadow>
        <boxGeometry args={[3.8, 0.12, 2.0]} />
        <meshStandardMaterial color="#1d4ed8" metalness={0.5} roughness={0.4} />
      </mesh>
      {/* Back advertising / glass panel */}
      <mesh position={[0, 1.45, -0.95]}>
        <boxGeometry args={[3.6, 2.6, 0.06]} />
        <meshStandardMaterial color="#60a5fa" opacity={0.6} transparent roughness={0.2} />
      </mesh>
      {/* BMTC bus stop signboard plate */}
      <mesh position={[0, 2.55, -0.9]}>
        <boxGeometry args={[3.2, 0.45, 0.08]} />
        <meshStandardMaterial color="#ef4444" roughness={0.6} />
      </mesh>
      {/* Tubular support poles */}
      <mesh position={[-1.7, 1.4, 0.7]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 2.7, 8]} />
        <meshStandardMaterial color="#334155" metalness={0.9} roughness={0.3} />
      </mesh>
      <mesh position={[1.7, 1.4, 0.7]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 2.7, 8]} />
        <meshStandardMaterial color="#334155" metalness={0.9} roughness={0.3} />
      </mesh>
      {/* Waiting bench */}
      <mesh position={[0, 0.55, -0.45]} castShadow>
        <boxGeometry args={[3.0, 0.1, 0.45]} />
        <meshStandardMaterial color="#b45309" roughness={0.8} />
      </mesh>
    </group>
  );
}

// Street lamp — positioned on footpath kerb
function StreetLamp({ lat, lng, offset = [0, 0] }: { lat: number; lng: number; offset?: [number, number] }) {
  const pos = project(lat, lng);
  const posX = pos.x + (offset[0] || 0);
  const posZ = -pos.y + (offset[1] || 0);
  const on = useAdminStore((s) => s.streetLightsOn);
  const timeOfDay = useAdminStore((s) => s.timeOfDay);
  const lit = on || timeOfDay === "night" || timeOfDay === "sunset";
  return (
    <group position={[posX, 0, posZ]}>
      {/* Foundation pedestal */}
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.2, 0.25, 0.4, 8]} />
        <meshStandardMaterial color="#64748b" roughness={0.9} />
      </mesh>
      {/* Vertical pole */}
      <mesh position={[0, 3.2, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.09, 6.4, 8]} />
        <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.3} />
      </mesh>
      {/* Overhanging arm extending slightly towards road */}
      <mesh position={[0.6, 6.2, 0]} rotation={[0, 0, -0.35]}>
        <cylinderGeometry args={[0.04, 0.04, 1.4, 8]} />
        <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.3} />
      </mesh>
      {/* Luminaire head */}
      <mesh position={[1.2, 5.9, 0]}>
        <boxGeometry args={[0.45, 0.12, 0.25]} />
        <meshStandardMaterial color="#334155" />
      </mesh>
      <mesh position={[1.2, 5.82, 0]}>
        <sphereGeometry args={[0.18, 12, 12]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive="#fbbf24"
          emissiveIntensity={lit ? 3.0 : 0.05}
        />
      </mesh>
      {lit && (
        <pointLight
          position={[1.2, 5.6, 0]}
          intensity={2.2}
          distance={32}
          decay={2}
          color="#ffd27a"
        />
      )}
    </group>
  );
}

// Land-use / park / water polygons from OSM (MapLibre landuse + water layers)
let grassTexture: THREE.CanvasTexture | null = null;
/** Worn playground grass: dusty olive with bare earth showing through. One tile covers 9 m. */
function getGrassTexture() {
  if (grassTexture) return grassTexture;
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const x = c.getContext("2d")!; x.fillStyle = "#5d5f35"; x.fillRect(0, 0, 512, 512);
  const spot = (px: number, py: number, r: number, color: string) => {
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
      if (px + ox + r < 0 || px + ox - r > 512 || py + oy + r < 0 || py + oy - r > 512) continue;
      const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r); g.addColorStop(0, color); g.addColorStop(1, color.replace(/[\d.]+\)$/, "0)")); x.fillStyle = g; x.fillRect(px + ox - r, py + oy - r, r * 2, r * 2);
    }
  };
  for (let i = 0; i < 46; i++) spot(Math.random() * 512, Math.random() * 512, 25 + Math.random() * 60, i % 2 ? "rgba(132,108,72,0.42)" : "rgba(58,72,34,0.45)");
  for (let i = 0; i < 15000; i++) { x.fillStyle = `hsla(${52 + Math.random() * 34}, ${20 + Math.random() * 22}%, ${18 + Math.random() * 28}%, .5)`; x.fillRect(Math.random() * 512, Math.random() * 512, 1.3, 2.5 + Math.random() * 3); }
  grassTexture = new THREE.CanvasTexture(c); grassTexture.colorSpace = THREE.SRGBColorSpace; grassTexture.wrapS = grassTexture.wrapT = THREE.RepeatWrapping; grassTexture.repeat.set(1 / 9, 1 / 9); grassTexture.anisotropy = 8;
  return grassTexture;
}

function LandUseMesh({ zone }: { zone: any }) {
  const mesh = useMemo(() => {
    let geom = zone.geometry;
    if (typeof geom === "string") {
      try { geom = JSON.parse(geom); } catch { return null; }
    }
    if (!geom || geom.length < 3) return null;
    const pts = geom.map((pt: any) => project(pt.lat, pt.lng));
    if (!pts[0].equals(pts[pts.length - 1])) pts.push(pts[0].clone());
    const shape = new THREE.Shape(pts);
    const g = new THREE.ShapeGeometry(shape);
    // Flip to XZ ground plane
    g.rotateX(-Math.PI / 2);
    return g;
  }, [zone.geometry]);

  if (!mesh) return null;
  const t = (zone.use_type || "").toLowerCase();
  // Skip paved / building landuse — those z-fight with roads and look like white slabs
  const paint =
    t === "water" || t.includes("water") ||
    t === "park" || t === "garden" || t === "playground" || t === "pitch" ||
    t === "forest" || t === "wood" || t === "orchard" ||
    t === "grass" || t === "meadow" || t === "village_green" || t === "recreation_ground" ||
    t === "scrub" || t === "cemetery";
  if (!paint) return null;

  const color =
    t === "water" || t.includes("water") ? "#3b82c4" :
    t === "park" || t === "garden" || t === "playground" || t === "pitch" ? "#3d8b4f" :
    t === "forest" || t === "wood" || t === "orchard" ? "#2f6b3a" :
    t === "scrub" ? "#6b8f5a" :
    "#5a9e5a";
  const green = !(t === "water" || t.includes("water"));
  const y = t === "water" || t.includes("water") ? ROAD_Y - 0.06 : ROAD_Y - 0.006;

  return (
    <mesh geometry={mesh} position={[0, y, 0]} receiveShadow={false}>
      <meshStandardMaterial
        color={green ? "#ffffff" : color}
        map={green ? getGrassTexture() : null}
        roughness={t === "water" || t.includes("water") ? 0.25 : 0.95}
        metalness={t === "water" || t.includes("water") ? 0.15 : 0}
        transparent={t === "water" || t.includes("water")}
        opacity={t === "water" || t.includes("water") ? 0.85 : 1}
        side={THREE.DoubleSide}
        depthWrite={!(t === "water" || t.includes("water"))}
      />
    </mesh>
  );
}

function BarrierWall({ infra }: { infra: any }) {
  const props = useMemo(() => {
    let p = infra.properties;
    if (typeof p === "string") {
      try { p = JSON.parse(p); } catch { return null; }
    }
    return p;
  }, [infra.properties]);
  if (!props?.geometry) return null;
  return <CompoundWall geometry={props.geometry} height={props.height || 1.6} thickness={0.22} />;
}

// Building signboard for places with Google Places data — only near the player
function BuildingSignboard({ lat, lng, name, nameKn, type }: { lat: number; lng: number; name: string; nameKn?: string; type: string }) {
  const pos = project(lat, lng);
  const playerCoords = useCarStore((s) => s.playerCoords);
  const dLat = Math.abs(playerCoords.lat - lat);
  const dLng = Math.abs(playerCoords.lng - lng);
  // ~80–90m at Padmanabhanagar latitudes
  if (dLat > 0.0008 || dLng > 0.0008) return null;

  const bgColor = type?.includes('restaurant') ? '#dc2626' :
                  type?.includes('temple') || type?.includes('worship') ? '#f59e0b' :
                  type?.includes('hospital') || type?.includes('clinic') ? '#22c55e' :
                  type?.includes('school') ? '#3b82f6' :
                  type?.includes('bank') || type?.includes('atm') ? '#6366f1' :
                  '#0ea5e9';
  return (
    <group position={[pos.x, 0, -pos.y]}>
      <Html center position={[0, 6, 0]} style={{ pointerEvents: 'none' }} distanceFactor={40} occlude={false}>
        <div style={{
          background: bgColor,
          color: 'white',
          padding: '3px 8px',
          borderRadius: '4px',
          fontFamily: 'system-ui, sans-serif',
          fontWeight: 'bold',
          fontSize: '10px',
          textAlign: 'center',
          textShadow: '1px 1px 2px rgba(0,0,0,0.5)',
          border: '1px solid #ffffff',
          boxShadow: '0 2px 8px rgba(0,0,0,0.4)',
          whiteSpace: 'nowrap',
          maxWidth: 160,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}>
          {nameKn && <div style={{ fontSize: '11px', marginBottom: '1px', color: '#fef08a' }}>{nameKn}</div>}
          <div>{name}</div>
        </div>
      </Html>
    </group>
  );
}
// BBMP Road Divider — short yellow median blocks on major roads
function BBMPRoadDivider({ road }: any) {
  const segments = useMemo(() => {
    let geom = road.geometry;
    if (typeof geom === "string") {
      try { geom = JSON.parse(geom); } catch(e) { return []; }
    }
    if (!geom || geom.length < 2) return [];
    if (!["primary", "trunk"].includes(road.road_type)) return [];
    const projected = geom.map((pt: any) => project(pt.lat, pt.lng));
    const list: any[] = [];
    let acc = 0;
    for (let i = 0; i < projected.length - 1; i++) {
      const p1 = projected[i];
      const p2 = projected[i + 1];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.sqrt(dx * dx + dy * dy);
      if (len < 0.5) continue;
      const angle = Math.atan2(dy, dx);
      const steps = Math.max(1, Math.floor(len / 9));
      for (let s = 0; s < steps; s++) {
        acc += len / steps;
        if (acc < 8) continue;
        acc = 0;
        const t = (s + 0.5) / steps;
        const cx = p1.x + dx * t;
        const cy = p1.y + dy * t;
        list.push({ cx, cy: -cy, angle });
      }
    }
    return list;
  }, [road]);

  if (segments.length === 0) return null;
  return (
    <group>
      {segments.map((seg, idx) => (
        <mesh key={idx} position={[seg.cx, MARKING_Y + 0.03, seg.cy]} rotation={[0, -seg.angle, 0]} receiveShadow>
          <boxGeometry args={[1.4, 0.05, 0.26]} />
          <meshStandardMaterial color="#c9a227" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

// Speed breaker at road intersections
function SpeedBreakers({ roads }: { roads: any[] }) {
  const bumps = useMemo(() => {
    const list: any[] = [];
    const seen = new Set<string>();
    roads.forEach(road => {
      let geom = road.geometry;
      if (typeof geom === "string") {
        try { geom = JSON.parse(geom); } catch(e) { return; }
      }
      if (!geom || geom.length < 2) return;
      // Place speed breakers at the start and end of each road
      [geom[0], geom[geom.length - 1]].forEach((pt: any) => {
        const key = `${pt.lat.toFixed(5)}_${pt.lng.toFixed(5)}`;
        if (seen.has(key)) return;
        seen.add(key);
        const proj = project(pt.lat, pt.lng);
        list.push({ x: proj.x, z: -proj.y });
      });
    });
    return list.slice(0, 200); // Cap to prevent overload
  }, [roads]);

  return (
    <group>
      {bumps.map((b, idx) => (
        <mesh key={idx} position={[b.x, ROAD_Y + 0.05, b.z]} receiveShadow>
          <boxGeometry args={[5.5, 0.1, 0.55]} />
          <meshStandardMaterial color="#e8c840" roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}

// Procedural roadside trees for Garden City canopy
function RoadsideTrees({ roads }: { roads: any[] }) {
  const trunksRef = useRef<THREE.InstancedMesh>(null);
  const canopyRef = useRef<THREE.InstancedMesh>(null);
  const gulmoharCanopyRef = useRef<THREE.InstancedMesh>(null);

  const treeData = useMemo(() => {
    const trees: { x: number; z: number; scale: number; isGulmohar: boolean }[] = [];
    const seen = new Set<string>();
    roads.forEach(road => {
      let geom = road.geometry;
      if (typeof geom === "string") {
        try { geom = JSON.parse(geom); } catch(e) { return; }
      }
      if (!geom || geom.length < 2) return;
      const projected = geom.map((pt: any) => project(pt.lat, pt.lng));
      const width = roadCarriagewayWidth(road) + roadSidewalkWidth(road) * 2;
      let dist = 0;
      for (let i = 0; i < projected.length - 1; i++) {
        const p1 = projected[i];
        const p2 = projected[i + 1];
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.sqrt(dx * dx + dy * dy);
        dist += len;
        if (dist >= 20) {
          dist = 0;
          const tangent = new THREE.Vector2(dx, dy).normalize();
          const normal = new THREE.Vector2(-tangent.y, tangent.x);
          const offsetDist = width / 2 + 2.5;
          // Place tree on both sides
          for (const side of [-1, 1]) {
            const pos = p1.clone().add(normal.clone().multiplyScalar(side * offsetDist));
            const key = `${Math.round(pos.x)}_${Math.round(pos.y)}`;
            if (seen.has(key)) continue;
            seen.add(key);
            const hash = Math.abs((pos.x * 73856093) ^ (pos.y * 19349663)) | 0;
            const isGulmohar = hash % 8 === 0; // ~12% are Gulmohar
            trees.push({ x: pos.x, z: -pos.y, scale: 0.8 + (hash % 5) * 0.15, isGulmohar });
          }
        }
      }
    });
    return trees.slice(0, 400); // Cap for performance
  }, [roads]);

  const regularTrees = useMemo(() => treeData.filter(t => !t.isGulmohar), [treeData]);
  const gulmoharTrees = useMemo(() => treeData.filter(t => t.isGulmohar), [treeData]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (trunksRef.current && canopyRef.current) {
      regularTrees.forEach((t, i) => {
        dummy.position.set(t.x, 3 * t.scale, t.z);
        dummy.scale.set(t.scale, t.scale, t.scale);
        dummy.updateMatrix();
        trunksRef.current!.setMatrixAt(i, dummy.matrix);
        dummy.position.set(t.x, 6.5 * t.scale, t.z);
        canopyRef.current!.setMatrixAt(i, dummy.matrix);
      });
      trunksRef.current.instanceMatrix.needsUpdate = true;
      canopyRef.current.instanceMatrix.needsUpdate = true;
    }
    if (gulmoharCanopyRef.current) {
      gulmoharTrees.forEach((t, i) => {
        dummy.position.set(t.x, 5.5 * t.scale, t.z);
        dummy.scale.set(t.scale * 1.3, t.scale, t.scale * 1.3);
        dummy.updateMatrix();
        gulmoharCanopyRef.current!.setMatrixAt(i, dummy.matrix);
      });
      gulmoharCanopyRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [regularTrees, gulmoharTrees]);

  return (
    <>
      {regularTrees.length > 0 && (
        <>
          <instancedMesh ref={trunksRef} args={[null as any, null as any, regularTrees.length]} castShadow>
            <cylinderGeometry args={[0.12, 0.2, 6, 6]} />
            <meshStandardMaterial color="#5d4037" roughness={0.9} />
          </instancedMesh>
          <instancedMesh ref={canopyRef} args={[null as any, null as any, regularTrees.length]} castShadow>
            <sphereGeometry args={[2.8, 8, 6]} />
            <meshStandardMaterial color="#2d6b30" roughness={0.85} />
          </instancedMesh>
        </>
      )}
      {gulmoharTrees.length > 0 && (
        <instancedMesh ref={gulmoharCanopyRef} args={[null as any, null as any, gulmoharTrees.length]} castShadow>
          <sphereGeometry args={[3.2, 8, 6]} />
          <meshStandardMaterial color="#c0392b" roughness={0.8} />
        </instancedMesh>
      )}
    </>
  );
}

function TileManager({ playerRef, onActiveTilesChange }: any) {
  const lastTileKey = useRef<string>("");
  const TILE_SIZE = 150;

  useFrame(() => {
    if (!playerRef.current) return;
    const pos = playerRef.current.position;
    const gx = Math.floor(pos.x / TILE_SIZE);
    const gz = Math.floor(pos.z / TILE_SIZE);
    const key = `${gx}_${gz}`;
    
    if (key !== lastTileKey.current) {
      lastTileKey.current = key;
      const keys: string[] = [];
      const radius = 1; // 3x3 tiles — big lag win vs 5x5
      for (let dx = -radius; dx <= radius; dx++) {
        for (let dz = -radius; dz <= radius; dz++) {
          keys.push(`${gx + dx}_${gz + dz}`);
        }
      }
      setTimeout(() => {
        onActiveTilesChange(keys);
      }, 0);
    }
  });

  return null;
}

function StreetFurnitureForRoad({ road }: any) {
  const data = useMemo(() => {
    let geom = road.geometry;
    if (typeof geom === "string") {
      try { geom = JSON.parse(geom); } catch(e) { return null; }
    }
    if (!geom || geom.length < 2) return null;
    const projected = geom.map((pt: any) => project(pt.lat, pt.lng));
    const width = roadCarriagewayWidth(road) + roadSidewalkWidth(road) * 2;
    
    const furnitureList: any[] = [];
    let distCounter = 0;
    
    for (let i = 0; i < projected.length - 1; i++) {
      const p1 = projected[i];
      const p2 = projected[i + 1];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.sqrt(dx * dx + dy * dy);
      
      distCounter += len;
      // Spawn a piece of street furniture every 60 meters
      if (distCounter >= 60) {
        distCounter = 0;
        const tangent = new THREE.Vector2(dx, dy).normalize();
        const normal = new THREE.Vector2(-tangent.y, tangent.x);
        
        // Alternate sides of the street
        const side = i % 2 === 0 ? 1 : -1;
        const offsetDist = (width / 2 + 0.8) * side;
        const pos = p1.clone().add(normal.multiplyScalar(offsetDist));
        
        // Pick type of furniture
        const typeSeed = (i + Math.floor(pos.x)) % 3;
        const type = typeSeed === 0 ? "trash_can" : typeSeed === 1 ? "stop_sign" : "barricade";
        
        furnitureList.push({
          x: pos.x,
          z: -pos.y,
          angle: Math.atan2(dy, dx),
          type
        });
      }
    }
    return furnitureList;
  }, [road]);

  if (!data) return null;

  return (
    <group userData={{ exportToGLB: true }}>
      {data.map((item, idx) => (
        <group key={idx} position={[item.x, 0, item.z]} rotation={[0, item.angle, 0]}>
          {item.type === "trash_can" && (
            <mesh position={[0, 0.4, 0]}>
              <cylinderGeometry args={[0.25, 0.25, 0.8, 8]} />
              <meshStandardMaterial color="#16a34a" roughness={0.8} />
              {/* Lid */}
              <mesh position={[0, 0.42, 0]}>
                <cylinderGeometry args={[0.27, 0.27, 0.08, 8]} />
                <meshStandardMaterial color="#14532d" />
              </mesh>
            </mesh>
          )}
          {item.type === "stop_sign" && (
            <group position={[0, 0, 0]}>
              {/* Pole */}
              <mesh position={[0, 1.2, 0]}>
                <cylinderGeometry args={[0.04, 0.04, 2.4, 6]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.9} />
              </mesh>
              {/* Signboard */}
              <mesh position={[0, 2.2, 0]} rotation={[0, Math.PI / 2, 0]}>
                <boxGeometry args={[0.06, 0.5, 0.5]} />
                <meshStandardMaterial color="#dc2626" roughness={0.5} />
              </mesh>
            </group>
          )}
          {item.type === "barricade" && (
            <group position={[0, 0.4, 0]}>
              {/* Left support */}
              <mesh position={[-0.8, 0, 0]} rotation={[0, 0, 0.2]}>
                <boxGeometry args={[0.1, 0.8, 0.1]} />
                <meshStandardMaterial color="#eab308" />
              </mesh>
              {/* Right support */}
              <mesh position={[0.8, 0, 0]} rotation={[0, 0, -0.2]}>
                <boxGeometry args={[0.1, 0.8, 0.1]} />
                <meshStandardMaterial color="#eab308" />
              </mesh>
              {/* Cross board */}
              <mesh position={[0, 0.2, 0]}>
                <boxGeometry args={[1.8, 0.2, 0.05]} />
                <meshStandardMaterial color="#eab308" roughness={0.6} />
              </mesh>
            </group>
          )}
        </group>
      ))}
    </group>
  );
}

const CityRoads = React.memo(function CityRoads({ roads }: { roads: any[] }) {
  const [ready, setReady] = useState(hasPnagarAssets());
  useEffect(() => onPnagarReady(() => setReady(true)), []);
  const roadMats = useMemo(() => makeRoadMaterials(), [ready]);
  return <>{roads.map((road: any) => <PipelineReplacement key={road.id} kind="road" mapId={road.id} fallback={<RoadMesh road={road} {...roadMats}/>}/>)}</>;
});

function TileGroup({
  gx,
  gz,
  tileData,
  selectedId,
  onSelect,
  mode
}: {
  gx: number;
  gz: number;
  tileData: any;
  selectedId?: string;
  onSelect?: any;
  mode: string;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const TILE_SIZE = 150;

  const [lodState, setLodState] = useState<"high" | "low">("low");
  const [detailCell,setDetailCell]=useState('0_0');
  const buildingLods=useMemo(()=>{
    if(lodState==='low')return {near:[],far:tileData.buildings};
    const [x,z]=detailCell.split('_').map(Number);
    const near:any[]=[],far:any[]=[];
    for(const b of tileData.buildings){
      let g=b.geometry;try{if(typeof g==='string')g=JSON.parse(g);}catch{far.push(b);continue;}
      const first=g?.[0];const p=first?project(first.lat,first.lng):null;
      (p&&Math.hypot(p.x-x*15,-p.y-z*15)<48?near:far).push(b);
    }
    return {near,far};
  },[tileData.buildings,lodState,detailCell]);

  const genericTrees=useMemo(()=>tileData.vegetation.filter((t:any)=>!pipelineAsset('vegetation',t.id)),[tileData.vegetation]);
  const authoredTrees=useMemo(()=>tileData.vegetation.filter((t:any)=>pipelineAsset('vegetation',t.id)),[tileData.vegetation]);
  // Stable list identities keep merged geometry cached across HUD/GPS renders.
  const authored = useMemo(() => tileData.buildings.filter((b: any) => hasAuthoredBuilding(b.id)), [tileData.buildings]);
  const generic = useMemo(() => tileData.buildings.filter((b: any) => !hasAuthoredBuilding(b.id)), [tileData.buildings]);
  const nearGeneric = useMemo(() => buildingLods.near.filter((b: any) => !hasAuthoredBuilding(b.id)), [buildingLods.near]);
  const farGeneric = useMemo(() => buildingLods.far.filter((b: any) => !hasAuthoredBuilding(b.id)), [buildingLods.far]);

  const boundingBox = useMemo(() => {
    const minX = gx * TILE_SIZE;
    const maxX = (gx + 1) * TILE_SIZE;
    const minZ = gz * TILE_SIZE;
    const maxZ = (gz + 1) * TILE_SIZE;
    return new THREE.Box3(
      new THREE.Vector3(minX - 50, -10, minZ - 50),
      new THREE.Vector3(maxX + 50, 250, maxZ + 50)
    );
  }, [gx, gz]);

  const frustum = useMemo(() => new THREE.Frustum(), []);
  const projScreenMatrix = useMemo(() => new THREE.Matrix4(), []);

  useFrame(({ camera }) => {
    if (!groupRef.current) return;

    // 1. Frustum Culling Check
    projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreenMatrix);

    const isVisible = frustum.intersectsBox(boundingBox);
    groupRef.current.visible = isVisible;

    if (!isVisible) return; // skip LOD calculations if invisible

    // 2. Distance-based LOD selection
    const coords = useCarStore.getState().playerCoords;
    const playerProj = project(coords.lat, coords.lng);
    const cell=`${Math.round(playerProj.x/15)}_${Math.round(-playerProj.y/15)}`;
    if(cell!==detailCell)setDetailCell(cell);
    // Distance to tile edges keeps the player's own tile detailed at corners.
    const dx = Math.max(gx * TILE_SIZE - playerProj.x, 0, playerProj.x - (gx + 1) * TILE_SIZE);
    const dz = Math.max(gz * TILE_SIZE + playerProj.y, 0, -playerProj.y - (gz + 1) * TILE_SIZE);
    const distance = Math.hypot(dx, dz);
    // Hysteresis avoids repeated geometry rebuilds along the LOD boundary.
    const targetLod = distance <= (lodState === "high" ? 45 : 25) ? "high" : "low";
    if (targetLod !== lodState) {
      setLodState(targetLod);
    }
  });

  return (
    <group ref={groupRef}>
      {lodState === "high" && tileData.roads.map((road: any) => {
        let geom = road.geometry;
        if (typeof geom === "string") { try { geom = JSON.parse(geom); } catch { return null; } }
        if (!geom?.length) return null;
        const first = project(geom[0].lat, geom[0].lng);
        if (Math.floor(first.x / TILE_SIZE) !== gx || Math.floor(-first.y / TILE_SIZE) !== gz) return null;
        return <React.Fragment key={road.id}>
          {!geom.some((p: any) => isInWe4Area(Number(p.lat), Number(p.lng))) && <UtilityPolesForRoad road={road} />}
          {["primary", "secondary"].includes(road.road_type) && <>
            <StreetFurnitureForRoad road={road} /><BBMPRoadDivider road={road} />
          </>}
        </React.Fragment>;
      })}
      {/* OSM land use / parks / water under buildings */}
      {(tileData.landUse || []).map((zone: any) => (
        <PipelineReplacement key={zone.id} kind="landuse" mapId={zone.id} fallback={<LandUseMesh zone={zone}/>}/>
      ))}

      {authored.map((bld: any) =>
        <AuthoredBuilding key={bld.id} id={bld.id} geometry={bld.geometry} fallback={<MergedBuildings buildings={[bld]}/>}/>
      )}
      {/* Buildings LOD Rendering */}
      {lodState === "high" ? (
        // High LOD: Render individual detailed interactive buildings
        nearGeneric.map((bld: any) => (
          <Building
            key={bld.id}
            id={bld.id}
            name={bld.name}
            nameKn={bld.name_kn}
            placeName={bld.place_name}
            placeType={bld.place_type}
            geometry={bld.geometry}
            height={bld.height}
            streetview_image={bld.streetview_image}
            color={bld.color}
            tags={bld.osm_tags || bld.tags}
            buildingType={bld.building_type}
            selected={selectedId === bld.id}
            onSelect={onSelect}
          />
        ))
      ) : (
        // Low LOD: Render a single fast merged mesh for the entire tile
        tileData.buildings.length > 0 && (
          <MergedBuildings buildings={generic} />
        )
      )}

      {lodState === "high" && buildingLods.far.length>0 && <MergedBuildings buildings={farGeneric}/>}

      {/* Vegetation and Signboards are only visible at High LOD */}
      {lodState === "high" && (
        <>
          {tileData.vegetation.length > 0 && (
            <><InstancedTrees trees={genericTrees}/>{authoredTrees.map((tree:any)=><PipelineReplacement key={tree.id} kind="vegetation" mapId={tree.id} fallback={<InstancedTrees trees={[tree]}/>}/>)}</>
          )}

          {tileData.places
            .filter((p: any) => p.display_name)
            .slice(0, 5)
            .map((place: any) => (
            <BuildingSignboard
              key={place.id}
              lat={place.lat}
              lng={place.lng}
              name={place.display_name}
              nameKn={place.display_name_kn}
              type={place.primary_type || ""}
            />
          ))}

          {tileData.trafficInfra.map((infra: any) => {
            const renderDefault=()=>{
            if (infra.infra_type === "traffic_signal") return <TrafficSignal key={infra.id} lat={infra.lat} lng={infra.lng} />;
            if (infra.infra_type === "bus_stop") return <BusStop key={infra.id} lat={infra.lat} lng={infra.lng} />;
            if (infra.infra_type === "street_lamp") return <StreetLamp key={infra.id} lat={infra.lat} lng={infra.lng} />;
            if (infra.infra_type === "barrier") return <BarrierWall key={infra.id} infra={infra} />;
            if (infra.infra_type === "speed_bump") {
              const pos = project(infra.lat, infra.lng);
              return (
                <mesh key={infra.id} position={[pos.x, 0.06, -pos.y]} receiveShadow>
                  <boxGeometry args={[5.5, 0.12, 0.55]} />
                  <meshStandardMaterial color="#e8c840" roughness={0.85} />
                </mesh>
              );
            }
            return null;
            };
            return <PipelineReplacement key={infra.id} kind="infrastructure" mapId={infra.id} fallback={renderDefault()}/>;
          })}
        </>
      )}
    </group>
  );
}

function AdminFog() {
  const fogDensity = useAdminStore((s) => s.fogDensity);
  // Map density 0.0005–0.01 → near/far haze distances
  const near = Math.max(20, 55 - fogDensity * 8000);
  const far = Math.max(near + 40, 260 - fogDensity * 25000);
  return <fog attach="fog" args={["#cbb896", near, far]} />;
}

function SpaceScene({
  mapData,
  mode,
  selectedId,
  onSelect,
  spawnPalette,
  onSpawnAtCoords
}: any) {
  const playerRef = useRef<THREE.Group>(null);
  const fpsLimit = useSettingsStore((s) => s.fpsLimit), softShadows = useVisualQualityStore((s) => s.shadows);
  const [activeTiles, setActiveTiles] = useState<string[]>([]);
  const TILE_SIZE = 150;

  const city = useMemo(() => getCity(mapData.buildings || [], mapData.roads || []), [mapData]);
  // Kit houses collide along their true walls (see kitWalls), not as square boxes.
  const boxBuildings = useMemo(() => (mapData.buildings || []).filter((b: any) => !city.ids.has(String(b.id))), [mapData, city]);

  // Group all database features into spatial grid tiles once mapData loads
  const tileMap = useMemo(() => {
    const map: Record<string, { buildings: any[], roads: any[], vegetation: any[], trafficInfra: any[], places: any[], landUse: any[] }> = {};
    
    const getTile = (key: string) => {
      if (!map[key]) {
        map[key] = { buildings: [], roads: [], vegetation: [], trafficInfra: [], places: [], landUse: [] };
      }
      return map[key];
    };

    // 1. Group buildings (with redundant plot and degenerate sliver filtering)
    if (mapData.buildings) {
      mapData.buildings.forEach((bld: any) => {
        let geom = bld.geometry;
        if (typeof geom === "string") {
          try { geom = JSON.parse(geom); } catch(e) {}
        }
        if (!geom || geom.length < 3) return;

        let xSum = 0, ySum = 0;
        geom.forEach((pt: any) => {
          const proj = project(pt.lat, pt.lng);
          xSum += proj.x;
          ySum += proj.y;
        });
        // Skip buildings spawned inside empty playgrounds/parks
        if (onOpenPlot(geom)) return;
        // The street kit draws the friends' streets.
        if (city.ids.has(String(bld.id)) && !isAuthoredHere(String(bld.id))) return;

        const cx = xSum / geom.length;
        const cz = -ySum / geom.length;
        const gx = Math.floor(cx / TILE_SIZE);
        const gz = Math.floor(cz / TILE_SIZE);
        getTile(`${gx}_${gz}`).buildings.push(bld);
      });
    }

    // 2. Group roads
    if (mapData.roads) {
      mapData.roads.forEach((road: any) => {
        let geom = road.geometry;
        if (typeof geom === "string") {
          try { geom = JSON.parse(geom); } catch(e) {}
        }
        if (!geom || geom.length === 0) return;
        
        const roadTiles = new Set<string>();
        geom.forEach((pt: any) => {
          const proj = project(pt.lat, pt.lng);
          const gx = Math.floor(proj.x / TILE_SIZE);
          const gz = Math.floor(-proj.y / TILE_SIZE);
          roadTiles.add(`${gx}_${gz}`);
        });

        roadTiles.forEach(tileKey => {
          getTile(tileKey).roads.push(road);
        });
      });
    }

    // 3. Group vegetation
    if (mapData.vegetation) {
      mapData.vegetation.forEach((tree: any) => {
        if (isInWe4Area(Number(tree.lat), Number(tree.lng)) && !pipelineAsset('vegetation', tree.id)) return;
        const proj = project(tree.lat, tree.lng);
        const gx = Math.floor(proj.x / TILE_SIZE);
        const gz = Math.floor(-proj.y / TILE_SIZE);
        getTile(`${gx}_${gz}`).vegetation.push(tree);
      });
    }

    // 4. Group traffic infra (ensuring bus stands and light poles are placed on footpath)
    if (mapData.trafficInfra) {
      mapData.trafficInfra.forEach((infra: any) => {
        // If bus stop or light pole, ensure it sits offset onto the sidewalk
        let pLat = Number(infra.lat);
        let pLng = Number(infra.lng);
        if (infra.infra_type === "bus_stop" || infra.infra_type === "street_lamp") {
          // Push 5m off the centerline onto the roadside/footpath
          pLat += 0.000045; // ~5m offset
          pLng += 0.000045;
        }
        const proj = project(pLat, pLng);
        const gx = Math.floor(proj.x / TILE_SIZE);
        const gz = Math.floor(-proj.y / TILE_SIZE);
        getTile(`${gx}_${gz}`).trafficInfra.push({
          ...infra,
          lat: pLat,
          lng: pLng
        });
      });
    }

    // 5. Group places (signboards)
    if (mapData.places) {
      mapData.places.forEach((place: any) => {
        const proj = project(place.lat, place.lng);
        const gx = Math.floor(proj.x / TILE_SIZE);
        const gz = Math.floor(-proj.y / TILE_SIZE);
        getTile(`${gx}_${gz}`).places.push(place);
      });
    }

    // 6. Group land use / water / parks
    if (mapData.landUse) {
      mapData.landUse.forEach((zone: any) => {
        let geom = zone.geometry;
        if (typeof geom === "string") {
          try { geom = JSON.parse(geom); } catch { return; }
        }
        if (!geom || geom.length === 0) return;
        const tiles = new Set<string>();
        geom.forEach((pt: any) => {
          const proj = project(pt.lat, pt.lng);
          tiles.add(`${Math.floor(proj.x / TILE_SIZE)}_${Math.floor(-proj.y / TILE_SIZE)}`);
        });
        tiles.forEach((key) => getTile(key).landUse.push(zone));
      });
    }

    return map;
  }, [mapData]);

  const activeRoads = useMemo(() => {
    const unique = new Map<string, any>();
    for (const key of activeTiles) {
      for (const road of tileMap[key]?.roads || []) unique.set(String(road.id), road);
    }
    return [...unique.values()];
  }, [activeTiles, tileMap]);

  return (
    <Canvas
      camera={{ fov: 68, near: 0.4, far: 900, position: [0, 6, 10] }}
      dpr={[1, 1.5]}
      frameloop={fpsLimit > 0 ? "demand" : "always"}
      gl={{ antialias: true, powerPreference: "high-performance", stencil: false }}
      shadows={softShadows ? "soft" : false}
      performance={{ min: 0.5 }}
    >
      <FpsLimiter />
      <RenderBudget />
      <VisualQualityController />
      <WorldCraftBootstrap />
      <GamePhysics buildings={boxBuildings}>
      <DayNightCycle />
      <WeatherAtmosphereSystem />
      <AdminFog />
      <WorldCraftLayer />
      <IconicLandmarksLayer />
      <StreetStallsLayer />
      <GaussianSplatLayer />
      <InteractionSystem playerRef={playerRef} />
      
      <Terrain elevation={mapData.elevation} />
      <TileManager playerRef={playerRef} onActiveTilesChange={setActiveTiles} />
      <CityRoads roads={activeRoads} />
      <StreetKit city={city} />
      <StreetCorners city={city} />
      <StreetLifeLayer city={city} roads={mapData.roads || NO_ROADS} playerRef={playerRef} />
      <PostFX />
      
      {activeTiles.map(key => {
        const tile = tileMap[key];
        if (!tile) return null;
        const [gx, gz] = key.split("_").map(Number);
        return (
          <TileGroup
            key={key}
            gx={gx}
            gz={gz}
            tileData={tile}
            selectedId={selectedId}
            onSelect={onSelect}
            mode={mode}
          />
        );
      })}
      
      {/* Placed Game Objects (Creator Mode) */}
      {mode === "creator" && mapData.gameObjects && mapData.gameObjects.map((obj: any) => {
        const pos = project(obj.lat, obj.lng);
        return (
          <group key={obj.id} position={[pos.x, 0.5, -pos.y]}>
            {obj.object_type === 'player_spawn' && (
              <mesh>
                <capsuleGeometry args={[0.5, 1.5]} />
                <meshStandardMaterial color="#ff0000" />
              </mesh>
            )}
            {obj.object_type === 'vehicle_spawn' && (
              <mesh>
                <boxGeometry args={[2, 1, 4]} />
                <meshStandardMaterial color="#00ff00" />
              </mesh>
            )}
          </group>
        );
      })}

      <InputFrame />
      <Car ref={playerRef} buildings={boxBuildings} vegetation={mapData.vegetation} />
      <Vehicles playerGroupRef={playerRef} />
      <PoliceChase playerRef={playerRef} />
      <WantedDecay />
      <Export />
      <TrafficSystem roads={mapData.roads || []} />
      <NPCSystem
        roads={mapData.roads || []}
        places={mapData.places || []}
        landUse={mapData.landUse || []}
        npcSpawns={mapData.npcSpawns || []}
      />
      {/* Fallback Garden City canopy if OSM vegetation is still sparse */}
      {(mapData.vegetation?.length || 0) < 80 && (
        <RoadsideTrees roads={mapData.roads || []} />
      )}
      <SpeedBreakers roads={(mapData.roads || []).filter((r: any) =>
        ["primary", "secondary", "tertiary"].includes(r.road_type)
      )} />
      <Waypoint />
      </GamePhysics>

      {/* Spawning target click grid */}
      {mode === "creator" && spawnPalette && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.1, 0]}
          onClick={(e) => {
            e.stopPropagation();
            const pt = e.point;
            const { lat, lng } = unproject(pt.x, -pt.z);
            if (onSpawnAtCoords) {
              onSpawnAtCoords(lat, lng);
            }
          }}
        >
          <planeGeometry args={[10000, 10000]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      )}
    </Canvas>
  );
}
export const Space = React.memo(SpaceScene);
export default Space;
