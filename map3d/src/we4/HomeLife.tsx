import { Suspense, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { WorldLabel as Html } from "@/components/WorldLabel";
import * as THREE from "three";
import { GROUND_Y } from "@/game/vehicles";
import { getGameHour } from "@/three/DayNightCycle";
import { useSettingsStore } from "@/state/settingsStore";
import { Citizen, type Looks } from "./Citizen";
import type { DressedCity } from "./city";
import { closeUp } from "./doings";
import { household, welcome, type Member } from "./household";
import type { Room } from "./rooms";

type Player = RefObject<THREE.Group | null>;
const SILK = [["#8e1f3d", "#d9a21b"], ["#0f6b4f", "#d9a21b"], ["#23428f", "#c98a1c"], ["#b0561c", "#e5c04a"], ["#6a2a7b", "#d9a21b"], ["#1b6f78", "#e0b64a"]], COTTON = [["#8a8f6a", "#e8e2d0"], ["#7d5a6b", "#e8e2d0"], ["#51708a", "#e8e2d0"]];
function looksOf(m: Member, dressy: boolean): Looks {
  const [cloth, border] = (dressy ? SILK : [...COTTON, ...SILK])[m.seed % (dressy ? SILK.length : COTTON.length + SILK.length)], tall = (m.seed % 9) / 100;
  if (m.who === "child") return { child: true, shirt: dressy ? "#e9b53a" : ["#d5533f", "#3f7fbf", "#e5c25a"][m.seed % 3], pants: dressy ? "#efe6d0" : "#3a4660", robe: dressy ? "kurta" : undefined, height: 1.18 + tall };
  if (m.who === "uncle") return dressy ? { shirt: "#ece5d2", pants: "#f1ece0", border: "#a3432a", robe: "dhoti", clean: m.seed % 2 === 0, height: 1.66 + tall } : { shirt: "#cfc8b6", pants: "#4c5360", clean: m.seed % 2 === 0, height: 1.66 + tall };
  return { woman: true, shirt: border, pants: cloth, border, robe: "saree", height: (m.who === "ajji" ? 1.47 : 1.55) + tall };
}

/** People and pictures in the open homes around you. */
export default function HomeLife({ city, playerRef }: { city: DressedCity; playerRef: Player }) {
  const [near, setNear] = useState<{ rooms: Room[]; hour: number }>({ rooms: [], hour: 12 }), key = useRef(""), wait = useRef(0), season = useSettingsStore((s) => s.season), homes = useMemo(() => city.rooms.filter((r) => r.kind === "home"), [city]), guests = season === "ganesha" || season === "navaratri";
  useFrame((_, dt) => {
    if ((wait.current -= dt) > 0) return; wait.current = 0.4; const p = playerRef.current?.position; if (!p) return;
    const rooms = homes.map((r) => ({ r, d: Math.hypot(r.door.x - p.x, r.door.z - p.z) })).filter((e) => e.d < 26).sort((a, b) => a.d - b.d).slice(0, 3).map((e) => e.r), hour = Math.floor(getGameHour()), k = `${rooms.map((r) => r.id).sort().join()}|${hour}`;
    if (k !== key.current) { key.current = k; setNear({ rooms, hour }); }
  });
  return <group name="we4-homes">{near.rooms.map((r) => <group key={r.id}><Pictures room={r} /><Suspense fallback={null}>{household(r, near.hour, guests).map((m, i) => <Relative key={i} m={m} season={season} playerRef={playerRef} />)}</Suspense></group>)}</group>;
}

function Relative({ m, season, playerRef }: { m: Member; season: string; playerRef: Player }) {
  const looks = useMemo(() => looksOf(m, season !== "ordinary" && season !== "holi" && season !== "blossom"), [m.who, m.seed, season]), [say, setSay] = useState(false), yaw = useRef(m.yaw);
  useFrame((_, dt) => {
    const p = playerRef.current?.position; if (!p) return; const d = Math.hypot(p.x - m.x, p.z - m.z), want = d < 4 ? Math.atan2(p.x - m.x, p.z - m.z) : m.yaw;
    yaw.current += Math.atan2(Math.sin(want - yaw.current), Math.cos(want - yaw.current)) * Math.min(1, dt * 4);
    const now = d < 3.6 && performance.now() > closeUp.until; if (now !== say) setSay(now);
  });
  return <Citizen looks={looks} reach={34} now={() => ({ x: m.x, y: GROUND_Y - 0.01, z: m.z, yaw: yaw.current, speed: 0, mode: say ? "talk" : "wait" })}>
    {say && m.who !== "child" && <Html center position={[0, looks.height + 0.3, 0]} distanceFactor={5} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}><div className="said-aloud">{welcome(season, m.seed)}</div></Html>}
  </Citizen>;
}

let prints: THREE.MeshStandardMaterial[] | null = null;
/** Three things most front rooms have: a hill at sunset, a tear-off calendar, and a flower print. All drawn here. */
function wallPrints() {
  if (prints) return prints;
  const make = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 }); };
  prints = [
    make(320, 220, (x) => { const g = x.createLinearGradient(0, 0, 0, 220); g.addColorStop(0, "#7a3b6b"); g.addColorStop(0.55, "#f0934a"); g.addColorStop(1, "#ffd98a"); x.fillStyle = g; x.fillRect(0, 0, 320, 220); x.fillStyle = "#fff1c0"; x.beginPath(); x.arc(96, 132, 20, 0, 7); x.fill(); x.fillStyle = "#3c2238"; x.beginPath(); x.moveTo(0, 175); x.quadraticCurveTo(170, 105, 320, 160); x.lineTo(320, 220); x.lineTo(0, 220); x.fill(); for (let i = 0; i < 4; i++) { x.fillRect(182 + i * 26, 82 + (i % 2) * 6, 13, 66); } x.fillStyle = "#1e1420"; for (let i = 0; i < 16; i++) { x.beginPath(); x.arc(i * 22, 214 - (i % 3) * 4, 18, 0, 7); x.fill(); } }),
    make(200, 300, (x) => { x.fillStyle = "#f6f0e2"; x.fillRect(0, 0, 200, 300); x.fillStyle = "#b3232a"; x.fillRect(0, 0, 200, 62); x.fillStyle = "#fff"; x.font = "700 30px 'Nirmala UI', sans-serif"; x.textAlign = "center"; x.fillText("ಪಂಚಾಂಗ", 100, 42); x.font = "600 17px Bahnschrift, sans-serif"; for (let i = 0; i < 31; i++) { x.fillStyle = i % 7 === 0 ? "#b3232a" : "#2a2a2e"; x.fillText(String(i + 1), 22 + (i % 7) * 26, 100 + Math.floor(i / 7) * 38); } }),
    make(240, 240, (x) => { x.fillStyle = "#213d36"; x.fillRect(0, 0, 240, 240); for (const [cx, cy, r, c] of [[80, 92, 34, "#f2a2b8"], [156, 118, 42, "#e7577d"], [98, 172, 30, "#f7d27a"]] as [number, number, number, string][]) for (let i = 0; i < 9; i++) { x.save(); x.translate(cx, cy); x.rotate(i * 0.698); x.fillStyle = c; x.beginPath(); x.ellipse(r * 0.6, 0, r * 0.62, r * 0.27, 0, 0, 7); x.fill(); x.restore(); } }),
  ]; return prints;
}
const frame = new THREE.MeshStandardMaterial({ color: "#3a2417", roughness: 0.5 });
function Pictures({ room: r }: { room: Room }) {
  const list = useMemo(() => {
    // The left wall looks along r, the right wall the other way. Only as many as the depth of the room allows.
    const spot = (right: boolean, d: number, y: number, w: number, h: number, print: number) => { const u = right ? r.x0 + r.w - 0.03 : r.x0 + 0.03, dd = r.t + d, s = right ? -1 : 1; return { at: [r.a.x + r.r.x * u - r.n.x * dd, GROUND_Y + y, r.a.z + r.r.z * u - r.n.z * dd] as [number, number, number], yaw: Math.atan2(r.r.x * s, r.r.z * s), w, h, print }; };
    const l = [spot(false, 1.5, 1.6, 0.78, 0.54, 0)]; if (r.d > 3) l.push(spot(false, 2.45, 1.62, 0.36, 0.54, 1)); l.push(spot(true, Math.min(1.8, r.d - 0.6), 1.72, 0.5, 0.5, 2)); return l;
  }, [r]), mats = wallPrints();
  return <>{list.map((q, i) => <group key={i} position={q.at} rotation={[0, q.yaw, 0]}><mesh material={frame}><boxGeometry args={[q.w + 0.07, q.h + 0.07, 0.03]} /></mesh><mesh position={[0, 0, 0.017]} material={mats[q.print]}><planeGeometry args={[q.w, q.h]} /></mesh></group>)}</>;
}
