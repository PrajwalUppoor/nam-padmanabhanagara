import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { markSolid } from "@/game/buildingCollision";
import { hasAuthoredBuilding } from "@/game/authoredBuildings";
import { onOpenPlot, parseGeometry } from "./area";
import { EARTH_Y, VERGE_Y, type DressedCity } from "./city";
import type { Lamp } from "./dressing";
import { HOUSES_M, THINGS_M } from "./mesher";
import { neighbours, parkedOutside, roadFinder, roadside, tileOf, TILE_M, type OuterTile } from "./outer";
import { TOWERS } from "./skyline";
import StreetLamps from "./StreetLamps";
import { toWorld } from "./streetBuilder";

const KEEP = 40, PROMONT_IDS = new Set(TOWERS.map((t) => t.id)); // drawn by PromontView
type Coat = "photo" | "leaves" | "shade" | "wire";
type Ready = { key: string; lamps: Lamp[]; things: OuterTile["things"]; meshes: { g: THREE.BufferGeometry; x: number; z: number; coat: Coat; far: number }[] };
const shape = (coat: Coat, far: number, parts: Record<string, [Float32Array, number]>, index?: Uint32Array) => {
  const g = new THREE.BufferGeometry(); for (const [n, [a, k]] of Object.entries(parts)) g.setAttribute(n, new THREE.BufferAttribute(a, k)); if (index) g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere(); const s = g.boundingSphere!; return { g, x: s.center.x, z: s.center.z, coat, far };
};
/** Contact shade under parked things and dappled shade under trees, one soft patch each. */
function shadePatches(s: number[]) {
  const n = s.length / 6, position = new Float32Array(n * 12), uv = new Float32Array(n * 8), index = new Uint32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const [x, z, hw, hl, yaw, leafy] = s.slice(i * 6, i * 6 + 6), sn = Math.sin(yaw), cs = Math.cos(yaw), b = i * 4;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v], k) => { position.set([x + cs * u * hw + sn * v * hl, VERGE_Y + 0.05 + (i % 60) * 0.0002, z - sn * u * hw + cs * v * hl], (b + k) * 3); uv.set([(leafy ? 0.75 : 0.25) + u * 0.24, 0.5 + v * 0.49], (b + k) * 2); });
    index.set([b, b + 2, b + 1, b, b + 3, b + 2], i * 6);
  }
  return shape("shade", THINGS_M + 75, { position: [position, 3], uv: [uv, 2] }, index);
}
/** Everything past the finished area, built from the same walls, windows and gates in a background worker as you move. */
export default function OuterStreets({ buildings, roads, trees, city, kit, playerRef }: { buildings: any[]; roads: any[]; trees: any[]; city: DressedCity; kit: Record<Coat, THREE.Material>; playerRef: RefObject<THREE.Group | null> }) {
  const plan = useMemo(() => {
    const squares = new Map<string, any[]>();
    for (const b of buildings) {
      if (city.ids.has(String(b.id)) || hasAuthoredBuilding(b.id) || PROMONT_IDS.has(String(b.id)) || onOpenPlot(b.geometry)) continue;
      const g = parseGeometry(b.geometry).map(toWorld); if (g.length < 3) continue;
      const k = tileOf(g), l = squares.get(k), slim = { id: b.id, geometry: b.geometry, levels: b.levels, height_source: b.height_source };
      if (l) l.push(slim); else squares.set(k, [slim]);
    }
    const wood = new Map<string, { x: number; z: number }[]>(), aside = trees.length ? roadside(roads) : null;
    for (const t of trees) { const p = aside!(toWorld({ lat: Number(t.lat), lng: Number(t.lng) })); if (!p) continue; const k = tileOf([p]), l = wood.get(k); if (l) l.push(p); else wood.set(k, [p]); }
    return { squares, near: roadFinder(roads), around: neighbours(buildings), wood };
  }, [buildings, roads, trees, city]);
  const store = useRef(new Map<string, Ready>()), asked = useRef(new Set<string>()), worker = useRef<Worker | null>(null), [shown, setShown] = useState<Ready[]>([]), at = useRef("");
  useEffect(() => {
    const w = (worker.current = new Worker(new URL("./outer.worker.ts", import.meta.url), { type: "module" })), kept = store.current, wanted = asked.current;
    w.onmessage = ({ data }: MessageEvent<OuterTile & { error?: string }>) => {
      wanted.delete(data.key); if (data.error) console.warn("A square of streets was not built.", data.key, data.error);
      kept.set(data.key, { key: data.key, lamps: data.lamps, things: data.things, meshes: [
        ...([[data.chunks, HOUSES_M + 90], [data.props, THINGS_M + 75]] as const).flatMap(([l, far]) => l.map((c) => shape("photo", far, { position: [c.position, 3], normal: [c.normal, 3], color: [c.color, 3], puv: [c.uv, 2], layer: [c.layer, 1] }, c.index))),
        ...data.foliage.map((c) => shape("leaves", THINGS_M + 115, { position: [c.position, 3], normal: [c.normal, 3], color: [c.color, 3], uv: [c.uv, 2], bloom: [c.bloom, 1] }, c.index)),
        ...(data.shadows.length ? [shadePatches(data.shadows)] : []), ...(data.wires.length ? [shape("wire", THINGS_M + 75, { position: [data.wires, 3] })] : []),
      ] });
      if (markSolid(`square ${data.key}`)) for (const p of data.posts) city.walls.addSegment(p.a, p.b, p.half, p.top);
      for (const s of data.solids) if (markSolid(s.id)) city.walls.addPolygon(s.pts, s.top);
      at.current = "";
    };
    w.onerror = (e) => console.warn("The street builder stopped.", e.message);
    return () => { w.terminate(); worker.current = null; for (const r of kept.values()) r.meshes.forEach((m) => m.g.dispose()); kept.clear(); wanted.clear(); parkedOutside.clear(); at.current = ""; };
  }, [plan, city]);
  const group = useRef<THREE.Group>(null);
  useFrame(({ camera, scene, gl }) => {
    const p = playerRef.current?.position; if (!p) return;
    const gx = Math.floor(p.x / TILE_M), gz = Math.floor(p.z / TILE_M), k = `${gx}_${gz}`;
    if (k !== at.current) {
      at.current = k; const want: string[] = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (plan.squares.has(`${gx + i}_${gz + j}`)) want.push(`${gx + i}_${gz + j}`);
      const far = (q: string) => { const [a, b] = q.split("_").map(Number); return Math.hypot((a + 0.5) * TILE_M - p.x, (b + 0.5) * TILE_M - p.z); }; want.sort((a, b) => far(a) - far(b));
      for (const q of want) if (!store.current.has(q) && !asked.current.has(q) && worker.current) { asked.current.add(q); worker.current.postMessage({ key: q, buildings: plan.squares.get(q), roads: plan.near(q), base: EARTH_Y, around: plan.around(q), trees: plan.wood.get(q) ?? [] }); }
      // Squares far behind are let go, so memory stays level however long you walk.
      if (store.current.size > KEEP) for (const q of [...store.current.keys()].sort((a, b) => far(b) - far(a)).slice(0, store.current.size - KEEP)) if (!want.includes(q)) { store.current.get(q)!.meshes.forEach((m) => m.g.dispose()); store.current.delete(q); }
      const now = want.map((q) => store.current.get(q)).filter((r): r is Ready => !!r); parkedOutside.clear(); for (const r of now) parkedOutside.set(r.key, r.things); setShown(now);
    }
    group.current?.children.forEach((m) => { const c = m.userData as { x: number; z: number; far: number }; m.visible = Math.hypot(c.x - camera.position.x, c.z - camera.position.z) < c.far; });
    if (import.meta.env.DEV) (window as any).__GTA_SCENE__ = scene, (window as any).__GTA_GL__ = gl, (window as any).__WE4_OUTER__ = { ready: store.current.size, waiting: asked.current.size, shown: shown.length };
  });
  const lamps = useMemo(() => shown.flatMap((r) => r.lamps), [shown]);
  return <>
    <group ref={group} name="we4-outer">{shown.flatMap((r) => r.meshes.map((m, i) => m.coat === "wire" ? <lineSegments key={`${r.key}:${i}`} geometry={m.g} material={kit.wire} userData={m} />
      : <mesh key={`${r.key}:${i}`} geometry={m.g} material={kit[m.coat]} userData={m} castShadow={m.coat !== "shade"} receiveShadow={m.coat !== "shade"} renderOrder={m.coat === "shade" ? 1 : 0} />))}</group>
    {lamps.length > 0 && <StreetLamps lamps={lamps} />}
  </>;
}
