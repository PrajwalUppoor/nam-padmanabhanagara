import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { markSolid } from "@/game/buildingCollision";
import { hasAuthoredBuilding } from "@/game/authoredBuildings";
import { onOpenPlot, parseGeometry } from "./area";
import { VERGE_Y, type DressedCity } from "./city";
import { HOUSES_M } from "./mesher";
import { roadFinder, TILE_M, type OuterTile } from "./outer";
import { toWorld } from "./streetBuilder";

const KEEP = 40;
type Ready = { key: string; meshes: { g: THREE.BufferGeometry; x: number; z: number }[] };
/** Everything past the finished area, built from the same walls, windows and gates in a background worker as you move. */
export default function OuterStreets({ buildings, roads, city, photo, playerRef }: { buildings: any[]; roads: any[]; city: DressedCity; photo: THREE.Material; playerRef: RefObject<THREE.Group | null> }) {
  const plan = useMemo(() => {
    const squares = new Map<string, any[]>();
    for (const b of buildings) {
      if (city.ids.has(String(b.id)) || hasAuthoredBuilding(b.id) || onOpenPlot(b.geometry)) continue;
      const g = parseGeometry(b.geometry).map(toWorld); if (g.length < 3) continue;
      const k = `${Math.floor(g.reduce((s, p) => s + p.x, 0) / g.length / TILE_M)}_${Math.floor(g.reduce((s, p) => s + p.z, 0) / g.length / TILE_M)}`, l = squares.get(k), slim = { id: b.id, geometry: b.geometry, levels: b.levels, height_source: b.height_source };
      if (l) l.push(slim); else squares.set(k, [slim]);
    }
    return { squares, near: roadFinder(roads) };
  }, [buildings, roads, city]);
  const store = useRef(new Map<string, Ready>()), asked = useRef(new Set<string>()), worker = useRef<Worker | null>(null), [shown, setShown] = useState<Ready[]>([]), at = useRef("");
  useEffect(() => {
    const w = (worker.current = new Worker(new URL("./outer.worker.ts", import.meta.url), { type: "module" })), kept = store.current, wanted = asked.current;
    w.onmessage = ({ data }: MessageEvent<OuterTile & { error?: string }>) => {
      wanted.delete(data.key); if (data.error) console.warn("A square of streets was not built.", data.key, data.error);
      kept.set(data.key, { key: data.key, meshes: data.chunks.map((c) => { const g = new THREE.BufferGeometry(), put = (n: string, a: Float32Array, k: number) => g.setAttribute(n, new THREE.BufferAttribute(a, k)); put("position", c.position, 3); put("normal", c.normal, 3); put("color", c.color, 3); put("puv", c.uv, 2); put("layer", c.layer, 1); g.setIndex(new THREE.BufferAttribute(c.index, 1)); g.computeBoundingSphere(); const s = g.boundingSphere!; return { g, x: s.center.x, z: s.center.z }; }) });
      for (const s of data.solids) if (markSolid(s.id)) city.walls.addPolygon(s.pts, s.top);
      at.current = "";
    };
    w.onerror = (e) => console.warn("The street builder stopped.", e.message);
    return () => { w.terminate(); worker.current = null; for (const r of kept.values()) r.meshes.forEach((m) => m.g.dispose()); kept.clear(); wanted.clear(); at.current = ""; };
  }, [plan, city]);
  const group = useRef<THREE.Group>(null);
  useFrame(({ camera, scene, gl }) => {
    const p = playerRef.current?.position; if (!p) return;
    const gx = Math.floor(p.x / TILE_M), gz = Math.floor(p.z / TILE_M), k = `${gx}_${gz}`;
    if (k !== at.current) {
      at.current = k; const want: string[] = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (plan.squares.has(`${gx + i}_${gz + j}`)) want.push(`${gx + i}_${gz + j}`);
      const far = (q: string) => { const [a, b] = q.split("_").map(Number); return Math.hypot((a + 0.5) * TILE_M - p.x, (b + 0.5) * TILE_M - p.z); }; want.sort((a, b) => far(a) - far(b));
      for (const q of want) if (!store.current.has(q) && !asked.current.has(q) && worker.current) { asked.current.add(q); worker.current.postMessage({ key: q, buildings: plan.squares.get(q), roads: plan.near(q), base: VERGE_Y - 0.185 /* the bare earth lies a little lower than the paved area */ }); }
      // Squares far behind are let go, so memory stays level however long you walk.
      if (store.current.size > KEEP) for (const q of [...store.current.keys()].sort((a, b) => far(b) - far(a)).slice(0, store.current.size - KEEP)) if (!want.includes(q)) { store.current.get(q)!.meshes.forEach((m) => m.g.dispose()); store.current.delete(q); }
      setShown(want.map((q) => store.current.get(q)).filter((r): r is Ready => !!r));
    }
    group.current?.children.forEach((m) => { const c = m.userData as { x: number; z: number }; m.visible = Math.hypot(c.x - camera.position.x, c.z - camera.position.z) < HOUSES_M + 90; });
    if (import.meta.env.DEV) (window as any).__GTA_SCENE__ = scene, (window as any).__GTA_GL__ = gl, (window as any).__WE4_OUTER__ = { ready: store.current.size, waiting: asked.current.size, shown: shown.length };
  });
  return <group ref={group} name="we4-outer">{shown.flatMap((r) => r.meshes.map((m, i) => <mesh key={`${r.key}:${i}`} geometry={m.g} material={photo} userData={{ x: m.x, z: m.z }} castShadow receiveShadow />))}</group>;
}
