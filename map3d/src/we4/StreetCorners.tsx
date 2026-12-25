import { useMemo } from "react";
import * as THREE from "three";
import { GROUND_Y } from "@/game/vehicles";
import type { DressedCity } from "./city";
import { rangoliTexture } from "./StreetLifeLayer";
import { seeded } from "./random";
import { toWorld } from "./streetBuilder";

/** Small roadside spots seen on the real streets, placed on the verge nearest to where they stand. */
const SPOTS = [
  { kind: "coconut", lat: 12.9183, lng: 77.55555 }, { kind: "coconut", lat: 12.9166, lng: 77.5596 },
  { kind: "tea", lat: 12.91925, lng: 77.55805 }, { kind: "scrap", lat: 12.9157, lng: 77.5620 },
] as const;
export function verge(city: DressedCity, at: { lat: number; lng: number }, beyond: number) {
  const p = toWorld(at), q = city.roads.nearest(p.x, p.z)  as { x: number; z: number; d: number; half: number }; if (!Number.isFinite(q.d)) return null;
  const off = q.half + beyond;
  const L = Math.hypot(p.x - q.x, p.z - q.z) || 1, nx = L < 0.05 ? 1 : (p.x - q.x) / L, nz = L < 0.05 ? 0 : (p.z - q.z) / L;
  for (const side of [1, -1]) for (const slide of [0, 2, -2, 4, -4, 7, -7]) {
    const x = q.x + nx * off * side - nz * slide, z = q.z + nz * off * side + nx * slide;
    if (!city.walls.resolve(x, z, 0.8)) return { x, z, yaw: Math.atan2(-nx * side, -nz * side) };
  }
  return null;
}

export default function StreetCorners({ city }: { city: DressedCity }) {
  const spots = useMemo(() => SPOTS.flatMap((s) => { const at = verge(city, s, 1.3); if (at) city.walls.addSegment({ x: at.x, z: at.z }, { x: at.x, z: at.z }, 0.55, GROUND_Y + 1); return at ? [{ ...s, ...at }] : []; }), [city]);
  const kolams = useMemo(() => {
    const homes = city.rooms.filter((r) => r.kind === "home" && seeded(`${r.id}:kolam`)() < 0.55), m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: rangoliTexture(), transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3 }), homes.length), o = new THREE.Object3D();
    homes.forEach((r, i) => { const k = seeded(`${r.id}:kolam2`), out = Math.max(0.9, Math.min(r.gap - 3.3, 6)); o.position.set(r.door.x + r.n.x * out, GROUND_Y + 0.012, r.door.z + r.n.z * out); o.rotation.y = k() * 6; o.scale.setScalar(0.8 + k() * 0.7); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, new THREE.Color().setHSL(k(), 0.35 * k(), 0.86)); });
    m.receiveShadow = true; m.frustumCulled = false; return m;
  }, [city]);
  return <group name="we4-corners"><primitive object={kolams} />{spots.map((s, i) => <group key={i} position={[s.x, GROUND_Y, s.z]} rotation={[0, s.yaw, 0]}>{s.kind === "coconut" ? <Coconuts /> : s.kind === "tea" ? <TeaStall /> : <ScrapHeap />}</group>)}</group>;
}

const wood = <meshStandardMaterial color="#6d4b2f" roughness={0.9} />, steel = <meshStandardMaterial color="#a9acae" metalness={0.7} roughness={0.35} />;
function Coconuts() {
  const heap = useMemo(() => { const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.13, 1).scale(1, 1.18, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 70), o = new THREE.Object3D(), r = seeded("coconut"); for (let i = 0; i < 70; i++) { const a = i * 2.4, d = Math.sqrt((i % 40) / 40) * 0.72, y = i < 40 ? 0 : 0.2; o.position.set(Math.cos(a) * d * (y ? 0.6 : 1), 0.13 + y + (0.72 - d) * 0.22, Math.sin(a) * d * 0.7 * (y ? 0.6 : 1)); o.rotation.set(r() * 6, r() * 6, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, new THREE.Color().setHSL(0.21 + r() * 0.06, 0.55, 0.11 + r() * 0.08)); } m.castShadow = m.receiveShadow = true; return m; }, []);
  return <><primitive object={heap} /><mesh castShadow position={[1.15, 0.3, 0.1]}><cylinderGeometry args={[0.2, 0.23, 0.6, 9]} />{wood}</mesh><mesh castShadow position={[1.2, 0.68, 0.12]} rotation={[0.2, 0.5, 1.2]}><boxGeometry args={[0.05, 0.36, 0.012]} />{steel}</mesh></>;
}
function TeaStall() {
  return <>
    {[[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]].map(([x, z], i) => <mesh key={i} castShadow position={[x, 1.15, z]}><boxGeometry args={[0.06, 2.3, 0.06]} />{wood}</mesh>)}
    <mesh castShadow receiveShadow position={[0, 2.36, 0.15]} rotation={[0.16, 0, 0]}><boxGeometry args={[2.5, 0.035, 1.95]} /><meshStandardMaterial color="#8a8782" metalness={0.45} roughness={0.6} /></mesh>
    <mesh castShadow receiveShadow position={[0, 0.48, 0.3]}><boxGeometry args={[1.9, 0.96, 0.6]} /><meshStandardMaterial color="#2c6d8f" roughness={0.7} /></mesh><mesh position={[0, 0.98, 0.3]}><boxGeometry args={[2, 0.04, 0.7]} />{steel}</mesh>
    <mesh castShadow position={[-0.55, 1.18, 0.25]}><cylinderGeometry args={[0.16, 0.19, 0.36, 14]} />{steel}</mesh>{[0, 1, 2, 3, 4].map((i) => <mesh key={i} position={[0.05 + i * 0.17, 1.1, 0.42]}><cylinderGeometry args={[0.055, 0.055, 0.2, 10]} /><meshStandardMaterial color={["#c9772c", "#b8442d", "#d8b24a", "#7b4a26", "#c25d3b"][i]} roughness={0.2} transparent opacity={0.85} /></mesh>)}
    <mesh castShadow receiveShadow position={[0, 0.44, 1.35]}><boxGeometry args={[1.7, 0.05, 0.3]} />{wood}</mesh>{[-0.7, 0.7].map((x) => <mesh key={x} position={[x, 0.22, 1.35]}><boxGeometry args={[0.06, 0.44, 0.26]} />{wood}</mesh>)}
  </>;
}
function ScrapHeap() {
  const r = seeded("scrapheap"); return <>
    {Array.from({ length: 16 }, (_, i) => <mesh key={i} castShadow receiveShadow position={[(r() - 0.5) * 0.7, 0.08 + i * 0.075, (r() - 0.5) * 0.4]} rotation={[(r() - 0.5) * 0.12, r() * 0.7, (r() - 0.5) * 0.12]}><boxGeometry args={[1 + r() * 0.5, 0.06, 0.7 + r() * 0.3]} /><meshStandardMaterial color={["#a98659", "#b8966a", "#94754d", "#cbc6ba"][i % 4]} roughness={1} /></mesh>)}
    {[[-1, 0.2, 0.36], [0.95, -0.1, 0.42], [0.8, 0.6, 0.3], [-0.7, 0.75, 0.3]].map(([x, z, s], i) => <mesh key={i} castShadow position={[x, s * 1.05, z]} scale={[s, s * 1.2, s]}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color={i % 2 ? "#d9d8d2" : "#b9ae93"} roughness={1} flatShading /></mesh>)}
  </>;
}
