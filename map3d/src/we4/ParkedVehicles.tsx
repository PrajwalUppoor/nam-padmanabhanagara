import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { EARTH_Y, VERGE_Y, type DressedCity } from "./city";
import { parkedOutside } from "./outer";
import { inArea } from "./streetBuilder";
import { parkedAs, type Parked } from "./dressing";

const FILE = "/we4/parked.glb", MOST: Record<Parked, number> = { car: 14, auto: 6, scooter: 34 }, REACH: Record<Parked, number> = { car: 125, auto: 115, scooter: 85 };
const PAINT: Record<Parked, string[]> = { car: ["#ffffff", "#c9ccd1", "#8e9299", "#a01f24", "#ffffff", "#3c4a63", "#d8cfb8", "#2e3033"], auto: ["#ffffff"], scooter: ["#e9e9ea", "#1d1f24", "#8c1a1e", "#27508c", "#c3b387", "#6d7378", "#d9d3c4"] };
useGLTF.preload(FILE);

/** Real cars, autos and scooters at the kerb. Only the nearest ones are drawn, each kind in a single go. */
export default function ParkedVehicles({ city }: { city: DressedCity }) {
  const { nodes } = useGLTF(FILE) as unknown as { nodes: Record<string, THREE.Mesh> }, wait = useRef(0);
  const kinds = useMemo(() => (["car", "auto", "scooter"] as Parked[]).map((kind) => {
    const mesh = new THREE.InstancedMesh(nodes[kind].geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === "car" ? 0.32 : 0.45, metalness: 0.05 }), MOST[kind]); mesh.setColorAt(0, new THREE.Color()); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
    return { kind, mesh, spots: city.things.filter((t) => parkedAs(t) === kind) };
  }), [nodes, city]);
  useEffect(() => () => kinds.forEach(({ mesh }) => { (mesh.material as THREE.Material).dispose(); mesh.dispose(); }), [kinds]);
  const o = useMemo(() => new THREE.Object3D(), []), c = useMemo(() => new THREE.Color(), []);
  useFrame(({ camera }, dt) => {
    if ((wait.current -= dt) > 0) return; wait.current = 0.4; const { x, z } = camera.position;
    const outside = [...parkedOutside.values()].flat();
    for (const { kind, mesh, spots } of kinds) {
      const near = [...spots, ...outside.filter((t) => parkedAs(t) === kind)].map((t) => ({ t, d: Math.hypot(t.x - x, t.z - z) })).filter((e) => e.d < REACH[kind]).sort((a, b) => a.d - b.d).slice(0, MOST[kind]);
      near.forEach(({ t }, i) => { o.position.set(t.x, (inArea(t.x, t.z) ? VERGE_Y : EARTH_Y) + 0.005, t.z); o.rotation.set(0, t.yaw, kind === "scooter" ? (t.seed % 2 ? 0.1 : 0.06) : 0); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c.set(PAINT[kind][t.seed % PAINT[kind].length])); });
      mesh.count = near.length; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });
  return <group name="we4-parked">{kinds.map(({ kind, mesh }) => <primitive key={kind} object={mesh} />)}</group>;
}
