import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { createLocomotionState, evaluateLocomotion } from "@/game/animationEngine";
import { GROUND_Y } from "@/game/vehicles";
import { useCarStore } from "@/state/carStore";
import { getGameHour } from "@/three/DayNightCycle";
import { TexturedHuman } from "@/three/TexturedHuman";
import { caption, heroDoes, offerDoings } from "./doings";
import { counterOffer } from "./places";
import { lanesFrom, StreetLife, type Actor } from "./streetLife";
import type { DressedCity } from "./city";

const SHIRTS = ["#8f3b2e", "#3d5a80", "#c9b458", "#5b7553", "#7a4e7e", "#b8b2a4", "#27666b", "#a65e2e", "#d9d4c7"], PANTS = ["#2b3140", "#4a4238", "#5c6066", "#23303c", "#6b5a45"];
const dressed = (look: number) => ({ shirt: SHIRTS[look % SHIRTS.length], pants: PANTS[(look >> 3) % PANTS.length] });

/** Vendors, quarrels with an audience, garbage dumpers, and what F does at shop counters. */
export default function StreetLifeLayer({ city, roads, playerRef }: { city: DressedCity; roads: any[]; playerRef: React.RefObject<THREE.Group | null> }) {
  const life = useMemo(() => new StreetLife(lanesFrom(roads), city.walls, String(Date.now())), [city, roads]);
  const [cast, setCast] = useState<string[]>([]), [marks, setMarks] = useState(0), names = useRef("");
  useEffect(() => {
    if (import.meta.env.DEV) (window as any).__WE4_LIFE__ = life;
    const pay = (cash: number, heal: number) => { const s = useCarStore.getState(); if (cash) s.setCash(s.cash + cash); if (heal) s.setHealth(Math.min(100, s.health + heal)); };
    const short = (price: number) => useCarStore.getState().cash < price && (caption("Not enough money for that."), true);
    const a = offerDoings((p) => {
      const o = life.offer(p); if (!o) return null;
      return { ...o, run: () => { if (/Buy/.test(o.prompt) && short(40)) return; const r = life.act(o.id); if (!r) return; pay(r.cash, r.heal); caption(r.text); heroDoes(r.cash < 0 ? "eat" : "talk", 1800); } };
    });
    const b = offerDoings((p) => {
      for (const room of city.rooms) {
        if (!room.place || !room.counter || Math.hypot(room.counter.x - p.x, room.counter.z - p.z) > 2.3) continue;
        const o = counterOffer(room.place.id, getGameHour()); if (!o) continue;
        return { id: `counter:${room.place.id}`, prompt: o.prompt, run: () => { if (short(o.price)) return; pay(-o.price, o.heal); caption(o.reply); heroDoes(/coffee|milk|Horlicks/.test(o.prompt) ? "drink" : /doctor/.test(o.prompt) ? "talk" : "eat", 2600); } };
      }
      return null;
    });
    return () => { a(); b(); };
  }, [life, city]);
  useFrame((_, dt) => {
    const p = playerRef.current?.position; if (!p) return; life.update(Math.min(dt, 0.1), p);
    const now = life.actors.map((a) => a.id).join(); if (now !== names.current) { names.current = now; setCast(life.actors.map((a) => a.id)); }
    if (life.rangoli.length !== marks) setMarks(life.rangoli.length);
  });
  return (
    <group name="we4-street-life">
      {cast.map((id) => { const a = life.actors.find((q) => q.id === id); return a ? (a.role === "bag" ? <Bag key={id} at={[a.x, GROUND_Y, a.z]} /> : <Suspense key={id} fallback={null}><Person a={a} life={life} /></Suspense>) : null; })}
      {life.rangoli.slice(0, marks).map((p, i) => <Rangoli key={i} x={p.x} z={p.z} />)}
    </group>
  );
}

function Person({ a, life }: { a: Actor; life: StreetLife }) {
  const g = useRef<THREE.Group>(null), bag = useRef<THREE.Group>(null), phone = useRef<THREE.Group>(null), state = useRef(createLocomotionState()), pose = useRef(evaluateLocomotion(state.current, 0)), outfit = useMemo(() => dressed(a.look), [a.look]);
  const [line, setLine] = useState<string | null>(null);
  useFrame(({ camera }, dt) => {
    // The actor object is stable for as long as it is in the cast.
    if (!g.current) return; g.current.position.set(a.x, GROUND_Y, a.z); g.current.rotation.y = a.yaw;
    const d = camera.position.distanceTo(g.current.position); g.current.visible = d < 95;
    const s = state.current; s.speed = a.speed; s.isSprinting = a.mode === "run"; s.mode = a.mode === "walk" || a.mode === "run" ? "idle" : a.mode; pose.current = evaluateLocomotion(s, Math.min(dt, 0.05));
    if (bag.current) bag.current.visible = a.mode === "carry"; if (phone.current) phone.current.visible = a.mode === "film";
    const text = a.say && d < 26 ? a.say : null; if (text !== line) setLine(text);
  });
  void life;
  return (
    <group ref={g}>
      <TexturedHuman height={1.64 + (a.look % 17) / 100} poseRef={pose} outfit={outfit} ground={0} />
      {a.role === "litterer" && <group ref={bag} position={[0.02, 0.86, 0.3]}><Sack size={0.24} /></group>}
      {a.role === "watcher" && <group ref={phone} position={[-0.14, 1.5, 0.44]}>
        <mesh castShadow><boxGeometry args={[0.16, 0.078, 0.01]} /><meshStandardMaterial color="#101114" roughness={0.3} /></mesh>
        <mesh position={[0, 0, -0.006]} rotation={[0, Math.PI, 0]}><planeGeometry args={[0.148, 0.068]} /><meshStandardMaterial color="#223" emissive="#9fc4ff" emissiveIntensity={0.9} /></mesh>
      </group>}
      {a.role === "veg" && <Cart kind="veg" />}{a.role === "scrap" && <Cart kind="scrap" />}
      {line && <Html center position={[0, 2.02, 0]} distanceFactor={9} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}><div style={{ background: "rgba(18,14,10,.78)", color: "#f6e7c8", font: "600 15px system-ui, sans-serif", padding: "4px 10px", borderRadius: 4, whiteSpace: "nowrap" }}>{line}</div></Html>}
    </group>
  );
}

function Sack({ size }: { size: number }) {
  return <><mesh castShadow scale={[1, 0.85, 0.9]}><icosahedronGeometry args={[size, 1]} /><meshStandardMaterial color="#17181a" roughness={0.38} flatShading /></mesh><mesh position={[0, size * 0.9, 0]}><coneGeometry args={[size * 0.28, size * 0.5, 6]} /><meshStandardMaterial color="#17181a" roughness={0.4} /></mesh></>;
}
function Bag({ at }: { at: [number, number, number] }) {
  return <group position={at}><group position={[0, 0.2, 0]}><Sack size={0.26} /></group><group position={[0.36, 0.13, 0.12]}><Sack size={0.16} /></group>
    {[[0.2, -0.3, "#c9c3b2"], [-0.32, 0.2, "#a4492f"], [-0.15, -0.38, "#d8d5cb"], [0.5, -0.1, "#3e6a8a"]].map(([x, z, c], i) => <mesh key={i} position={[x as number, 0.012, z as number]} rotation={[-Math.PI / 2, 0, i * 1.3]}><planeGeometry args={[0.2, 0.13]} /><meshStandardMaterial color={c as string} side={THREE.DoubleSide} /></mesh>)}</group>;
}

const HEAPS: [string, number, number, number][] = [["#c8321f", -0.36, 0.28, 0.05], ["#e07a1f", 0, 0.28, 0.04], ["#4f7d2c", 0.36, 0.28, 0.055], ["#6b2d5c", -0.36, -0.26, 0.05], ["#d9d2b0", 0, -0.26, 0.045], ["#7fa33a", 0.36, -0.26, 0.05]];
/** A four-wheeled push cart, ahead of whoever pushes it. */
function Cart({ kind }: { kind: "veg" | "scrap" }) {
  const heaps = useMemo(() => HEAPS.map(([color, x, z, r]) => {
    const n = 26, m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshStandardMaterial({ color, roughness: 0.55 }), n), q = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { const a = i * 2.4, d = Math.sqrt(i / n) * 0.15; m.setMatrixAt(i, q.makeTranslation(x + Math.cos(a) * d, 0.84 + (0.15 - d) * 0.75, z + Math.sin(a) * d)); }
    m.castShadow = true; return m;
  }), []);
  useEffect(() => () => heaps.forEach((m) => { m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.dispose(); }), [heaps]);
  const wood = <meshStandardMaterial color="#6f4a2c" roughness={0.85} />;
  return (
    <group position={[0, 0, 1.02]}>
      <mesh castShadow receiveShadow position={[0, 0.76, 0]}><boxGeometry args={[1.15, 0.06, 1.1]} />{wood}</mesh>
      {[-0.56, 0.56].map((x) => <mesh key={x} position={[x, 0.84, 0]}><boxGeometry args={[0.035, 0.12, 1.1]} />{wood}</mesh>)}{[-0.54, 0.54].map((z) => <mesh key={z} position={[0, 0.84, z]}><boxGeometry args={[1.15, 0.12, 0.035]} />{wood}</mesh>)}
      {[[-0.5, 0.4], [0.5, 0.4], [-0.5, -0.4], [0.5, -0.4]].map(([x, z], i) => <group key={i} position={[x, 0.29, z]} rotation={[0, Math.PI / 2, 0]}><mesh castShadow><torusGeometry args={[0.26, 0.022, 6, 20]} /><meshStandardMaterial color="#1c1c1e" /></mesh>{[0, 1, 2].map((k) => <mesh key={k} rotation={[0, 0, (k * Math.PI) / 3]}><boxGeometry args={[0.5, 0.012, 0.012]} /><meshStandardMaterial color="#8d8f92" metalness={0.6} roughness={0.4} /></mesh>)}<mesh position={[0, 0.23, 0]}><boxGeometry args={[0.04, 0.46, 0.04]} />{wood}</mesh></group>)}
      <mesh position={[0, 0.95, -0.66]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.018, 0.018, 0.9, 8]} /><meshStandardMaterial color="#8d8f92" metalness={0.6} roughness={0.4} /></mesh>
      {kind === "veg" ? heaps.map((m, i) => <primitive key={i} object={m} />) : <>
        {[0, 1, 2, 3].map((i) => <mesh key={i} castShadow position={[-0.3 + (i % 2) * 0.05, 0.86 + i * 0.1, 0.2]} rotation={[0, i * 0.09, 0]}><boxGeometry args={[0.44, 0.09, 0.58]} /><meshStandardMaterial color={["#c9c4b4", "#bdb7a5", "#d3cfc2", "#b9b2a0"][i]} roughness={0.95} /></mesh>)}
        <mesh castShadow position={[0.28, 1.02, 0.2]} scale={[1, 1.2, 1]}><icosahedronGeometry args={[0.27, 1]} /><meshStandardMaterial color="#a88f63" roughness={1} flatShading /></mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => <mesh key={i} castShadow position={[-0.4 + i * 0.15, 0.93, -0.34]}><cylinderGeometry args={[0.022, 0.036, 0.27, 8]} /><meshStandardMaterial color={i % 2 ? "#3f6b34" : "#6e3b16"} roughness={0.12} transparent opacity={0.85} /></mesh>)}
      </>}
    </group>
  );
}

let kolam: THREE.CanvasTexture | null = null;
/** White dots and looping lines with coloured petals, drawn once. */
export function rangoliTexture() {
  if (kolam) return kolam; const c = document.createElement("canvas"); c.width = c.height = 512; const x = c.getContext("2d")!; x.translate(256, 256); x.lineCap = "round";
  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 8; i++) { x.save(); x.rotate((i / 8) * Math.PI * 2 + ring * 0.39); x.beginPath(); const r = 60 + ring * 62; x.moveTo(r - 45, 0); x.quadraticCurveTo(r, -34, r + 45, 0); x.quadraticCurveTo(r, 34, r - 45, 0); x.fillStyle = ["rgba(214,60,92,.8)", "rgba(240,178,40,.8)", "rgba(60,130,190,.75)"][ring]; x.fill(); x.lineWidth = 6; x.strokeStyle = "rgba(255,252,242,.95)"; x.stroke(); x.beginPath(); x.arc(r + 58, 0, 6, 0, 7); x.fillStyle = "#fffdf5"; x.fill(); x.restore(); }
  kolam = new THREE.CanvasTexture(c); kolam.colorSpace = THREE.SRGBColorSpace; kolam.anisotropy = 8; return kolam;
}
function Rangoli({ x, z }: { x: number; z: number }) {
  return <mesh position={[x, GROUND_Y + 0.012, z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[1.7, 1.7]} /><meshStandardMaterial map={rangoliTexture()} transparent depthWrite={false} roughness={0.95} polygonOffset polygonOffsetFactor={-3} /></mesh>;
}
