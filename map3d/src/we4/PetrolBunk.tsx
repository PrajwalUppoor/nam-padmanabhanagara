import { useEffect, useMemo, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { markSolid } from "@/game/buildingCollision";
import { GROUND_Y } from "@/game/vehicles";
import { getGameHour } from "@/three/DayNightCycle";
import { ATTENDANTS, BUNK, bunkAt, CANOPY, ISLANDS, LINES, MAST, OFFICE, PLANTERS, PUMPS, YAW } from "./bunk";
import { Citizen } from "./Citizen";
import { kitWalls } from "./city";
import { caption, heroDoes, offerDoings } from "./doings";
import { bake, dab } from "./festiveShapes";
import { moodAt } from "./mood";
import { seeded } from "./random";
import { glowTexture } from "./StreetLamps";

const ORANGE = "#e8701c", BLUE = "#1d3f86", WHITE = "#ece9e2", GREY = "#8d8f92", Y = GROUND_Y;
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), pipe = (r: number, h: number, n = 10) => new THREE.CylinderGeometry(r, r, h, n);
function board(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
/** Oil-stained concrete slabs. */
const slab = () => { const t = board(512, 512, (x) => { const r = seeded("forecourt"); x.fillStyle = "#77736c"; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { x.fillStyle = r() < 0.5 ? "rgba(40,38,36,.12)" : "rgba(230,224,212,.08)"; x.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3); } for (let i = 0; i < 16; i++) { const a = r() * 512, b = r() * 512, q = 12 + r() * 46, g = x.createRadialGradient(a, b, 0, a, b, q); g.addColorStop(0, "rgba(24,22,22,.4)"); g.addColorStop(1, "rgba(24,22,22,0)"); x.fillStyle = g; x.fillRect(a - q, b - q, q * 2, q * 2); } x.fillStyle = "rgba(30,28,26,.5)"; for (const k of [0, 256]) { x.fillRect(k, 0, 3, 512); x.fillRect(0, k, 512, 3); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2.5); return t; };
const FONT = `"Nirmala UI", "Noto Sans Kannada", Tunga, Arial, sans-serif`;

function build() {
  const s: THREE.BufferGeometry[] = [], { w, d, y, h } = CANOPY;
  // Canopy: white underside, orange band with a blue line below it.
  s.push(dab(box(w, h - 0.1, d), WHITE, [0, y + h / 2 + 0.05, 0])); for (const [a, b, x, z] of [[w + 0.1, 0.06, 0, d / 2 + 0.02], [w + 0.1, 0.06, 0, -d / 2 - 0.02], [0.06, d + 0.1, w / 2 + 0.02, 0], [0.06, d + 0.1, -w / 2 - 0.02, 0]]) s.push(dab(box(a, h * 0.66, b), ORANGE, [x, y + h * 0.67, z]), dab(box(a, h * 0.34, b), BLUE, [x, y + h * 0.17, z]));
  for (const i of ISLANDS) {
    s.push(dab(box(i.w, 0.16, i.d), "#c9c4b8", [i.x, 0.08, i.z]), dab(box(i.w + 0.02, 0.07, i.d + 0.02), "#e0b21c", [i.x, 0.13, i.z]), dab(box(0.36, y + 0.1, 0.36), WHITE, [i.x, y / 2, i.z]), dab(box(0.38, 0.9, 0.38), BLUE, [i.x, 0.6, i.z]));
    for (const e of [-1, 1]) s.push(dab(pipe(0.06, 0.8), "#e0b21c", [i.x + e * (i.w / 2 - 0.12), 0.5, i.z]));
  }
  for (const p of PUMPS) { s.push(dab(box(0.78, 1.5, 0.5), WHITE, [p.x, 0.91, p.z]), dab(box(0.8, 0.34, 0.52), ORANGE, [p.x, 1.72, p.z]), dab(box(0.8, 0.2, 0.52), BLUE, [p.x, 0.3, p.z]));
    for (const f of [-1, 1]) { s.push(dab(box(0.5, 0.26, 0.02), "#12211a", [p.x, 1.36, p.z + f * 0.26]), dab(box(0.1, 0.26, 0.09), "#1b1b1d", [p.x + 0.25, 1, p.z + f * 0.29], [0.25 * f, 0, 0])); const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(p.x + 0.25, 0.92, p.z + f * 0.31), new THREE.Vector3(p.x + 0.55, 0.05, p.z + f * 0.42), new THREE.Vector3(p.x + 0.41, 1.2, p.z + f * 0.2)); s.push(dab(new THREE.TubeGeometry(c, 10, 0.017, 5), "#1b1b1d")); } }
  // Office: glass front, a door, a counter light.
  const o = OFFICE; s.push(dab(box(o.w, 3, 0.15), "#dcd7cb", [o.x, 1.5, o.z - o.d / 2]), ...[-1, 1].map((e) => dab(box(0.15, 3, o.d), "#dcd7cb", [o.x + (e * o.w) / 2, 1.5, o.z])), dab(box(o.w + 0.5, 0.16, o.d + 0.7), WHITE, [o.x, 3.06, o.z + 0.1]), dab(box(o.w + 0.5, 0.45, 0.08), BLUE, [o.x, 2.9, o.z + o.d / 2 + 0.44]), dab(box(o.w, 0.8, 0.12), "#b9b2a4", [o.x, 0.4, o.z + o.d / 2]), dab(box(o.w, 1.9, 0.05), "#3b4a52", [o.x, 1.75, o.z + o.d / 2]), dab(box(0.95, 2.1, 0.1), "#5b6a72", [o.x - 2.6, 1.05, o.z + o.d / 2 + 0.03])); for (let k = 1; k < 5; k++) s.push(dab(box(0.06, 1.9, 0.09), GREY, [o.x - o.w / 2 + (k * o.w) / 5, 1.75, o.z + o.d / 2 + 0.02]));
  // Air and water by the edge, sand buckets, and the price pillar.
  s.push(dab(box(0.45, 1.3, 0.4), "#b3261e", [-10.4, 0.65, 7]), dab(new THREE.TorusGeometry(0.2, 0.035, 6, 16), "#1b1b1d", [-10.4, 0.9, 7.22]), dab(box(1.8, 0.08, 0.3), GREY, [-9.6, 1.35, -5]), ...[-0.65, 0.65].map((e) => dab(pipe(0.03, 1.35), GREY, [-9.6 + e, 0.67, -5])), ...[-0.6, -0.2, 0.2, 0.6].map((e) => dab(new THREE.CylinderGeometry(0.14, 0.1, 0.26, 10), "#c22a20", [-9.6 + e, 1.12, -5])));
  s.push(dab(box(0.3, 1.6, 0.2), GREY, [-11.4, 0.8, 9.6]), dab(box(1.9, 3.4, 0.3), WHITE, [-11.4, 3.2, 9.6]), dab(box(1.94, 0.35, 0.34), ORANGE, [-11.4, 4.9, 9.6]));
  return bake(s);
}
const planters = () => { const s: THREE.BufferGeometry[] = [], r = seeded("planters"); for (const p of PLANTERS) { const m = new THREE.Matrix4().makeRotationY(p.yaw).setPosition(p.x, Y, p.z), l = [dab(box(0.62, 0.62, 2.1), "#b7b0a3", [0, 0.31, 0]), dab(box(0.66, 0.1, 2.14), r() < 0.5 ? "#d9b120" : "#2b2a2c", [0, 0.6, 0])]; for (let k = 0; k < 7; k++) l.push(dab(new THREE.IcosahedronGeometry(0.24, 0), ["#3f5a2a", "#4c6a30", "#35491f"][k % 3], [(r() - 0.5) * 0.3, 0.76 + r() * 0.2, -0.85 + k * 0.28], [r() * 3, r() * 3, 0], [1, 1.1 + r() * 0.5, 1])); if (r() < 0.6) for (let k = 0; k < 4; k++) l.push(dab(new THREE.OctahedronGeometry(0.06), "#d6487e", [(r() - 0.5) * 0.4, 1.02 + r() * 0.18, (r() - 0.5) * 1.6])); for (const g of l) s.push(g.applyMatrix4(m)); } return bake(s); };
/** A phone mast behind the houses: red and white lattice with dishes. */
const mast = () => { const s: THREE.BufferGeometry[] = [], H = 27, N = 9, wide = (t: number) => 1.1 - 0.75 * t; const beam = (a: number[], b: number[], t: number, c: string) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), D = p.distanceTo(q), g = box(t, t, D), m = new THREE.Matrix4().lookAt(p, q, new THREE.Vector3(0.3, 1, 0.1)).setPosition(p.add(q).multiplyScalar(0.5)); s.push(dab(g, c).applyMatrix4(m)); };
  for (let k = 0; k < N; k++) { const a = wide(k / N), b = wide((k + 1) / N), y0 = (k * H) / N, y1 = ((k + 1) * H) / N, c = k % 2 ? "#d9d6cf" : "#b5342a", A = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; A.forEach(([x, z], i) => { const [x2, z2] = A[(i + 1) % 4]; beam([x * a, y0, z * a], [x * b, y1, z * b], 0.11, c); beam([x * a, y0, z * a], [x2 * b, y1, z2 * b], 0.06, c); beam([x * b, y1, z * b], [x2 * b, y1, z2 * b], 0.06, c); }); }
  for (const [y, a] of [[24, 0], [24, 2.1], [24, 4.2], [21, 1], [21, 3.4]]) s.push(dab(box(0.28, 1.9, 0.16), "#e9e7e2", [Math.sin(a) * 0.75, y, Math.cos(a) * 0.75], [0, a, 0])); s.push(dab(new THREE.CylinderGeometry(0.5, 0.42, 0.25, 16), "#e9e7e2", [0.2, 18.5, 0.9], [1.57, 0, 0]), dab(pipe(0.03, 2.4), GREY, [0, H + 1.2, 0])); return bake(s); };

/** Deve Gowda petrol bunk, open to walk and drive through. */
export default function PetrolBunk({ playerRef }: { playerRef: RefObject<THREE.Group | null> }) {
  const [near, setNear] = useState(false);
  const kit = useMemo(() => {
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), name = board(1420, 80, (x) => { x.fillStyle = ORANGE; x.fillRect(0, 0, 1420, 80); x.fillStyle = "#fff"; x.textBaseline = "middle"; x.textAlign = "center"; x.font = `800 60px ${FONT}`; x.fillText("ದೇವೇಗೌಡ ಪೆಟ್ರೋಲ್ ಬಂಕ್     DEVE GOWDA PETROL BUNK", 710, 44, 1380); });
    const price = board(256, 420, (x) => { x.fillStyle = "#f3f0e8"; x.fillRect(0, 0, 256, 420); x.textAlign = "center"; x.fillStyle = BLUE; x.font = `800 58px ${FONT}`; x.fillText("DG", 128, 64); x.font = `700 30px ${FONT}`; x.fillText("ಪೆಟ್ರೋಲ್", 128, 126); x.fillText("ಡೀಸೆಲ್", 128, 238); x.fillText("ಗಾಳಿ  ·  AIR", 128, 350); x.fillStyle = "#17191c"; x.fillRect(38, 142, 180, 54); x.fillRect(38, 254, 180, 54); x.fillStyle = "#ff8a2a"; x.font = "700 42px monospace"; x.fillText("102.9", 128, 184); x.fillText("88.9", 128, 296); x.fillStyle = "#2c7a3c"; x.font = `700 30px ${FONT}`; x.fillText("FREE", 128, 392); });
    const lit = (map: THREE.Texture) => new THREE.MeshStandardMaterial({ map, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.1, roughness: 0.5 });
    const lamps: THREE.BufferGeometry[] = []; for (const x of [-7.5, -2.5, 2.5, 7.5]) for (const z of [-5, 1.6, 7]) lamps.push(box(1.3, 0.05, 0.4).toNonIndexed().translate(x, CANOPY.y - 0.01, z));
    return { paint, solid: build(), planters: planters(), mast: mast(), name: lit(name), price: lit(price), ground: new THREE.MeshStandardMaterial({ map: slab(), roughness: 0.9 }), lamps: bake(lamps), lamp: new THREE.MeshBasicMaterial({ toneMapped: false }), pool: new THREE.MeshBasicMaterial({ map: glowTexture(), color: "#dfe9ff", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }) };
  }, []);
  useEffect(() => () => { for (const g of [kit.solid, kit.planters, kit.mast, kit.lamps]) g.dispose(); for (const m of [kit.name, kit.price, kit.ground, kit.pool]) { m.map?.dispose(); m.dispose(); } kit.paint.dispose(); kit.lamp.dispose(); }, [kit]);
  useEffect(() => { const t = setInterval(() => { const w = kitWalls(); if (!w) return; clearInterval(t); if (!markSolid("bunk")) return; const rect = (x: number, z: number, a: number, b: number, top: number) => w.addPolygon([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => bunkAt(x + (i * a) / 2, z + (j * b) / 2)), Y + top);
    for (const i of ISLANDS) rect(i.x, i.z, 3.6, 0.6, 2); rect(OFFICE.x, OFFICE.z, OFFICE.w, OFFICE.d, 3); rect(-11.4, 9.6, 1.9, 0.3, 5); rect(-10.4, 7, 0.45, 0.4, 1.3); for (const p of PLANTERS) { const s = Math.sin(p.yaw), c = Math.cos(p.yaw); w.addSegment({ x: p.x - s * 0.75, z: p.z - c * 0.75 }, { x: p.x + s * 0.75, z: p.z + c * 0.75 }, 0.31, Y + 0.8); } w.addPolygon([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => ({ x: MAST.x + i * 1.15, z: MAST.z + j * 1.15 })), Y + 27); }, 500); return () => clearInterval(t); }, []);
  useEffect(() => { let n = 0; return offerDoings((p) => { if (!PUMPS.some((q) => { const a = bunkAt(q.x, q.z); return Math.hypot(a.x - p.x, a.z - p.z) < 1.9; })) return null; return { id: "bunk", prompt: "Talk to the petrol bunk staff", run: () => { heroDoes("talk", 2200); caption(LINES[n++ % LINES.length]); } }; }); }, []);
  useFrame(() => {
    const p = playerRef.current?.position; if (!p) return; const now = Math.hypot(p.x - BUNK.x, p.z - BUNK.z) < 280; if (now !== near) setNear(now); if (!now) return;
    const k = THREE.MathUtils.clamp((2.1 - moodAt(getGameHour()).sun) / 1.4, 0, 1); kit.lamp.color.setRGB(0.8 + k * 3.4, 0.82 + k * 3.5, 0.84 + k * 3.7); kit.pool.opacity = k * 0.42; kit.name.emissiveIntensity = kit.price.emissiveIntensity = 0.08 + k * 0.9;
  });
  if (!near) return null; const { w, d, y, h } = CANOPY;
  return <group name="petrol-bunk">
    <group position={[BUNK.x, Y, BUNK.z]} rotation={[0, YAW, 0]}>
      <mesh geometry={kit.solid} material={kit.paint} castShadow receiveShadow /><mesh geometry={kit.lamps} material={kit.lamp} />
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={kit.ground} receiveShadow><planeGeometry args={[w + 3, d + 2.4]} /></mesh>
      <mesh position={[0, 0.06, 1]} rotation={[-Math.PI / 2, 0, 0]} material={kit.pool} renderOrder={3}><planeGeometry args={[30, 26]} /></mesh>
      {[1, -1].map((s) => <mesh key={s} position={[0, y + h * 0.67, s * (d / 2 + 0.07)]} rotation={[0, s > 0 ? 0 : Math.PI, 0]} material={kit.name}><planeGeometry args={[11, 0.62]} /></mesh>)}
      {[1, -1].map((s) => <mesh key={s} position={[-11.4, 3.2, 9.6 + s * 0.16]} rotation={[0, s > 0 ? 0 : Math.PI, 0]} material={kit.price}><planeGeometry args={[1.8, 3]} /></mesh>)}
    </group>
    <mesh geometry={kit.planters} material={kit.paint} castShadow receiveShadow /><mesh geometry={kit.mast} material={kit.paint} position={[MAST.x, Y, MAST.z]} castShadow />
    {ATTENDANTS.map((a, i) => <Citizen key={i} reach={70} looks={{ shirt: "#1d3f86", pants: "#26282e", height: i ? 1.66 : 1.72 }} now={() => ({ x: a.x, y: Y, z: a.z, yaw: a.yaw, speed: 0, mode: i ? "wait" : "vendor" })} />)}
  </group>;
}
