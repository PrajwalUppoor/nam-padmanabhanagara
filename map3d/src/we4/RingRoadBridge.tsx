import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { markSolid } from "@/game/buildingCollision";
import { GROUND_Y } from "@/game/vehicles";
import { getGameHour } from "@/three/DayNightCycle";
import { kitWalls } from "./city";
import { bake, dab } from "./festiveShapes";
import { deckPoint, HALF, heightAt, LENGTH, PIERS, SLAB } from "./flyover";
import { moodAt } from "./mood";

const Y = GROUND_Y, STEP = 3, N = Math.ceil(LENGTH / STEP), at = (i: number) => Math.min(LENGTH, i * STEP), OPEN = 2.9;
/** A ribbon along the deck between two edges, each given as metres sideways and height above the road surface (or a fixed height). */
function ribbon(a: (h: number) => [number, number], b: (h: number) => [number, number], colour: string, tile = 0, on: (i: number) => boolean = () => true) {
  const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color(colour);
  for (let i = 0; i <= N; i++) { const s = at(i), h = heightAt(s); for (const f of [a, b]) { const [lat, y] = f(h), p = deckPoint(s, lat); pos.push(p.x, Y + y, p.z); uv.push(lat / (tile || 1), s / (tile || 1)); col.push(c.r, c.g, c.b); } if (i && on(i - 1)) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const plainRibbon = (...p: Parameters<typeof ribbon>) => { const g = ribbon(...p).toNonIndexed(); g.deleteAttribute("uv"); return g; };
function concrete() {
  const s: THREE.BufferGeometry[] = [], C = "#a9a59c", D = "#8f8b83", raised = (i: number) => heightAt(at(i)) > 0.12;
  for (const e of [1, -1]) {
    // Parapet inside, top and outside; then the slab edge, or a solid wall where the ramp is low.
    s.push(plainRibbon((h) => [e * (HALF - 0.3), h], (h) => [e * (HALF - 0.3), h + 0.95], C, 0, raised), plainRibbon((h) => [e * (HALF - 0.3), h + 0.95], (h) => [e * HALF, h + 0.95], "#c9c4b8", 0, raised), plainRibbon((h) => [e * HALF, h + 0.95], (h) => [e * HALF, h > OPEN ? h - SLAB : -0.1], D, 0, raised));
    s.push(plainRibbon((h) => [e * 0.18, h], (h) => [e * 0.1, h + 0.85], C, 0, raised), plainRibbon((h) => [e * (HALF + 0.012), h + 0.62], (h) => [e * (HALF + 0.012), h + 0.4], "#d8a51e", 0, raised));
  }
  s.push(plainRibbon((h) => [-0.1, h + 0.85], (h) => [0.1, h + 0.85], "#c9c4b8", 0, raised), plainRibbon((h) => [-HALF, h - SLAB], (h) => [HALF, h - SLAB], "#77736c", 0, (i) => heightAt(at(i)) > OPEN));
  for (const e of [HALF - 0.55, 0.45, -0.45, -HALF + 0.55]) s.push(plainRibbon((h) => [e - 0.06, h + 0.02], (h) => [e + 0.06, h + 0.02], "#e6e2d6", 0, raised));
  for (const e of [-3.75, 3.75]) s.push(plainRibbon((h) => [e - 0.06, h + 0.02], (h) => [e + 0.06, h + 0.02], "#e6e2d6", 0, (i) => raised(i) && i % 3 === 0));
  for (const p of PIERS) { const yaw = Math.atan2(-p.dz, p.dx), m = new THREE.Matrix4().makeRotationY(yaw).setPosition(p.x, Y, p.z), top = p.h - SLAB; for (const g of [dab(new THREE.BoxGeometry(1.5, 0.9, HALF * 1.7), D, [0, top - 0.45, 0]), ...[-3.2, 3.2].map((z) => dab(new THREE.CylinderGeometry(0.62, 0.66, top - 0.8, 18), C, [0, (top - 0.8) / 2, z])), ...[-3.2, 3.2].map((z) => dab(new THREE.CylinderGeometry(0.67, 0.68, 1.1, 18), "#d8a51e", [0, 0.6, z]))]) s.push(g.applyMatrix4(m)); }
  // Closed ends under the deck, where the solid ramp stops.
  for (let i = 1; i < N; i++) { const a = heightAt(at(i - 1)) > OPEN, b = heightAt(at(i)) > OPEN; if (a === b) continue; const e = at(a ? i : i - 1), p = deckPoint(e), h = heightAt(e); s.push(dab(new THREE.BoxGeometry(0.4, h - 0.1, HALF * 2 - 0.05), D, [0, h / 2 - 0.1, 0]).applyMatrix4(new THREE.Matrix4().makeRotationY(Math.atan2(-p.dz, p.dx)).setPosition(p.x, Y, p.z))); }
  return bake(s);
}
const LAMPS = Array.from({ length: Math.floor((LENGTH - 40) / 26) + 1 }, (_, i) => 20 + i * 26);
const poles = () => bake(LAMPS.flatMap((s) => { const p = deckPoint(s), m = new THREE.Matrix4().makeRotationY(Math.atan2(-p.dz, p.dx)).setPosition(p.x, Y + heightAt(s), p.z); return [dab(new THREE.CylinderGeometry(0.06, 0.1, 7.6, 8), "#7d8286", [0, 3.8, 0]), dab(new THREE.BoxGeometry(0.07, 0.07, 3.6), "#7d8286", [0, 7.55, 0])].map((g) => g.applyMatrix4(m)); }));
const heads = () => bake(LAMPS.flatMap((s) => { const p = deckPoint(s), m = new THREE.Matrix4().makeRotationY(Math.atan2(-p.dz, p.dx)).setPosition(p.x, Y + heightAt(s), p.z); return [-1.8, 1.8].map((z) => dab(new THREE.BoxGeometry(0.24, 0.07, 0.7), "#ffffff", [0, 7.5, z]).applyMatrix4(m)); }));

/** The flyover beside the petrol bunk: drive over it or walk under it. */
export default function RingRoadBridge() {
  const tar = useTexture("/we4/asphalt.webp"), lamp = useRef<THREE.MeshBasicMaterial>(null);
  const kit = useMemo(() => { const map = tar.clone(); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.needsUpdate = true; return { map, top: ribbon((h) => [-HALF + 0.3, h + 0.005], (h) => [HALF - 0.3, h + 0.005], "#ffffff", 7, (i) => heightAt(at(i + 1)) > 0.02), body: concrete(), poles: poles(), heads: heads() }; }, [tar]);
  useEffect(() => () => { kit.map.dispose(); for (const g of [kit.top, kit.body, kit.poles, kit.heads]) g.dispose(); }, [kit]);
  useEffect(() => { const t = setInterval(() => { const w = kitWalls(); if (!w) return; clearInterval(t); if (!markSolid("flyover")) return;
    for (let i = 0; i < N; i++) { const s = at(i), h = heightAt(s + STEP / 2); if (h > 0.35 && h < OPEN) for (const e of [1, -1]) w.addSegment(deckPoint(s, e * (HALF - 0.1)), deckPoint(at(i + 1), e * (HALF - 0.1)), 0.1, Y + h + 0.35); if (heightAt(at(i)) > OPEN !== heightAt(at(i + 1)) > OPEN) { const e = at(heightAt(at(i)) > OPEN ? i + 1 : i); w.addSegment(deckPoint(e, -HALF), deckPoint(e, HALF), 0.2, Y + OPEN - 0.5); }; }
    for (const p of PIERS) for (const l of [-3.2, 3.2]) { const q = deckPoint(p.s, l); w.addSegment(q, { x: q.x + 0.01, z: q.z }, 0.68, Y + p.h - SLAB); } }, 500); return () => clearInterval(t); }, []);
  useFrame(() => { const k = THREE.MathUtils.clamp((1.3 - moodAt(getGameHour()).sun) / 0.9, 0, 1); lamp.current?.color.setRGB(0.6 + k * 5, 0.58 + k * 2.6, 0.5 + k * 0.8); });
  return <group name="flyover"><mesh geometry={kit.top} castShadow receiveShadow><meshStandardMaterial map={kit.map} roughness={0.92} side={THREE.DoubleSide} /></mesh><mesh geometry={kit.body} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.9} side={THREE.DoubleSide} /></mesh><mesh geometry={kit.poles} castShadow><meshStandardMaterial vertexColors roughness={0.6} /></mesh><mesh geometry={kit.heads}><meshBasicMaterial ref={lamp} toneMapped={false} /></mesh></group>;
}
