import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { unproject } from "@/game/geo";
import { markSolid } from "@/game/buildingCollision";
import { GROUND_Y } from "@/game/vehicles";
import { getGameHour, setGameHour } from "@/three/DayNightCycle";
import { useFrozen } from "@/ui/shell/shellStore";
import { FACE, FLOWERS, HEDGES, LAMPS, PARK, RAILS, SCENE_LINES, SCENE_S, sceneAt, SEATS, TILED, TREES } from "./banagiri";
import { Citizen, type Looks } from "./Citizen";
import { kitWalls } from "./city";
import { caption, closeUp, heroDoes, heroPath, offerDoings } from "./doings";
import { bake, dab } from "./festiveShapes";
import LeafyTrees from "./LeafyTrees";
import { moodAt } from "./mood";
import { seeded } from "./random";
import { glowTexture } from "./StreetLamps";
import type { P } from "./walls";

const Y = GROUND_Y, NEAR_M = 260;
/** Checked paving in washed pink and yellow, four tiles to a repeat. */
function checks() {
  const S = 256, c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d")!, r = seeded("tiles");
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const k = 0.9 + r() * 0.16, [a, b, d] = (i + j) % 2 ? [196, 160, 88] : [178, 112, 104]; x.fillStyle = `rgb(${a * k},${b * k},${d * k})`; x.fillRect(i * 64, j * 64, 64, 64); x.fillStyle = "rgba(70,56,48,.55)"; x.fillRect(i * 64, j * 64, 64, 2.5); x.fillRect(i * 64, j * 64, 2.5, 64); }
  for (let i = 0; i < 2600; i++) { x.fillStyle = r() < 0.5 ? "rgba(60,44,34,.10)" : "rgba(255,244,224,.08)"; x.fillRect(r() * S, r() * S, 1 + r() * 4, 1 + r() * 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
/** Short park grass, worn where people sit. */
function lawn() {
  const S = 512, c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d")!, r = seeded("lawn"); x.fillStyle = "#56662f"; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 26; i++) { const px = r() * S, py = r() * S, q = 30 + r() * 60; for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, q); const col = i % 3 ? "74,92,38" : "122,108,66"; g.addColorStop(0, `rgba(${col},.45)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(px + ox - q, py + oy - q, q * 2, q * 2); } }
  for (let i = 0; i < 24000; i++) { x.fillStyle = `hsla(${62 + r() * 34},${26 + r() * 26}%,${16 + r() * 27}%,.55)`; x.fillRect(r() * S, r() * S, 1, 2 + r() * 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function flat(pts: P[], y: number, tile: number) { const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z)))); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { p.setY(i, y); uv[i * 2] = p.getX(i) / tile; uv[i * 2 + 1] = p.getZ(i) / tile; } g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return g; }
/** A paved strip with neat corners, tiles running along it. */
function strip({ pts, w }: { pts: P[]; w: number }, y: number) {
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [], T = 1.6; let s = 0;
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = (u: P, v: P) => { const l = Math.hypot(v.x - u.x, v.z - u.z) || 1; return [(v.x - u.x) / l, (v.z - u.z) / l]; }, e = i ? d(a, p) : d(p, b), f = i < pts.length - 1 ? d(p, b) : e, n = [-(e[1] + f[1]), e[0] + f[0]], l = Math.hypot(n[0], n[1]) || 1, m = [n[0] / l, n[1] / l], k = Math.min(2, 1 / Math.max(0.3, m[0] * -e[1] + m[1] * e[0])) * (w / 2);
    if (i) s += Math.hypot(p.x - a.x, p.z - a.z); for (const q of [1, -1]) { pos.push(p.x + m[0] * k * q, y, p.z + m[1] * k * q); uv.push((q * w) / 2 / T, s / T); nor.push(0, 1, 0); }
    if (i) { const c = i * 2; idx.push(c - 2, c - 1, c + 1, c - 2, c + 1, c); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), pipe = (r: number, h: number, n = 8) => new THREE.CylinderGeometry(r, r, h, n);
/** Benches, handrails, lamp posts, hedges and flower beds, baked into one piece. */
function furniture() {
  const out: THREE.BufferGeometry[] = [], STEEL = "#b9bec4", BLUE = "#a9c6d8", POST = "#4b3a66", r = seeded("banagiri-things");
  for (const s of SEATS) { const q = new THREE.Matrix4().makeRotationY(s.yaw).setPosition(s.x, Y, s.z), l = [dab(box(1.7, 0.06, 0.46), BLUE, [0, 0.45, 0]), dab(box(1.7, 0.52, 0.05), BLUE, [0, 0.73, -0.25], [-0.14, 0, 0]), ...[-0.7, 0.7].flatMap((x) => [dab(box(0.1, 0.44, 0.42), "#e6e3da", [x, 0.22, 0]), dab(box(0.06, 0.5, 0.05), "#e6e3da", [x, 0.7, -0.28], [-0.14, 0, 0])])]; for (const g of l) out.push(g.applyMatrix4(q)); }
  for (const pts of RAILS) for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.z - a.z), yaw = Math.atan2(b.x - a.x, b.z - a.z), n = Math.round(L / 1.9), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; out.push(dab(box(0.26, 0.3, L), "#b8896f", [mx, Y + 0.13, mz], [0, yaw, 0]));
    for (const [h, t] of [[1.08, 0.028], [0.78, 0.016], [0.52, 0.016]]) out.push(dab(pipe(t, L), STEEL, [0, 0, 0], [Math.PI / 2, 0, 0]).applyMatrix4(new THREE.Matrix4().makeRotationY(yaw).setPosition(mx, Y + h, mz)));
    for (let k = 0; k <= n; k++) out.push(dab(pipe(0.026, 0.84), STEEL, [a.x + ((b.x - a.x) * k) / n, Y + 0.67, a.z + ((b.z - a.z) * k) / n]));
  }
  for (const l of LAMPS) out.push(dab(pipe(0.13, 0.5), POST, [l.x, Y + 0.25, l.z]), dab(new THREE.CylinderGeometry(0.045, 0.065, 3, 8), POST, [l.x, Y + 1.9, l.z]), dab(pipe(0.1, 0.07), POST, [l.x, Y + 3.42, l.z]));
  // Clipped hedges: rows of slightly uneven blocks, darker at the bottom.
  for (const pts of HEDGES) for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(L / 0.36)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, h = 0.62 + r() * 0.12, g = new THREE.IcosahedronGeometry(0.43, 1), c = ["#3c4f24", "#445a28", "#36481f"][Math.floor(r() * 3)]; out.push(dab(g, c, [a.x + (b.x - a.x) * t, Y + h * 0.46, a.z + (b.z - a.z) * t], [r() * 6, r() * 6, r() * 6], [1, h * 1.15, 1])); } }
  for (const f of FLOWERS) { out.push(dab(new THREE.TorusGeometry(1.5, 0.12, 6, 20), "#c9b8a2", [f.x, Y + 0.06, f.z], [Math.PI / 2, 0, 0]), dab(new THREE.CircleGeometry(1.45, 18), "#4a3a28", [f.x, Y + 0.05, f.z], [-Math.PI / 2, 0, 0])); for (let i = 0; i < 60; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * 1.35, h = 0.16 + r() * 0.22; out.push(dab(new THREE.OctahedronGeometry(0.1), "#46602b", [f.x + Math.sin(a) * q, Y + h * 0.6, f.z + Math.cos(a) * q], [r() * 3, r() * 3, 0], [1.1, 1.2, 1.1]), dab(new THREE.OctahedronGeometry(0.055), ["#d8452e", "#e8a91f", "#d65f9a", "#f0e6d2"][Math.floor(r() * 4)], [f.x + Math.sin(a) * q, Y + h + 0.05, f.z + Math.cos(a) * q], [r() * 3, 0, 0])); } }
  return bake(out);
}
const VISITORS: { seat: number; side: number; looks: Looks }[] = [
  { seat: 1, side: -0.36, looks: { shirt: "#e8e2d2", pants: "#5b5a60", height: 1.68 } }, { seat: 1, side: 0.36, looks: { shirt: "#9c3f5a", pants: "#7d2a45", border: "#d9a21b", woman: true, robe: "saree", height: 1.58 } },
  { seat: 5, side: -0.3, looks: { shirt: "#355f8c", pants: "#30343c", height: 1.74 } }, { seat: 5, side: 0.42, looks: { shirt: "#8c7a35", pants: "#2c3a4c", height: 1.71 } }];
const onSeat = (i: number, side: number) => { const s = SEATS[i]; return { x: s.x + Math.cos(s.yaw) * side + Math.sin(s.yaw) * 0.13, z: s.z - Math.sin(s.yaw) * side + Math.cos(s.yaw) * 0.13, yaw: s.yaw }; };

/** Banagiri Park, and half a minute on its bench while the sun goes down beside Promont. */
export default function BanagiriPark({ playerRef }: { playerRef: RefObject<THREE.Group | null> }) {
  const frozen = useFrozen(), [near, setNear] = useState(false), scene = useRef<{ t: number; seat: number; said: number } | null>(null);
  const kit = useMemo(() => {
    const m = new THREE.Matrix4(), globes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.21, 16, 12), new THREE.MeshBasicMaterial({ toneMapped: false }), LAMPS.length), pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTexture(), color: "#ffc27a", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6 }), LAMPS.length);
    LAMPS.forEach((l, i) => { globes.setMatrixAt(i, m.makeTranslation(l.x, Y + 3.64, l.z)); pools.setMatrixAt(i, m.makeTranslation(l.x, Y + 0.05, l.z)); }); globes.computeBoundingSphere(); pools.computeBoundingSphere(); pools.renderOrder = 3;
    return { grass: flat(PARK, Y + 0.012, 7), tiles: TILED.map((s, i) => strip(s, Y + 0.024 + i * 0.003)), things: furniture(), globes, pools, lawnMat: new THREE.MeshStandardMaterial({ map: lawn(), color: "#b9b59a", roughness: 0.97 }), tileMat: new THREE.MeshStandardMaterial({ map: checks(), roughness: 0.62, side: THREE.DoubleSide }), paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), trees: TREES.map((t) => unproject(t.x, -t.z)) };
  }, []);
  useEffect(() => () => { [kit.grass, ...kit.tiles, kit.things, kit.globes.geometry, kit.pools.geometry].forEach((g) => g.dispose()); for (const m of [kit.lawnMat, kit.tileMat, kit.pools.material as THREE.MeshBasicMaterial]) { m.map?.dispose(); m.dispose(); } kit.paint.dispose(); (kit.globes.material as THREE.Material).dispose(); kit.globes.dispose(); kit.pools.dispose(); }, [kit]);
  useEffect(() => { const t = setInterval(() => { const w = kitWalls(); if (!w) return; clearInterval(t); if (!markSolid("banagiri")) return;
    for (const l of RAILS) for (let i = 1; i < l.length; i++) w.addSegment(l[i - 1], l[i], 0.08, Y + 1.1); for (const l of HEDGES) for (let i = 1; i < l.length; i++) w.addSegment(l[i - 1], l[i], 0.38, Y + 0.7);
    for (const s of SEATS) { const c = Math.cos(s.yaw) * 0.85, n = Math.sin(s.yaw) * 0.85, b = { x: s.x - Math.sin(s.yaw) * 0.26, z: s.z - Math.cos(s.yaw) * 0.26 }; w.addSegment({ x: b.x - c, z: b.z + n }, { x: b.x + c, z: b.z - n }, 0.03, Y + 0.9); } for (const p of TREES) w.addSegment({ x: p.x - 0.1, z: p.z }, { x: p.x + 0.1, z: p.z }, 0.22, Y + 4); }, 500); return () => clearInterval(t); }, []);
  const stop = () => { if (!scene.current) return; scene.current = null; document.body.classList.remove("watching"); heroPath.at = null; closeUp.until = 0; closeUp.fov = 0; closeUp.show = false; };
  useEffect(() => {
    const off = offerDoings((p) => { if (scene.current) return null; let best = -1, d = 2; SEATS.forEach((s, i) => { if (VISITORS.some((v) => v.seat === i)) return; const q = Math.hypot(p.x - s.x, p.z - s.z); if (q < d) { d = q; best = i; } }); if (best < 0) return null; const h = getGameHour(), soon = h > 16 && h < 18.3;
      return { id: `bench${best}`, prompt: soon ? "Sit and watch the sunset" : "Sit until the sunset", run: () => { scene.current = { t: 0, seat: best, said: 0 }; document.body.classList.add("watching"); } }; });
    const key = (e: KeyboardEvent) => { if (scene.current && scene.current.t > 1.2 && ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) stop(); };
    window.addEventListener("keydown", key); return () => { off(); window.removeEventListener("keydown", key); stop(); };
  }, []);
  useFrame((_, dt) => {
    const p = playerRef.current?.position; if (!p) return; const now = Math.hypot(p.x - SEATS[3].x, p.z - SEATS[3].z) < NEAR_M; if (now !== near) setNear(now);
    const dark = THREE.MathUtils.clamp((2.25 - moodAt(getGameHour()).sun) / 1.2, 0, 1); (kit.globes.material as THREE.MeshBasicMaterial).color.setRGB(0.82 + dark * 3.4, 0.8 + dark * 2.4, 0.74 + dark * 1.4); (kit.pools.material as THREE.MeshBasicMaterial).opacity = dark * 0.26; kit.pools.visible = dark > 0.01;
    const s = scene.current; if (!s) return; if (!frozen) s.t += Math.min(dt, 0.1); if (s.t >= SCENE_S) return stop();
    const q = sceneAt(s.t), at = onSeat(s.seat, 0), fx = Math.sin(FACE), fz = Math.cos(FACE), side = 0.95; setGameHour(q.hour); heroPath.at = at; heroDoes("sit", 300);
    closeUp.until = performance.now() + 200; closeUp.show = true; closeUp.fov = q.fov; closeUp.from = [at.x - fx * q.back + fz * side, Y + q.high, at.z - fz * q.back - fx * side]; closeUp.at = [at.x + fx * 60 + fz * 10, Y + 5.6, at.z + fz * 60 - fx * 10];
    if (s.said < SCENE_LINES.length && s.t > SCENE_LINES[s.said][0]) caption(SCENE_LINES[s.said++][1], 5200);
    if (import.meta.env.DEV) (window as any).__WE4_SUNSET__ = { t: s.t, hour: q.hour };
  });
  if (!near) return null;
  return <group name="banagiri-park">
    <mesh geometry={kit.grass} material={kit.lawnMat} receiveShadow />{kit.tiles.map((g, i) => <mesh key={i} geometry={g} material={kit.tileMat} receiveShadow />)}
    <mesh geometry={kit.things} material={kit.paint} castShadow receiveShadow /><primitive object={kit.globes} /><primitive object={kit.pools} /><LeafyTrees trees={kit.trees} />
    {VISITORS.map((v, i) => <Citizen key={i} looks={v.looks} reach={70} now={() => ({ ...onSeat(v.seat, v.side), y: Y, speed: 0, mode: "sit" })} />)}
  </group>;
}
