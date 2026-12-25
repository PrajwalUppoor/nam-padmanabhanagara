import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { createLocomotionState, evaluateLocomotion, type LocomotionMode } from "@/game/animationEngine";
import { getFrameInput } from "@/game/input";
import { unproject } from "@/game/geo";
import { GROUND_Y } from "@/game/vehicles";
import { useCarStore } from "@/state/carStore";
import { useSettingsStore } from "@/state/settingsStore";
import { getGameHour, setGameHour } from "@/three/DayNightCycle";
import { TexturedHuman } from "@/three/TexturedHuman";
import { useFrozen, useShell } from "@/ui/shell/shellStore";
import { OPEN_PLOTS, parseGeometry } from "./area";
import Blossom from "./Blossom";
import type { DressedCity } from "./city";
import { BPM, dancer, DandiyaBand, beatNow } from "./dandiya";
import { caption, closeUp, heroDoes, heroPath, offerDoings, skyward, throwing } from "./doings";
import { useFestival } from "./festival";
import { bake, chariot, diya, dollDisplay, doorGarland, flare, garland, hem, kurta, dab, pandal } from "./festiveShapes";
import { cracker, CRACKERS, Fireworks, type Cracker, type Lit } from "./fireworks";
import { HOLI, Holi, type Player } from "./holi";
import { moodAt } from "./mood";
import { seeded } from "./random";
import type { Room } from "./rooms";
import { displayAt, festivalHomes, hang, sag, seasonInfo, streetStrings, type Season } from "./seasons";
import { CrackerSound, Sparks } from "./sparks";
import { toWorld } from "./streetBuilder";
import { roadCarriagewayWidth } from "@/game/roadWidth";
import { glowTexture } from "./StreetLamps";

// The clear grass in Lakshmikanta Park, away from the trees and the temple.
const PARK = toWorld({ lat: 12.918134, lng: 77.557552 }), GROUND = toWorld(OPEN_PLOTS[0]), STAGE = { x: GROUND.x, z: GROUND.z + 13 };
const night = () => THREE.MathUtils.clamp((1.7 - moodAt(getGameHour()).sun) / 1.2, 0, 1);
const painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide });
type Me = { x: number; z: number; y: number };
type Props = { city: DressedCity; roads: any[]; playerRef: RefObject<THREE.Group | null> };

export default function SeasonLayer({ city, roads, playerRef }: Props) {
  const season = useSettingsStore((s) => s.season) as Season, playing = useShell((s) => s.phase === "playing"), info = seasonInfo(season);
  useEffect(() => { if (playing) setGameHour(info.hour); }, [season, playing, info.hour]);
  const homes = useMemo(() => festivalHomes(city.rooms, season, toWorld({ lat: 12.9181, lng: 77.5574 })), [city, season]);
  useEffect(() => {
    const seen = useFestival.getState().seen[season] ?? []; useFestival.setState({ total: homes.length, marks: homes.map((h) => ({ ...unproject(h.door.x, -h.door.z), done: seen.includes(h.id) })) });
    return () => useFestival.setState({ total: 0, marks: [] });
  }, [homes, season]);
  useEffect(() => { if (import.meta.env.DEV) (window as any).__WE4_HOMES__ = homes; }, [homes]);
  const lamp = useRef<THREE.PointLight>(null), glow = useRef<THREE.PointLight>(null);
  // Always the same two lights, moved to where they are needed, so nothing has to be rebuilt when a festival starts.
  useFrame(() => { const p = playerRef.current?.position, l = lamp.current; if (!p || !l) return; let best: Room | null = null, d = 14; for (const h of homes) { const q = Math.hypot(h.spot.x - p.x, h.spot.z - p.z); if (q < d) { d = q; best = h; } } if (best) { const a = displayAt(best, Math.min(2.2, best.d * 0.6)); l.position.set(a.x, GROUND_Y + 2.35, a.z); } l.intensity = best ? 9 : 0; });
  return <group name="we4-season">
    <pointLight ref={lamp} color="#ffdcae" distance={8} decay={1.6} intensity={0} /><pointLight ref={glow} color="#ffb060" distance={34} decay={1.5} intensity={0} />
    {season === "blossom" && <Blossom city={city} />}
    {info.strings && <Strings key={season} roads={roads} season={season} />}
    {["ugadi", "ganesha", "navaratri", "deepavali"].includes(season) && <Doors key={`d${season}`} city={city} homes={homes} />}
    <Suspense fallback={null}>
      {season === "ganesha" && <><Ganeshas homes={homes} playerRef={playerRef} city={city} /><Ratha city={city} roads={roads} playerRef={playerRef} /></>}
      {season === "navaratri" && <><Dolls homes={homes} playerRef={playerRef} /><Dandiya playerRef={playerRef} glow={glow} /></>}
      {season === "deepavali" && <><Lamps city={city} /><Crackers playerRef={playerRef} glow={glow} /></>}
      {season === "holi" && <HoliStreet city={city} playerRef={playerRef} />}
    </Suspense>
  </group>;
}

/** Bunting, leaves or bulbs on strings across the lanes, moving a little in the wind. */
function Strings({ roads, season }: { roads: any[]; season: Season }) {
  const info = seasonInfo(season), kit = useMemo(() => {
    const ways = roads.filter((r) => !["footway", "path", "steps", "cycleway", "pedestrian", "service"].includes(r.road_type)).map((r) => ({ pts: parseGeometry(r.geometry).map(toWorld), half: roadCarriagewayWidth(r) / 2 }));
    const near = (x: number, z: number) => Math.min(Math.hypot(x - GROUND.x, z - GROUND.z), Math.hypot(x - PARK.x, z - PARK.z)) < 235, lines = streetStrings(ways.map((w) => w.pts), ways.map((w) => w.half), info.strings === "bulbs" ? 15 : 9.5, near);
    const colours = info.colours!, things = hang(lines, info.strings === "flags" ? 0.4 : info.strings === "leaves" ? 0.3 : 0.55, colours.length), wire: number[] = []; for (const l of lines) for (let k = 0; k < 8; k++) for (const t of [k / 8, (k + 1) / 8]) { const p = sag(l, t); wire.push(p.x, p.y, p.z); }
    const shape = info.strings === "flags" ? new THREE.BufferGeometry() : info.strings === "leaves" ? new THREE.ConeGeometry(0.06, 0.34, 4).scale(1, -1, 0.2).translate(0, -0.17, 0) : new THREE.SphereGeometry(0.05, 7, 5).translate(0, -0.06, 0);
    if (info.strings === "flags") { shape.setAttribute("position", new THREE.Float32BufferAttribute([-0.17, 0, 0, 0.17, 0, 0, 0, -0.46, 0], 3)); shape.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); shape.setIndex([0, 2, 1]); }
    const bulbs = info.strings === "bulbs", mat = bulbs ? new THREE.MeshBasicMaterial({ toneMapped: false }) : new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8, emissive: "#ff7a1a", emissiveIntensity: season === "ganesha" ? 0.12 : 0 }), time = { value: 0 };
    if (!bulbs) mat.onBeforeCompile = (sh) => { sh.uniforms.time = time; sh.vertexShader = "uniform float time;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vec3 hung = instanceMatrix[3].xyz; float gust = .55 + .45 * sin(time * .7 + hung.x * .05); float blow = sin(time * 3.1 + hung.x * .9 + hung.z * 1.3) * gust; transformed.z += blow * .22 * (-position.y / .4); transformed.x += cos(time * 2.3 + hung.z) * .05 * (-position.y / .4);`); };
    const m = new THREE.InstancedMesh(shape, mat, things.length), o = new THREE.Object3D(), c = new THREE.Color(); things.forEach((h, i) => { o.position.set(h.x, h.y, h.z); o.rotation.y = h.yaw; o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(colours[h.colour]).multiplyScalar(bulbs ? 3.4 : 1)); }); m.frustumCulled = false; m.castShadow = !bulbs;
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(wire, 3)); return { m, time, line: new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: "#2a2320" })), mat, bulbs };
  }, [roads, season, info]);
  useEffect(() => () => { kit.m.geometry.dispose(); kit.mat.dispose(); kit.m.dispose(); kit.line.geometry.dispose(); }, [kit]);
  useFrame((_, dt) => { kit.time.value += Math.min(dt, 0.1); if (kit.bulbs) kit.mat.color.setScalar(0.4 + night() * 0.75); });
  return <><primitive object={kit.m} /><primitive object={kit.line} /></>;
}

/** Mango leaves over open doors; full garlands and lamps where there is something to see inside. */
function Doors({ city, homes }: { city: DressedCity; homes: Room[] }) {
  const rooms = useMemo(() => city.rooms.map((r) => ({ r, rich: homes.includes(r) || !!r.place })), [city, homes]);
  const parts = useMemo(() => { const by = new Map<string, THREE.BufferGeometry>(); return rooms.map(({ r, rich }) => { const w = Math.round(r.opening * 5) / 5, h = Math.round(r.height * 10) / 10, k = `${w}_${h}_${rich}`; let g = by.get(k); if (!g) by.set(k, (g = doorGarland(w, h, rich))); return { g, k, x: r.door.x + r.n.x * 0.06, z: r.door.z + r.n.z * 0.06, yaw: Math.atan2(r.n.x, r.n.z) }; }); }, [rooms]);
  const meshes = useMemo(() => { const groups = new Map<string, typeof parts>(); for (const p of parts) groups.set(p.k, [...(groups.get(p.k) ?? []), p]); return [...groups.values()].map((l) => { const m = new THREE.InstancedMesh(l[0].g, painted, l.length), o = new THREE.Object3D(); l.forEach((p, i) => { o.position.set(p.x, GROUND_Y, p.z); o.rotation.y = p.yaw; o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.computeBoundingSphere(); return m; }); }, [parts]);
  useEffect(() => () => meshes.forEach((m) => { m.geometry.dispose(); m.dispose(); }), [meshes]);
  return <>{meshes.map((m, i) => <primitive key={i} object={m} />)}</>;
}

/** The few homes close enough to be seen, refreshed as you walk. */
function useNear(homes: Room[], playerRef: Props["playerRef"], reach: number, most: number) {
  const [near, setNear] = useState<Room[]>([]), key = useRef(""), wait = useRef(0);
  useFrame((_, dt) => { if ((wait.current -= dt) > 0) return; wait.current = 0.5; const p = playerRef.current?.position; if (!p) return; const l = homes.map((h) => ({ h, d: Math.hypot(h.door.x - p.x, h.door.z - p.z) })).filter((e) => e.d < reach).sort((a, b) => a.d - b.d).slice(0, most).map((e) => e.h), k = l.map((h) => h.id).sort().join(); if (k !== key.current) { key.current = k; setNear(l); } });
  return near;
}
function visit(season: Season, room: Room, first: string, all: string) {
  const f = useFestival.getState(), had = f.seen[season]?.includes(room.id), n = f.see(season, room.id), seen = useFestival.getState().seen[season] ?? [], rooms = f.marks;
  useFestival.setState({ marks: rooms.map((m) => { const w = unproject(room.door.x, -room.door.z); return Math.abs(m.lat - w.lat) < 1e-7 && Math.abs(m.lng - w.lng) < 1e-7 ? { ...m, done: true } : m; }) });
  const count = Math.min(n, f.total); if (seen.length >= f.total && !had) caption(all, 6500); else caption(had ? first : `${first} ${count} of ${f.total}.`);
}

/** Bring the camera close to what stands at the back of the room. */
function look(h: Room, back: number, high: number, at: number, ms: number) { const a = displayAt(h, 0.6), b = displayAt(h, Math.min(back, h.d - 0.2)); closeUp.from = [b.x + h.r.x * 0.22, GROUND_Y + high, b.z + h.r.z * 0.22]; closeUp.at = [a.x, GROUND_Y + at, a.z]; closeUp.until = performance.now() + ms; }

useGLTF.preload("/we4/ganesha.glb");
function Idol({ size }: { size: number }) { const { scene } = useGLTF("/we4/ganesha.glb"), copy = useMemo(() => { const c = scene.clone(); c.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = o.receiveShadow = true; } }); return c; }, [scene]); return <primitive object={copy} scale={size} dispose={null} />; }
const Flame = ({ at, size = 1 }: { at: [number, number, number]; size?: number }) => <mesh position={at} scale={[0.018 * size, 0.045 * size, 0.018 * size]}><sphereGeometry args={[1, 8, 8]} /><meshBasicMaterial color={[6, 3.1, 0.8]} toneMapped={false} /></mesh>;

function Ganeshas({ homes, playerRef, city }: { homes: Room[]; playerRef: Props["playerRef"]; city: DressedCity }) {
  const near = useNear(homes, playerRef, 34, 4);
  const shrine = useMemo(() => bake([dab(new THREE.BoxGeometry(1.34, 0.84, 0.92), "#8f1a2a", [0, 0.42, 0]), dab(new THREE.BoxGeometry(1.36, 0.05, 0.94), "#e0a526", [0, 0.83, 0]), dab(new THREE.BoxGeometry(1.5, 1.5, 0.02), "#0c6b3a", [0, 1.62, -0.44]), ...garland([[-0.62, 0.86, -0.3], [-0.66, 1.5, -0.32], [-0.4, 1.98, -0.32], [0, 2.14, -0.32], [0.4, 1.98, -0.32], [0.66, 1.5, -0.32], [0.62, 0.86, -0.3]], 0.05, 0.055), ...garland([[-0.66, 0.74, 0.49], [-0.33, 0.56, 0.5], [0, 0.74, 0.5], [0.33, 0.56, 0.5], [0.66, 0.74, 0.49]], 0.036, 0.045), dab(new THREE.CylinderGeometry(0.13, 0.11, 0.02, 18), "#c9803a", [0.42, 0.87, 0.28]), ...[0, 1, 2, 3, 4].map((i) => dab(new THREE.ConeGeometry(0.032, 0.06, 8), "#f3ead6", [0.42 + Math.cos(i * 1.26) * 0.06, 0.91, 0.28 + Math.sin(i * 1.26) * 0.06])), dab(new THREE.CylinderGeometry(0.05, 0.03, 0.05, 10), "#c9803a", [-0.42, 0.88, 0.28]), dab(new THREE.CylinderGeometry(0.05, 0.03, 0.05, 10), "#c9803a", [0.18, 0.88, 0.36])]), []);
  const stage = useMemo(pandal, []);
  useEffect(() => { city.walls.addSegment({ x: STAGE.x - 3.6, z: STAGE.z + 0.2 }, { x: STAGE.x + 3.6, z: STAGE.z + 0.2 }, 2.55, GROUND_Y + 0.8); return () => { shrine.dispose(); stage.dispose(); }; }, [city, shrine, stage]);
  useEffect(() => offerDoings((p) => {
    if (Math.hypot(p.x - STAGE.x, p.z - (STAGE.z - 4)) < 3.4) return { id: "pandal", prompt: "Take the blessing", run: () => { heroDoes("pray", 3000); caption("Ganapathi Bappa Morya! The whole ground answers back."); }, more: { prompt: "Take prasada", run: () => { heroDoes("eat", 2400); const s = useCarStore.getState(); s.setHealth(Math.min(100, s.health + 25)); caption("Hot kadubu on a leaf. Mind your tongue."); } } };
    for (const h of homes) { const a = displayAt(h, 0.6); if (Math.hypot(p.x - a.x, p.z - a.z) > 2.6) continue; const r = seeded(h.id), line = ["Akshate on your head. \"Study well, ma.\"", "\"Aarti time, come come. Leave the chappals outside.\"", "\"You are from the next cross? Tell your mother to come.\"", "Camphor, jasmine and hot kadubu."][Math.floor(r() * 4)];
      return { id: `g${h.id}`, prompt: "Take the blessing", run: () => { look(h, 1.95, 1.62, 1.42, 2600); heroDoes("pray", 5200); visit("ganesha", h, line, "Twenty-one Ganeshas in one day, like every year. Now for the visarjane."); }, more: { prompt: "Take prasada", run: () => { heroDoes("eat", 2200); const s = useCarStore.getState(); s.setHealth(Math.min(100, s.health + 10)); caption(r() < 0.5 ? "Kadubu, and one more for the road." : "Kosambari and a chakkuli."); } } }; }
    return null;
  }), [homes]);
  return <>
    {near.map((h) => { const a = displayAt(h, 0.62); return <group key={h.id} position={[a.x, GROUND_Y, a.z]} rotation={[0, a.yaw, 0]}><mesh geometry={shrine} material={painted} castShadow receiveShadow /><group position={[0, 0.86, -0.04]}><Idol size={0.72} /></group><Flame at={[-0.42, 0.94, 0.28]} /><Flame at={[0.18, 0.94, 0.36]} /></group>; })}
    <group position={[STAGE.x, GROUND_Y, STAGE.z]} rotation={[0, Math.PI, 0]}><mesh geometry={stage} material={painted} castShadow receiveShadow /><group position={[0, 1.2, -1]}><Idol size={2} /></group>{[-1.6, -0.8, 0.8, 1.6].map((x) => <Flame key={x} at={[x, 0.86, 1.6]} size={2.4} />)}</group>
  </>;
}

const HUES = ["#d6246e", "#f39c12", "#1565a8", "#1b8f4d", "#7b1fa2", "#d32f2f", "#0f8b8d", "#e8c31b"];
/** Somebody dressed up: a long kurta or a full skirt over the same skeleton everyone uses. */
function Festive({ look, mode, robe, woman, sticks, drum, place, reach = 80, line, stained }: { look: number; mode: LocomotionMode; robe?: "kurta" | "flare"; woman?: boolean; sticks?: boolean; drum?: boolean; reach?: number; line?: () => string | null; stained?: string; place: (dt: number) => { x: number; z: number; yaw: number; speed?: number; y?: number } }) {
  const g = useRef<THREE.Group>(null), state = useRef(createLocomotionState()), pose = useRef(evaluateLocomotion(state.current, 0)), skirt = useRef<THREE.Mesh>(null), [say, setSay] = useState<string | null>(null), hue = HUES[look % HUES.length], gold = "#e2a92c";
  const outfit = useMemo(() => ({ shirt: stained ?? hue, pants: robe ? "#efe6d6" : ["#2b3140", "#4a4238", "#23303c"][look % 3] }), [hue, look, robe, stained]), cloth = useMemo(() => (robe === "flare" ? flare() : robe ? kurta() : null), [robe]), edge = useMemo(() => (robe ? hem(robe) : null), [robe]);
  useEffect(() => () => { cloth?.dispose(); edge?.dispose(); }, [cloth, edge]);
  useFrame(({ camera }, dt) => {
    const p = place(dt), o = g.current; if (!o) return; o.position.set(p.x, GROUND_Y + (p.y ?? 0), p.z); o.rotation.y = p.yaw; const d = camera.position.distanceTo(o.position); o.visible = d < reach; if (!o.visible) return;
    const s = state.current; s.speed = p.speed ?? 0; s.isSprinting = (p.speed ?? 0) > 3.4; s.mode = mode; s.beat = beatNow(performance.now()); pose.current = evaluateLocomotion(s, Math.min(dt, 0.05));
    if (skirt.current) { skirt.current.position.y = pose.current.hips.y; skirt.current.rotation.set(pose.current.torso.pitch * 0.3, Math.sin(s.beat * Math.PI) * 0.16, 0); const w = 1 + Math.abs(Math.sin((s.beat * Math.PI) / 2)) * (robe === "flare" ? 0.16 : 0.04); skirt.current.scale.set(w, 1, w); }
    const text = line && d < 28 ? line() : null; if (text !== say) setSay(text);
  });
  return <group ref={g}>
    <TexturedHuman height={1.62 + (look % 13) / 100} poseRef={pose} outfit={outfit} ground={0} sticks={sticks} woman={woman} />
    {cloth && <mesh ref={skirt} geometry={cloth} castShadow><meshStandardMaterial color={stained ?? hue} roughness={0.75} side={THREE.DoubleSide} /><mesh geometry={edge!}><meshStandardMaterial color={gold} roughness={0.35} metalness={0.35} side={THREE.DoubleSide} /></mesh></mesh>}
    {drum && <mesh castShadow position={[0, 1.02, 0.36]} rotation={[0.5, 0, 0]}><cylinderGeometry args={[0.24, 0.24, 0.12, 20]} /><meshStandardMaterial color="#8a4a22" roughness={0.6} /></mesh>}
    {say && <Html center position={[0, 2.05, 0]} distanceFactor={9} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}><div className="said-aloud">{say}</div></Html>}
  </group>;
}

/** The chariot goes slowly up and down the temple road, pulled on two ropes, with drums in front. */
function Ratha({ city, roads, playerRef }: Props) {
  const kit = useMemo(chariot, []), band = useRef<DandiyaBand | null>(null), frozen = useFrozen(), car = useRef<THREE.Group>(null), wheels = useRef<(THREE.Mesh | null)[]>([]), pulling = useRef(0), petals = useRef(0);
  const lane = useMemo(() => {
    const temple = city.rooms.find((r) => r.place?.id === "ganapathi")?.door ?? GROUND, len = (p: { x: number; z: number }[]) => p.reduce((s, q, i) => s + (i ? Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z) : 0), 0);
    const all = roads.filter((r) => ["residential", "tertiary", "secondary", "unclassified"].includes(r.road_type)).map((r) => parseGeometry(r.geometry).map(toWorld)).filter((p) => p.length > 1 && p.some((q, i) => i && segment(temple, p[i - 1], q) < 42)); const pts = all.sort((a, b) => len(b) - len(a))[0] ?? [temple, { x: temple.x + 60, z: temple.z }];
    const L = len(pts), at = (s: number) => { s = Math.max(0, Math.min(L - 0.01, s)); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = Math.hypot(b.x - a.x, b.z - a.z); if (s <= d) return { x: a.x + ((b.x - a.x) * s) / d, z: a.z + ((b.z - a.z) * s) / d, yaw: Math.atan2(b.x - a.x, b.z - a.z) }; s -= d; } const a = pts[pts.length - 2], b = pts[pts.length - 1]; return { ...b, yaw: Math.atan2(b.x - a.x, b.z - a.z) }; };
    let near = 0, best = 1e9; for (let s = 0; s < L; s += 1) { const p = at(s), d = Math.hypot(p.x - temple.x, p.z - temple.z); if (d < best) { best = d; near = s; } } return { L, at, start: Math.max(4, Math.min(L - 22, near)) };
  }, [city, roads]);
  const s = useRef(lane.start), dir = useRef(1), here = () => { const p = car.current!.position; return { x: p.x, z: p.z, yaw: car.current!.rotation.y }; };
  useEffect(() => { band.current = new DandiyaBand(0, true); if (import.meta.env.DEV) (window as any).__WE4_RATHA__ = () => car.current && here(); return () => { band.current?.stop(); band.current = null; kit.body.dispose(); kit.wheels.forEach((w) => w.dispose()); }; }, [kit]);
  useEffect(() => offerDoings((p) => { if (!car.current) return null; const c = here(), d = Math.hypot(p.x - c.x, p.z - c.z); if (d > 9) return null; return { id: "ratha", prompt: "Pull the rope with everyone", run: () => { pulling.current = 9; heroDoes("push", 9000); caption("Ganapathi Bappa... Morya! Everyone pulls together."); }, more: { prompt: "Throw flowers", run: () => { petals.current = 3; heroDoes("talk", 1400); caption("Marigolds over the ratha."); } } }; }), []);
  const flowers = useMemo(() => { const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshStandardMaterial({ color: "#f7a21b", roughness: 0.8 }), 70); m.frustumCulled = false; return m; }, []), o = useMemo(() => new THREE.Object3D(), []);
  useFrame((_, dt) => {
    const c = car.current, me = playerRef.current?.position; if (!c || !me) return; dt = Math.min(dt, 0.1); pulling.current = Math.max(0, pulling.current - dt); const v = 0.45 + (pulling.current > 0 ? 0.55 : 0);
    s.current += v * dt * dir.current; if (s.current > lane.L - 14) dir.current = -1; if (s.current < 5) dir.current = 1; const p = lane.at(s.current); c.position.set(p.x, GROUND_Y, p.z); const yaw = p.yaw + (dir.current > 0 ? 0 : Math.PI); c.rotation.y += Math.atan2(Math.sin(yaw - c.rotation.y), Math.cos(yaw - c.rotation.y)) * Math.min(1, dt * 0.8); c.rotation.z = Math.sin(performance.now() / 900) * 0.006;
    for (const w of wheels.current) if (w) w.rotation.x += (v * dt) / 0.44;
    // Solid: you walk round it.
    const dx = me.x - p.x, dz = me.z - p.z, d = Math.hypot(dx, dz); band.current?.setVolume(frozen ? 0 : 0.4 / (1 + (d / 13) ** 2));
    petals.current = Math.max(0, petals.current - dt); flowers.visible = petals.current > 0; if (flowers.visible) { const t = 3 - petals.current; for (let i = 0; i < 70; i++) { const a = i * 2.4, r = 0.4 + (i % 9) * 0.26; o.position.set(p.x + Math.cos(a) * r, Math.max(GROUND_Y + 0.04, GROUND_Y + 1.6 + t * (4.5 + (i % 5) * 0.5) - 4.9 * t * t * 0.55), p.z + Math.sin(a) * r); o.rotation.set(t * 5 + i, i, 0); o.updateMatrix(); flowers.setMatrixAt(i, o.matrix); } flowers.instanceMatrix.needsUpdate = true; }
  });
  const crew = useMemo(() => [...[0, 1, 2].flatMap((i) => [-0.75, 0.75].map((x) => ({ x, z: 3.6 + i * 1.25, mode: "push" as const, drum: false }))), { x: -0.9, z: 8.6, mode: "carry" as const, drum: true }, { x: 0.9, z: 8.9, mode: "carry" as const, drum: true }, { x: 0, z: 10.2, mode: "laugh" as const, drum: false }], []);
  return <>
    <group ref={car}><group scale={0.8}><mesh geometry={kit.body} material={painted} castShadow receiveShadow />{kit.wheels.map((w, i) => <group key={i} position={[0, 0.56, 0]}><Wheel geometry={w} take={(m) => { wheels.current[i] = m; }} /></group>)}<group position={[0, 1.72, 0]}><Idol size={1.35} /></group>{[-0.8, 0.8].map((x) => <Flame key={x} at={[x, 1.86, 1.2]} size={2.5} />)}</group>
      {[-0.55, 0.55].map((x) => <mesh key={x} position={[x, 1, 4.6]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.028, 0.028, 6.4, 6]} /><meshStandardMaterial color="#c9b184" roughness={1} /></mesh>)}</group>
    {crew.map((c, i) => <Festive key={i} look={i * 5 + 3} mode={c.mode} robe="kurta" drum={c.drum} place={() => { if (!car.current) return { x: 0, z: 0, yaw: 0, y: -50 }; const h = here(), sn = Math.sin(h.yaw), cs = Math.cos(h.yaw); return { x: h.x + cs * c.x + sn * c.z, z: h.z - sn * c.x + cs * c.z, yaw: h.yaw, speed: 0.55 }; }} />)}
    <primitive object={flowers} />
  </>;
}
function Wheel({ geometry, take }: { geometry: THREE.BufferGeometry; take: (m: THREE.Mesh | null) => void }) { const at = useMemo(() => { geometry.computeBoundingBox(); const c = geometry.boundingBox!.getCenter(new THREE.Vector3()); return { c, g: geometry.clone().translate(-c.x, -c.y, -c.z) }; }, [geometry]); return <mesh ref={take} position={at.c} geometry={at.g} material={painted} castShadow />; }
const segment = (p: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z); };

function Dolls({ homes, playerRef }: { homes: Room[]; playerRef: Props["playerRef"] }) {
  const near = useNear(homes, playerRef, 30, 3);
  useEffect(() => offerDoings((p) => { for (const h of homes) { const a = displayAt(h, 1.2); if (Math.hypot(p.x - a.x, p.z - a.z) > 2.7) continue; const r = seeded(h.id), line = ["The raja and rani are on the top step, as always.", "\"This elephant is older than your father.\"", "A whole wedding on the bottom step, band included.", "\"See the village? The children made it.\""][Math.floor(r() * 4)];
    return { id: `n${h.id}`, prompt: "See the dolls", run: () => { look(h, 2.75, 1.45, 1.02, 4200); visit("navaratri", h, line, "All nine homes, one for each night. Now to the park, the dandiya has started."); }, more: { prompt: "Take sundal", run: () => { heroDoes("eat", 2200); const s = useCarStore.getState(); s.setHealth(Math.min(100, s.health + 10)); caption("Kadle sundal in a paper cone."); } } }; } return null; }), [homes]);
  return <>{near.map((h) => <Display key={h.id} room={h} />)}</>;
}
function Display({ room }: { room: Room }) {
  const a = displayAt(room, 0.04), kit = useMemo(() => { const d = dollDisplay(room.id, room.w - 0.25), m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0085, 6, 5), new THREE.MeshBasicMaterial({ toneMapped: false }), d.lights.length), o = new THREE.Object3D(), c = new THREE.Color(); d.lights.forEach(([x, y, z, h], i) => { o.position.set(x, y, z); o.scale.setScalar(h === "#ffb648" ? 2.3 : 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(h).multiplyScalar(4)); }); return { ...d, m }; }, [room]);
  useEffect(() => () => { kit.solid.dispose(); kit.m.geometry.dispose(); (kit.m.material as THREE.Material).dispose(); kit.m.dispose(); }, [kit]);
  return <group position={[a.x, GROUND_Y - 0.01, a.z]} rotation={[0, a.yaw, 0]}><mesh geometry={kit.solid} material={painted} castShadow receiveShadow /><primitive object={kit.m} /><Mandala at={[0.55, 0.012, kit.depth + 0.72]} /></group>;
}
let mandala: THREE.CanvasTexture | null = null;
function Mandala({ at }: { at: [number, number, number] }) {
  if (!mandala) { const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d")!; x.translate(128, 128); for (const [R, n, a, b] of [[104, 16, "#1c2f9e", "#3b6fe0"], [74, 12, "#0f8b8d", "#1c2f9e"], [44, 9, "#d9a93a", "#1c2f9e"]] as [number, number, string, string][]) { for (let i = 0; i < n; i++) { x.save(); x.rotate((i / n) * 6.283); x.fillStyle = a; x.beginPath(); x.ellipse(R * 0.88, 0, 20, 14, 0, 0, 7); x.fill(); x.fillStyle = "#f2e6b8"; x.beginPath(); x.arc(R * 0.95, 0, 3, 0, 7); x.fill(); x.restore(); } x.fillStyle = b; x.beginPath(); x.arc(0, 0, R * 0.84, 0, 7); x.fill(); } x.fillStyle = "#f2c21c"; x.beginPath(); x.arc(0, 0, 14, 0, 7); x.fill(); mandala = new THREE.CanvasTexture(c); mandala.colorSpace = THREE.SRGBColorSpace; }
  return <mesh position={at} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[0.62, 0.62]} /><meshStandardMaterial map={mandala} transparent depthWrite={false} roughness={0.9} /></mesh>;
}

/** Two rings of dancers under strings of bulbs. The first place in the inner ring is kept for you. */
function Dandiya({ playerRef, glow }: { playerRef: Props["playerRef"]; glow: RefObject<THREE.PointLight | null> }) {
  const N = 12, dancing = useFestival((f) => f.dancing), frozen = useFrozen(), band = useRef<DandiyaBand | null>(null);
  const kit = useMemo(() => {
    const parts = [dab(new THREE.CylinderGeometry(0.1, 0.13, 7, 12), "#d9a93a", [0, 3.5, 0]), dab(new THREE.CylinderGeometry(1.0, 1.15, 0.35, 24), "#8f1a5a", [0, 0.17, 0]), dab(new THREE.CylinderGeometry(0.7, 0.8, 0.3, 24), "#e0a526", [0, 0.48, 0]), ...garland(Array.from({ length: 17 }, (_, i) => [Math.sin(i * 0.3927) * 1.1, 0.3 - (i % 2) * 0.1, Math.cos(i * 0.3927) * 1.1]), 0.07, 0.09)], pts: number[] = [], wire: number[] = [];
    for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283, end = [Math.sin(a) * 11, 3.6, Math.cos(a) * 11]; parts.push(dab(new THREE.CylinderGeometry(0.05, 0.06, 3.6, 8), k % 2 ? "#d32f7a" : "#e0a526", [end[0], 1.8, end[2]])); let last: number[] | null = null; for (let i = 0; i <= 24; i++) { const t = i / 24, p = [end[0] * t, 6.9 + (3.6 - 6.9) * t - Math.sin(t * Math.PI) * 0.9, end[2] * t]; if (i) pts.push(...p); if (last) wire.push(...last, ...p); last = p; } }
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), pts.length / 3), m = new THREE.Matrix4(), c = new THREE.Color(); for (let i = 0; i < pts.length / 3; i++) { bulbs.setMatrixAt(i, m.makeTranslation(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2])); bulbs.setColorAt(i, c.set(["#ffb43a", "#ff5d8f", "#5ad1ff", "#8dff7a"][Math.floor(i / 24) % 4]).multiplyScalar(4)); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(wire, 3)); return { solid: bake(parts), bulbs, line: new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: "#2a2320" })), pool: glowTexture() };
  }, []);
  useEffect(() => { band.current = new DandiyaBand(0); return () => { band.current?.stop(); band.current = null; heroPath.at = null; useFestival.setState({ dancing: false }); kit.solid.dispose(); kit.bulbs.dispose(); kit.line.geometry.dispose(); kit.pool.dispose(); }; }, [kit]);
  useEffect(() => offerDoings((p) => (Math.hypot(p.x - PARK.x, p.z - PARK.z) < 9.5 && !useFestival.getState().dancing ? { id: "dandiya", prompt: "Take two sticks and join the dance", run: () => useFestival.setState({ dancing: true }) } : null)), []);
  useFrame(() => {
    const me = playerRef.current?.position; if (!me) return; const d = Math.hypot(me.x - PARK.x, me.z - PARK.z), b = beatNow(performance.now()); band.current?.setVolume(frozen ? 0 : (dancing ? 0.75 : 0.5) / (1 + (d / 16) ** 2.4));
    if (dancing) { const p = dancer(0, N, b); heroPath.at = { x: PARK.x + p.x, z: PARK.z + p.z, yaw: p.yaw }; heroDoes("dandiya", 300); } else heroPath.at = null;
    const l = glow.current; if (l) { l.position.set(PARK.x, GROUND_Y + 4.4, PARK.z); l.color.set("#ffb87a"); l.intensity = d < 90 ? (10 + 16 * night()) * (0.92 + 0.08 * Math.cos(b * Math.PI)) : 0; }
  });
  return <><group position={[PARK.x, GROUND_Y, PARK.z]}><mesh geometry={kit.solid} material={painted} castShadow receiveShadow /><primitive object={kit.bulbs} /><primitive object={kit.line} /><mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[26, 26]} /><meshBasicMaterial map={kit.pool} color="#ff9a4a" transparent opacity={0.22} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>{[0, 1, 2, 3, 4, 5].map((i) => <Flame key={i} at={[Math.sin(i * 1.047) * 0.55, 0.72, Math.cos(i * 1.047) * 0.55]} size={2.6} />)}</group>
    {Array.from({ length: N - 1 }, (_, k) => k + 1).map((i) => <Festive key={i} look={i * 7 + 2} mode="dandiya" sticks robe={i % 2 ? "flare" : "kurta"} woman={i % 2 === 1} place={() => { const p = dancer(i, N, beatNow(performance.now())); return { x: PARK.x + p.x, z: PARK.z + p.z, yaw: p.yaw }; }} />)}</>;
}
void BPM;

/** Rows of clay lamps on every open doorstep and a paper lantern above. */
function Lamps({ city }: { city: DressedCity }) {
  const kit = useMemo(() => {
    const at: number[][] = [], hang: { p: number[]; c: string }[] = [], cs = ["#ff5a36", "#ffb21f", "#e83e8c", "#39b54a", "#ff7a1a"]; city.rooms.forEach((r, k) => { const n = 5; for (let i = 0; i < n; i++) { const x = (i / (n - 1) - 0.5) * (r.opening + 1.2), out = 0.32; if (Math.abs(x) < r.opening / 2 - 0.05) continue; at.push([r.door.x + r.r.x * x + r.n.x * out, GROUND_Y, r.door.z + r.r.z * x + r.n.z * out]); } hang.push({ p: [r.door.x + r.r.x * (r.opening / 2 + 0.45) + r.n.x * 0.55, GROUND_Y + r.height + 0.35, r.door.z + r.r.z * (r.opening / 2 + 0.45) + r.n.z * 0.55], c: cs[k % 5] }); });
    const m = new THREE.Matrix4(), c = new THREE.Color(), cups = new THREE.InstancedMesh(diya(), painted, at.length), fire = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 7, 6).scale(1, 2.3, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 3.4, 0.8), toneMapped: false }), at.length), pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTexture(), color: "#ff8a2a", transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }), at.length);
    at.forEach(([x, y, z], i) => { cups.setMatrixAt(i, m.makeTranslation(x, y, z)); fire.setMatrixAt(i, m.makeTranslation(x + 0.05, y + 0.09, z)); pools.setMatrixAt(i, m.makeTranslation(x, y + 0.016, z)); });
    const star = new THREE.OctahedronGeometry(0.24, 0), paper = new THREE.InstancedMesh(star, new THREE.MeshBasicMaterial({ toneMapped: false }), hang.length), tails = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.5), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), hang.length); hang.forEach((h, i) => { paper.setMatrixAt(i, m.makeTranslation(h.p[0], h.p[1], h.p[2])); paper.setColorAt(i, c.set(h.c).multiplyScalar(2.6)); tails.setMatrixAt(i, m.makeTranslation(h.p[0], h.p[1] - 0.45, h.p[2])); tails.setColorAt(i, c.set(h.c)); });
    const all = [cups, fire, pools, paper, tails]; all.forEach((q) => { q.frustumCulled = false; }); return { all, fire };
  }, [city]);
  useEffect(() => () => kit.all.forEach((m) => { m.geometry.dispose(); if (m.material !== painted) (m.material as THREE.Material).dispose(); m.dispose(); }), [kit]);
  useFrame(({ clock }) => { (kit.fire.material as THREE.MeshBasicMaterial).color.setRGB(7, 3.4, 0.8).multiplyScalar(0.85 + 0.15 * Math.sin(clock.elapsedTime * 11) * Math.sin(clock.elapsedTime * 7.3)); });
  return <>{kit.all.map((m, i) => <primitive key={i} object={m} />)}</>;
}

/** Carmel ground at Deepavali: you choose, light, and step back. Three friends are doing the same. */
function Crackers({ playerRef, glow }: { playerRef: Props["playerRef"]; glow: RefObject<THREE.PointLight | null> }) {
  const { size, camera } = useThree(), frozen = useFrozen(), choice = useRef(0), [lit, setLit] = useState<Lit[]>([]), count = useRef(""), next = useRef([2, 3.5, 5, 1.2]), bright = useRef({ v: 0, hue: 0.09, x: 0, y: 0, z: 0 });
  const kit = useMemo(() => { const g = new Sparks(14000, true), m = new Sparks(2600, false), sound = new CrackerSound(), c = new THREE.Color(), works = new Fireworks({ glow: g, matter: m, sound, flash: (x, y, z, v, hue) => { const b = bright.current; if (v >= b.v) Object.assign(b, { x, y, z, v, hue }); } }); return { g, m, sound, works, c }; }, []);
  useEffect(() => () => { kit.g.dispose(); kit.m.dispose(); kit.sound.close(); }, [kit]); useEffect(() => kit.sound.pause(frozen), [kit, frozen]);
  useEffect(() => { if (import.meta.env.DEV) (window as any).__WE4_FIRE__ = kit.works; return offerDoings((p) => {
    if (Math.hypot(p.x - GROUND.x, p.z - GROUND.z) > 24) return null; const c = CRACKERS[choice.current];
    return { id: `light:${c.id}`, prompt: `Light a ${c.name.toLowerCase()}`, run: () => { const me = playerRef.current!, f = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize(); kit.works.light(c.id, me.position.x + f.x * 3.2, me.position.z + f.z * 3.2, Math.atan2(f.x, f.z) + Math.PI / 2, f); if (c.id === "rocket") skyward.until = performance.now() + 6200; heroDoes("push", 900); caption(["Lit. Step back!", "Hogu hogu hogu!", "Kivi muchko!"][Math.floor(Math.random() * 3)], 1600); }, more: { prompt: `Pick a ${CRACKERS[(choice.current + 1) % CRACKERS.length].name.toLowerCase()} instead`, run: () => { choice.current = (choice.current + 1) % CRACKERS.length; } } };
  }); }, [kit, camera, playerRef]);
  const pals = useMemo(() => [0, 1, 2].map((i) => { const a = i * 2.1 + 0.6; return { x: GROUND.x + Math.sin(a) * 11, z: GROUND.z + Math.cos(a) * 11, yaw: a + Math.PI, away: 0 }; }), []);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.1), me = playerRef.current?.position; if (!me) return; kit.sound.ears = { x: me.x, z: me.z }; const close = Math.hypot(me.x - GROUND.x, me.z - GROUND.z) < 70;
    next.current.forEach((t, i) => { if ((next.current[i] = t - dt) > 0) return; if (i < 3) { next.current[i] = 6 + Math.random() * 7; if (!close || kit.works.lit.length > 5) return; const p = pals[i], k: Cracker = (["flowerpot", "bhuchakra", "rocket", "sara", "flowerpot", "rocket"] as const)[Math.floor(Math.random() * 6)]; kit.works.light(k, p.x + Math.sin(p.yaw) * 3, p.z + Math.cos(p.yaw) * 3, p.yaw + 1.57, { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) }); p.away = 3; }
      else { next.current[i] = 0.8 + Math.random() * 2.6; const a = Math.random() * 6.28, d = 70 + Math.random() * 110; kit.works.burst(me.x + Math.sin(a) * d, GROUND_Y + 38 + Math.random() * 30, me.z + Math.cos(a) * d, Math.random()); } });
    bright.current.v *= Math.exp(-dt * 9); kit.works.update(dt); const l = glow.current, b = bright.current; if (l) { l.position.set(b.x, b.y, b.z); l.color.copy(kit.c.setHSL(b.hue, 0.75, 0.6)); l.intensity = Math.min(420, b.v * 1.6); l.distance = b.v > 200 ? 95 : 34; }
    kit.g.update(dt, size.height, (camera as THREE.PerspectiveCamera).fov); kit.m.update(dt, size.height, (camera as THREE.PerspectiveCamera).fov); const now = kit.works.lit.map((q) => q.id).join(); if (now !== count.current) { count.current = now; setLit([...kit.works.lit]); }
  });
  useEffect(() => () => { if (glow.current) { glow.current.intensity = 0; glow.current.distance = 34; } }, [glow]);
  return <><primitive object={kit.g.points} /><primitive object={kit.m.points} />{lit.map((l) => <CrackerBody key={l.id} l={l} />)}
    {pals.map((p, i) => <Festive key={i} look={i * 4 + 1} mode="idle" woman={i === 1} place={(dt) => { p.away = Math.max(0, p.away - dt); const back = Math.min(1, p.away) * 1.5; return { x: p.x - Math.sin(p.yaw) * back, z: p.z - Math.cos(p.yaw) * back, yaw: p.yaw }; }} />)}</>;
}
function CrackerBody({ l }: { l: Lit }) {
  const g = useRef<THREE.Group>(null); useFrame(() => { const o = g.current; if (!o) return; const t = l.age - cracker(l.kind).fuse; o.position.set(l.x, GROUND_Y, l.z); if (l.kind === "bhuchakra" && t > 0) o.rotation.y = -t * 21; if (l.kind === "rocket" && t > 0) o.visible = false; if (l.kind === "sara") { o.rotation.y = l.yaw; o.scale.z = Math.max(0.02, 1 - Math.max(0, t) / 6); } });
  const paper = (c: string) => <meshStandardMaterial color={c} roughness={0.7} />;
  return <group ref={g}>{l.kind === "flowerpot" ? <><mesh castShadow position={[0, 0.15, 0]}><coneGeometry args={[0.13, 0.3, 18]} />{paper("#c2185b")}</mesh><mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.095, 0.115, 0.05, 18]} />{paper("#f4c430")}</mesh></> : l.kind === "bhuchakra" ? <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[0.07, 0.026, 8, 22]} />{paper("#b3122a")}</mesh> : l.kind === "rocket" ? <><mesh castShadow position={[0, 0.13, 0]}><cylinderGeometry args={[0.035, 0.05, 0.26, 12]} /><meshStandardMaterial color="#2f6b3a" transparent opacity={0.7} roughness={0.1} /></mesh><mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.03, 0.03, 0.22, 10]} />{paper("#1f5fbf")}</mesh><mesh position={[0, 0.66, 0]}><coneGeometry args={[0.04, 0.1, 10]} />{paper("#f4c430")}</mesh><mesh position={[0.03, 0.35, 0]}><cylinderGeometry args={[0.006, 0.006, 0.6, 5]} />{paper("#c9a56a")}</mesh></> : l.kind === "bijli" ? <mesh position={[0, 0.05, 0]} rotation={[0, 0, 1.4]}><cylinderGeometry args={[0.016, 0.016, 0.1, 8]} />{paper("#d32f2f")}</mesh> : Array.from({ length: 34 }, (_, i) => <mesh key={i} position={[(i % 2 ? 1 : -1) * 0.035, 0.03, (i / 34 - 0.5) * 3.4]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.017, 0.017, 0.09, 6]} />{paper(i % 5 === 0 ? "#f4c430" : "#c91f2c")}</mesh>)}</group>;
}

/** Holi in the lane: click throws a balloon; the others run, dodge and throw back. */
function HoliStreet({ city, playerRef }: { city: DressedCity; playerRef: Props["playerRef"] }) {
  const { size, camera } = useThree(), last = useRef(0), stain = useRef(0), [cast, setCast] = useState<Player[]>([]), frozen = useFrozen();
  const kit = useMemo(() => {
    const drops = new Sparks(5000, false), sound = new CrackerSound(), c = new THREE.Color(), marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: splatTexture(), transparent: true, depthWrite: false, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -4 }), 90), o = new THREE.Object3D(); marks.count = 0; marks.frustumCulled = false; marks.renderOrder = 2; marks.setColorAt(0, c);
    const splash = (x: number, y: number, z: number, colour: number, onYou: boolean) => {
      c.set(HOLI[colour]); const R = Math.random; for (let i = 0; i < 90; i++) { const a = R() * 6.28, v = R() * 4.6; drops.add({ x, y, z, vx: Math.cos(a) * v, vy: R() * 4.2 - 0.6, vz: Math.sin(a) * v, r: c.r, g: c.g, b: c.b, life: 0.7 + R() * 0.7, size: 0.04 + R() * 0.07, fall: 9, drag: 1.2, twinkle: 0.95 }, false); } for (let i = 0; i < 14; i++) { const a = R() * 6.28, v = R() * 1.4; drops.add({ x, y, z, vx: Math.cos(a) * v, vy: 0.3 + R(), vz: Math.sin(a) * v, r: c.r, g: c.g, b: c.b, life: 1.6 + R() * 1.4, size: 0.8 + R() * 0.7, fall: -0.1, drag: 1.4, twinkle: 0.32 }, false); }
      sound.hiss(x, z, 0.22, 0.7); sound.bang(x, z, 0.12); const i = stain.current++ % 90; marks.count = Math.min(90, stain.current); o.position.set(x, GROUND_Y + 0.014 + (i % 9) * 0.0007, z); o.rotation.y = R() * 6; o.scale.setScalar(1.3 + R() * 1.4); o.updateMatrix(); marks.setMatrixAt(i, o.matrix); marks.setColorAt(i, c); marks.instanceMatrix.needsUpdate = true; if (marks.instanceColor) marks.instanceColor.needsUpdate = true; if (onYou) window.dispatchEvent(new CustomEvent("we4:splash", { detail: HOLI[colour] }));
    };
    const game = new Holi((x, z, r) => city.walls.resolve(x, z, r), { splash }), balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.095, 12, 9).scale(1, 1.15, 1), new THREE.MeshStandardMaterial({ roughness: 0.15 }), 40); balls.frustumCulled = false; balls.count = 0; balls.setColorAt(0, c); return { drops, sound, marks, game, balls, c, m: new THREE.Matrix4() };
  }, [city]);
  useEffect(() => { throwing.on = true; if (import.meta.env.DEV) (window as any).__WE4_HOLI__ = kit.game; caption("Holi! Click to throw. Everyone running about is playing.", 5000); return () => { throwing.on = false; kit.drops.dispose(); kit.sound.close(); kit.marks.dispose(); kit.balls.dispose(); }; }, [kit]); useEffect(() => kit.sound.pause(frozen), [kit, frozen]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05), me = playerRef.current?.position; if (!me) return; kit.sound.ears = { x: me.x, z: me.z };
    if (getFrameInput().punch && !useCarStore.getState().isInVehicle && performance.now() - last.current > 260) { last.current = performance.now(); const f = camera.getWorldDirection(new THREE.Vector3()), k = 1 / Math.hypot(f.x, f.z); kit.game.throw(me.x + f.x * k * 0.5, GROUND_Y + 1.55, me.z + f.z * k * 0.5, f.x, f.y + 0.16, f.z); }
    kit.game.update(dt, { x: me.x, z: me.z, y: me.y }); if (cast.length !== kit.game.players.length || cast.some((a, i) => a.colour !== kit.game.players[i].colour)) setCast(kit.game.players.map((p) => ({ ...p }))); if (useFestival.getState().total !== -kit.game.score) useFestival.setState({ total: -kit.game.score });
    kit.balls.count = Math.min(40, kit.game.balloons.length); kit.game.balloons.slice(0, 40).forEach((b, i) => { kit.balls.setMatrixAt(i, kit.m.makeTranslation(b.x, b.y, b.z)); kit.balls.setColorAt(i, kit.c.set(HOLI[b.colour])); }); kit.balls.instanceMatrix.needsUpdate = true; if (kit.balls.instanceColor) kit.balls.instanceColor.needsUpdate = true;
    kit.drops.update(dt, size.height, (camera as THREE.PerspectiveCamera).fov);
  });
  return <><primitive object={kit.marks} /><primitive object={kit.balls} /><primitive object={kit.drops.points} />{cast.map((a) => { const live = () => kit.game.players[a.id]; return <Festive key={a.id} look={a.look} woman={a.id % 2 === 1} mode="idle" stained={a.colour < 0 ? "#efeae0" : HOLI[a.colour]} line={() => live().say} place={() => { const p = live(); return { x: p.x, z: p.z, yaw: p.yaw, speed: p.speed }; }} />; })}</>;
}
function splatTexture() { const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d")!, r = seeded("splat"); x.fillStyle = "rgba(255,255,255,.85)"; for (let i = 0; i < 60; i++) { const a = r() * 6.28, d = r() ** 1.8 * 112, s = (1 - d / 130) * 34 * r() + 3; x.beginPath(); x.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, s * 1.3, s * 0.8, a, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export type { Me };
