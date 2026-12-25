import { isInWe4Area } from "@/we4/area";
import React, { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, useGLTF } from "@react-three/drei";
import { WorldLabel as Html } from "@/components/WorldLabel";
import * as THREE from "three";
import { GROUND_Y } from "@/game/vehicles";
import { fitGroundedModel } from "@/game/modelFit";
import { useWorldCraftStore } from "./worldStore";
import { buildRibbonGeometry, latLngToWorld } from "./geoWorld";
import type {
  FlyoverSpec,
  InteriorSpec,
  InteractionSpec,
  LightSpec,
  PathRibbonSpec,
  PropSpec,
  SignalSpec,
  SpriteSpec,
  TreeSpec,
  WallSpec,
} from "./types";

type Vec3Like = [number, number, number];

function PropGlb({ url, targetLength }: { url: string; targetLength: number }) {
  const { scene } = useGLTF(url);
  const group = useMemo(() => {
    const g = new THREE.Group();
    g.add(scene.clone(true));
    fitGroundedModel(g, targetLength, 0);
    return g;
  }, [scene, targetLength]);
  return <primitive object={group} />;
}

function PropMesh({ spec }: { spec: PropSpec }) {
  const pos = latLngToWorld(spec.lat, spec.lng, spec.y ?? GROUND_Y);
  const scale = spec.scale;
  const s: Vec3Like = Array.isArray(scale)
    ? scale
    : typeof scale === "number"
      ? [scale, scale, scale]
      : [1, 1, 1];
  const size = spec.size || [1, 1, 1];
  const shape = spec.shape || "box";
  const modelUrl = spec.modelUrl;
  const textureUrl = (spec as any).textureUrl;

  const texture = useMemo(() => {
    if (!textureUrl) return null;
    const loader = new THREE.TextureLoader();
    const tex = loader.load(textureUrl);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [textureUrl]);

  return (
    <group position={[pos.x, pos.y, pos.z]} rotation={[0, spec.rotationY || 0, 0]} scale={s}>
      {modelUrl ? (
        <Suspense
          fallback={
            <mesh castShadow={false} receiveShadow position={[0, size[1] / 2, 0]}>
              <boxGeometry args={size} />
              <meshStandardMaterial color={spec.color || "#94a3b8"} roughness={0.85} />
            </mesh>
          }
        >
          <PropGlb url={modelUrl} targetLength={spec.modelTargetLength ?? Math.max(size[0], size[2], 2.5)} />
        </Suspense>
      ) : (
        <mesh castShadow={false} receiveShadow position={[0, size[1] / 2, 0]}>
          {shape === "box" && <boxGeometry args={size} />}
          {shape === "cylinder" && (
            <cylinderGeometry args={[size[0] / 2, size[0] / 2, size[1], 12]} />
          )}
          {shape === "sphere" && <sphereGeometry args={[size[0] / 2, 12, 12]} />}
          {shape === "cone" && <coneGeometry args={[size[0] / 2, size[1], 12]} />}
          {shape === "plane" && <planeGeometry args={[size[0], size[2]]} />}
          <meshStandardMaterial
            color={texture ? "#ffffff" : spec.color || "#94a3b8"}
            map={texture || undefined}
            roughness={spec.roughness ?? 0.85}
            metalness={spec.metalness ?? 0.05}
          />
        </mesh>
      )}
      {spec.label && (
        <Html distanceFactor={18} position={[0, (modelUrl ? 2.8 : size[1]) + 0.4, 0]} style={{ pointerEvents: "none" }}>
          <div
            style={{
              color: "#fff",
              fontSize: 11,
              background: "rgba(0,0,0,0.55)",
              padding: "2px 6px",
              borderRadius: 4,
            }}
          >
            {spec.label}
          </div>
        </Html>
      )}
    </group>
  );
}

function SpriteMesh({ spec }: { spec: SpriteSpec }) {
  const pos = latLngToWorld(spec.lat, spec.lng, spec.y ?? GROUND_Y + 1.5);
  const w = spec.width ?? 1.2;
  const h = spec.height ?? 1.2;
  const inner = (
    <mesh>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial color={spec.color || "#e2e8f0"} transparent opacity={0.92} side={THREE.DoubleSide} />
    </mesh>
  );
  return (
    <group position={[pos.x, pos.y, pos.z]}>
      {spec.billboard !== false ? <Billboard follow>{inner}</Billboard> : inner}
      {spec.text && (
        <Html center distanceFactor={16} style={{ pointerEvents: "none" }}>
          <div style={{ color: "#0f172a", fontWeight: 700, fontSize: 12, textAlign: "center", maxWidth: 120 }}>
            {spec.text}
          </div>
        </Html>
      )}
    </group>
  );
}

function TreeMesh({ spec }: { spec: TreeSpec }) {
  const pos = latLngToWorld(spec.lat, spec.lng, GROUND_Y);
  const h = spec.height ?? (spec.species === "coconut" ? 7 : 5);
  const isGulmohar = spec.species === "gulmohar";
  const canopy = spec.canopyColor || (isGulmohar ? "#e03a1e" : "#3f7d4e");
  const trunk = spec.trunkColor || (isGulmohar ? "#786154" : "#5c4033");
  const trunkH = h * 0.52;

  return (
    <group position={[pos.x, pos.y, pos.z]}>
      {/* Main trunk */}
      <mesh position={[0, trunkH / 2, 0]}>
        <cylinderGeometry args={[isGulmohar ? 0.22 : 0.12, isGulmohar ? 0.35 : 0.18, trunkH, 7]} />
        <meshStandardMaterial color={trunk} roughness={0.95} />
      </mesh>

      {/* Canopy representation */}
      {isGulmohar ? (
        <group position={[0, trunkH, 0]}>
          {/* Spreading umbrella canopy lobes mimicking Benglooru gulmohar trees */}
          <mesh position={[0, h * 0.18, 0]} scale={[1.3, 0.55, 1.3]}>
            <sphereGeometry args={[h * 0.42, 10, 8]} />
            <meshStandardMaterial color={canopy} roughness={0.88} />
          </mesh>
          <mesh position={[h * 0.22, h * 0.14, h * 0.18]} scale={[1.1, 0.48, 1.0]}>
            <sphereGeometry args={[h * 0.32, 8, 7]} />
            <meshStandardMaterial color="#ea580c" roughness={0.88} />
          </mesh>
          <mesh position={[-h * 0.2, h * 0.12, -h * 0.15]} scale={[1.0, 0.45, 1.1]}>
            <sphereGeometry args={[h * 0.3, 8, 7]} />
            <meshStandardMaterial color="#dc2626" roughness={0.88} />
          </mesh>
          {/* Fallen scarlet flower petals on ground */}
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[h * 0.38, 12]} />
            <meshBasicMaterial color="#b91c1c" transparent opacity={0.38} depthWrite={false} />
          </mesh>
        </group>
      ) : (
        <mesh position={[0, trunkH + h * 0.22, 0]}>
          <sphereGeometry args={[h * 0.28, 8, 8]} />
          <meshStandardMaterial color={canopy} roughness={0.9} />
        </mesh>
      )}
    </group>
  );
}

function RibbonMesh({
  spec,
  defaultColor,
  defaultWidth,
  defaultY,
}: {
  spec: PathRibbonSpec;
  defaultColor: string;
  defaultWidth: number;
  defaultY: number;
}) {
  const width = spec.width ?? defaultWidth;
  const isDrain = spec.kind === "drainage";
  const depth = spec.depth ?? 0.35;
  const y = isDrain ? (spec.y ?? defaultY) - depth / 2 : spec.y ?? defaultY;
  const geom = useMemo(
    () => buildRibbonGeometry(spec.points, width / 2, y),
    [spec.points, width, y]
  );
  return (
    <mesh geometry={geom} receiveShadow>
      <meshStandardMaterial
        color={spec.color || (isDrain ? "#0f172a" : defaultColor)}
        roughness={0.92}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

function WallMesh({ spec }: { spec: WallSpec }) {
  const segments = useMemo(() => {
    const pts = spec.points;
    if (!pts || pts.length < 2) return [] as { pos: THREE.Vector3; len: number; angle: number; h: number; thick: number }[];
    const list = [];
    const h = spec.height ?? 1.6;
    const thick = spec.thickness ?? 0.22;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = latLngToWorld(pts[i].lat, pts[i].lng, GROUND_Y);
      const b = latLngToWorld(pts[i + 1].lat, pts[i + 1].lng, GROUND_Y);
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.sqrt(dx * dx + dz * dz);
      if (len < 0.2) continue;
      list.push({
        pos: new THREE.Vector3((a.x + b.x) / 2, GROUND_Y + h / 2, (a.z + b.z) / 2),
        len,
        angle: Math.atan2(dx, dz),
        h,
        thick,
      });
    }
    return list;
  }, [spec]);

  return (
    <group>
      {segments.map((s, i) => (
        <mesh key={i} position={s.pos} rotation={[0, s.angle, 0]}>
          <boxGeometry args={[s.thick, s.h, s.len]} />
          <meshStandardMaterial
            color={spec.color || (spec.compound ? "#c0c0c0" : "#8b7355")}
            roughness={0.9}
          />
        </mesh>
      ))}
    </group>
  );
}

function FlyoverMesh({ spec }: { spec: FlyoverSpec }) {
  const width = spec.width ?? 8;
  const deckH = spec.deckHeight ?? 6;
  const deck = useMemo(
    () => buildRibbonGeometry(spec.points, width / 2, GROUND_Y + deckH),
    [spec.points, width, deckH]
  );
  const pillars = useMemo(() => {
    const spacing = spec.pillarSpacing ?? 18;
    const pts = spec.points;
    const out: THREE.Vector3[] = [];
    if (!pts || pts.length < 2) return out;
    let traveled = 0;
    let nextAt = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = latLngToWorld(pts[i].lat, pts[i].lng, GROUND_Y);
      const b = latLngToWorld(pts[i + 1].lat, pts[i + 1].lng, GROUND_Y);
      const seg = a.distanceTo(b);
      while (nextAt <= traveled + seg && out.length < 48) {
        const u = (nextAt - traveled) / Math.max(seg, 0.001);
        out.push(new THREE.Vector3().lerpVectors(a, b, THREE.MathUtils.clamp(u, 0, 1)));
        nextAt += spacing;
      }
      traveled += seg;
    }
    return out;
  }, [spec.points, spec.pillarSpacing]);

  return (
    <group>
      <mesh geometry={deck}>
        <meshStandardMaterial color={spec.color || "#6b7280"} roughness={0.88} side={THREE.DoubleSide} />
      </mesh>
      {pillars.map((p, i) => (
        <mesh key={i} position={[p.x, GROUND_Y + deckH / 2, p.z]}>
          <cylinderGeometry args={[0.45, 0.55, deckH, 8]} />
          <meshStandardMaterial color="#4b5563" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

function SignalMesh({ spec }: { spec: SignalSpec }) {
  const pos = latLngToWorld(spec.lat, spec.lng, GROUND_Y);
  const phase = useRef(0);
  const lightMat = useRef<THREE.MeshStandardMaterial>(null);
  useFrame((_, dt) => {
    if (spec.kind !== "traffic_signal") return;
    phase.current += dt;
    const cycle = spec.phaseSeconds ?? 8;
    const t = phase.current % (cycle * 3);
    const color = t < cycle ? "#22c55e" : t < cycle * 2 ? "#eab308" : "#ef4444";
    if (lightMat.current) {
      lightMat.current.color.set(color);
      lightMat.current.emissive.set(color);
    }
  });

  if (spec.kind === "street_lamp") {
    return (
      <group position={[pos.x, pos.y, pos.z]}>
        <mesh position={[0, 3, 0]}>
          <cylinderGeometry args={[0.05, 0.07, 6, 6]} />
          <meshStandardMaterial color="#6b7280" metalness={0.8} />
        </mesh>
        <mesh position={[0.6, 5.7, 0]}>
          <sphereGeometry args={[0.14, 8, 8]} />
          <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={1.2} />
        </mesh>
        <pointLight position={[0.6, 5.5, 0]} intensity={0.5} distance={16} color="#ffd27a" />
      </group>
    );
  }

  return (
    <group position={[pos.x, pos.y, pos.z]}>
      <mesh position={[0, 2.2, 0]}>
        <cylinderGeometry args={[0.06, 0.08, 4.4, 6]} />
        <meshStandardMaterial color="#374151" />
      </mesh>
      <mesh position={[0, 4.5, 0.15]}>
        <boxGeometry args={[0.35, 0.9, 0.25]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
      <mesh position={[0, 4.7, 0.28]}>
        <sphereGeometry args={[0.1, 8, 8]} />
        <meshStandardMaterial ref={lightMat} color="#22c55e" emissive="#22c55e" emissiveIntensity={1.5} />
      </mesh>
    </group>
  );
}

function InteriorMesh({ spec }: { spec: InteriorSpec }) {
  if (spec.open === false) return null;
  const origin = latLngToWorld(spec.lat, spec.lng, GROUND_Y + 0.05);
  return (
    <group position={[origin.x, origin.y, origin.z]} rotation={[0, spec.entranceFacing || 0, 0]}>
      {spec.rooms.map((room) => (
        <group key={room.id} position={room.offset}>
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[room.size[0], room.size[2]]} />
            <meshStandardMaterial color={room.color || "#d6d3d1"} roughness={0.95} />
          </mesh>
          <mesh position={[0, room.size[1] / 2, -room.size[2] / 2]}>
            <boxGeometry args={[room.size[0], room.size[1], 0.12]} />
            <meshStandardMaterial color="#e7e5e4" />
          </mesh>
          <mesh position={[-room.size[0] / 2, room.size[1] / 2, 0]}>
            <boxGeometry args={[0.12, room.size[1], room.size[2]]} />
            <meshStandardMaterial color="#e7e5e4" />
          </mesh>
          <mesh position={[room.size[0] / 2, room.size[1] / 2, 0]}>
            <boxGeometry args={[0.12, room.size[1], room.size[2]]} />
            <meshStandardMaterial color="#e7e5e4" />
          </mesh>
          {(room.furniture || []).map((f) => (
            <mesh key={f.id} position={f.offset}>
              {f.shape === "cylinder" ? (
                <cylinderGeometry args={[f.size[0] / 2, f.size[0] / 2, f.size[1], 10]} />
              ) : (
                <boxGeometry args={f.size} />
              )}
              <meshStandardMaterial color={f.color || "#78716c"} />
            </mesh>
          ))}
          <Html position={[0, room.size[1] + 0.3, 0]} center style={{ pointerEvents: "none" }}>
            <div
              style={{
                fontSize: 11,
                color: "#fff",
                background: "rgba(0,0,0,0.5)",
                padding: "2px 8px",
                borderRadius: 4,
              }}
            >
              {room.name}
            </div>
          </Html>
        </group>
      ))}
    </group>
  );
}

function InteractionZone({ spec }: { spec: InteractionSpec }) {
  const pos = latLngToWorld(spec.lat, spec.lng, GROUND_Y);
  const r = spec.radius ?? 3;
  return (
    <group position={[pos.x, pos.y, pos.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <ringGeometry args={[r * 0.85, r, 24]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>
      <Html center position={[0, 1.6, 0]} style={{ pointerEvents: "none" }}>
        <div
          style={{
            background: "rgba(15,23,42,0.85)",
            color: "#fbbf24",
            border: "1px solid #fbbf24",
            padding: "4px 10px",
            borderRadius: 6,
            fontFamily: "monospace",
            fontSize: 12,
            whiteSpace: "nowrap",
          }}
        >
          {spec.prompt}
        </div>
      </Html>
    </group>
  );
}

function CraftLight({ spec }: { spec: LightSpec }) {
  const pos = latLngToWorld(spec.lat, spec.lng, spec.y ?? GROUND_Y + 4);
  const intensity = spec.intensity ?? 0.8;
  const color = spec.color || "#fff2d6";
  if (spec.lightType === "ambient") return <ambientLight intensity={intensity} color={color} />;
  if (spec.lightType === "spot") {
    return (
      <spotLight
        position={[pos.x, pos.y, pos.z]}
        intensity={intensity}
        color={color}
        distance={spec.distance ?? 40}
        angle={0.5}
        penumbra={0.4}
      />
    );
  }
  return (
    <pointLight position={[pos.x, pos.y, pos.z]} intensity={intensity} color={color} distance={spec.distance ?? 22} />
  );
}

export function WorldEnvController() {
  const env = useWorldCraftStore((s) => s.doc.env);
  const rainRef = useRef<THREE.Points>(null);

  useFrame((state, dt) => {
    const fog = state.scene.fog as THREE.Fog | null;
    if (fog) {
      fog.near = env.fogNear;
      fog.far = env.fogFar;
      // The usual colour follows the time of day (DayNightCycle); only a chosen one is fixed.
      if (env.fogColor.toLowerCase() !== "#cbb896") fog.color.set(env.fogColor);
    }
    if (!env.rainEnabled || !rainRef.current) return;
    const attr = rainRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const speed = 16 * env.rainIntensity;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 1] -= dt * speed;
      if (arr[i + 1] < 0) arr[i + 1] = 30 + Math.random() * 15;
    }
    attr.needsUpdate = true;
    const cam = state.camera.position;
    rainRef.current.position.set(cam.x, 0, cam.z);
  });

  const rainGeo = useMemo(() => {
    const count = Math.floor(900 * Math.max(0.2, env.rainIntensity));
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 70;
      positions[i * 3 + 1] = Math.random() * 35;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return g;
  }, [env.rainEnabled, env.rainIntensity]);

  if (!env.rainEnabled) return null;
  return (
    <points ref={rainRef} geometry={rainGeo}>
      <pointsMaterial color="#a0b4c8" size={0.11} transparent opacity={0.55} depthWrite={false} />
    </points>
  );
}

export function WorldCraftLayer() {
  const objects = useWorldCraftStore((s) => s.doc.objects);
  return (
    <group name="world-craft">
      <WorldEnvController />
      {objects.map((o) => {
        switch (o.kind) {
          case "prop":
            return <PropMesh key={o.id} spec={o} />;
          case "sprite":
            return <SpriteMesh key={o.id} spec={o} />;
          case "tree":
            if (isInWe4Area(o.lat, o.lng)) return null; // photo trees grow here instead
            return <TreeMesh key={o.id} spec={o} />;
          case "footpath":
            return (
              <RibbonMesh key={o.id} spec={o} defaultColor="#9ca3af" defaultWidth={2.2} defaultY={GROUND_Y - 0.02} />
            );
          case "pavement":
            return (
              <RibbonMesh key={o.id} spec={o} defaultColor="#a8a29e" defaultWidth={3} defaultY={GROUND_Y - 0.015} />
            );
          case "road":
            return (
              <RibbonMesh key={o.id} spec={o} defaultColor="#2f2f32" defaultWidth={7} defaultY={GROUND_Y - 0.04} />
            );
          case "drainage":
            return (
              <RibbonMesh key={o.id} spec={o} defaultColor="#0f172a" defaultWidth={0.9} defaultY={GROUND_Y - 0.08} />
            );
          case "wall":
            return <WallMesh key={o.id} spec={o} />;
          case "flyover":
            return <FlyoverMesh key={o.id} spec={o} />;
          case "traffic_signal":
          case "street_lamp":
            return <SignalMesh key={o.id} spec={o} />;
          case "interior":
            return <InteriorMesh key={o.id} spec={o} />;
          case "interaction":
            return <InteractionZone key={o.id} spec={o} />;
          case "light":
            return <CraftLight key={o.id} spec={o} />;
          default:
            return null;
        }
      })}
    </group>
  );
}

/** Load craft.json once + poll for agent file writes; expose window bridge */
export function WorldCraftBootstrap() {
  const loadFromJson = useWorldCraftStore((s) => s.loadFromJson);
  useEffect(() => {
    let cancelled = false;
    let lastUpdated = "";

    const pull = async () => {
      try {
        const res = await fetch("/world/craft.json", { cache: "no-store" });
        if (!res.ok) {
          if (!cancelled && !lastUpdated) loadFromJson({ version: 1, objects: [], env: {}, anim: {} });
          return;
        }
        const json = await res.json();
        if (cancelled) return;
        if (json.updatedAt && json.updatedAt === lastUpdated) return;
        lastUpdated = json.updatedAt || String(Date.now());
        loadFromJson(json);
      } catch {
        if (!cancelled && !lastUpdated) loadFromJson({ version: 1, objects: [], env: {}, anim: {} });
      }
    };

    pull();
    const id = window.setInterval(pull, 2500);
    import("./worldStore").then((m) => m.installWorldDebugBridge());
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [loadFromJson]);
  return null;
}
