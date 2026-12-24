import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useGLTF } from "@react-three/drei";
import { WorldLabel as Html } from "@/components/WorldLabel";
import * as THREE from "three";
import { GROUND_Y } from "@/game/vehicles";
import { fitGroundedModel } from "@/game/modelFit";
import { latLngToWorld } from "./geoWorld";
import {
  DEFAULT_STALL_VARIANTS,
  STALL_FALLBACK_COLORS,
  STREET_STALLS_MANIFEST_URL,
  stallGlbUrl,
  type StallPlacement,
  type StallVariantDef,
  type StreetStallsManifest,
} from "./streetStalls";

type AvailableMap = Record<string, boolean>;

async function isGlbResponse(res: Response): Promise<boolean> {
  if (!res.ok) return false;
  // Missing assets can return the SPA HTML with status 200. Check binary magic.
  const bytes = new Uint8Array(await res.arrayBuffer());
  return bytes.length >= 4 && bytes[0] === 0x67 && bytes[1] === 0x6c &&
    bytes[2] === 0x54 && bytes[3] === 0x46;
}


function ProceduralStall({
  variant,
  label,
}: {
  variant: string;
  label?: string;
}) {
  const colors = STALL_FALLBACK_COLORS[variant] || STALL_FALLBACK_COLORS.snack;
  return (
    <group>
      {/* Cart / counter */}
      <mesh position={[0, GROUND_Y + 0.55, 0]} castShadow>
        <boxGeometry args={[2.2, 1.0, 1.2]} />
        <meshStandardMaterial color={colors.counter} roughness={0.9} />
      </mesh>
      {/* Wheels hint */}
      {[-0.7, 0.7].map((x) => (
        <mesh key={x} position={[x, GROUND_Y + 0.22, 0.55]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.22, 0.22, 0.12, 10]} />
          <meshStandardMaterial color="#1c1917" roughness={0.8} />
        </mesh>
      ))}
      {/* Poles */}
      {[-0.95, 0.95].map((x) =>
        [-0.45, 0.45].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, GROUND_Y + 1.55, z]}>
            <cylinderGeometry args={[0.04, 0.05, 1.6, 6]} />
            <meshStandardMaterial color="#a8a29e" metalness={0.25} roughness={0.55} />
          </mesh>
        ))
      )}
      {/* Tarpaulin canopy */}
      <mesh position={[0, GROUND_Y + 2.35, 0]} rotation={[-0.08, 0, 0]}>
        <boxGeometry args={[2.5, 0.06, 1.6]} />
        <meshStandardMaterial color={colors.canopy} roughness={0.95} />
      </mesh>
      <mesh position={[0, GROUND_Y + 2.2, 0.72]} rotation={[0.35, 0, 0]}>
        <boxGeometry args={[2.45, 0.05, 0.7]} />
        <meshStandardMaterial color={colors.canopy} roughness={0.95} />
      </mesh>
      {/* Display crates */}
      <mesh position={[-0.55, GROUND_Y + 1.15, 0.15]}>
        <boxGeometry args={[0.55, 0.35, 0.45]} />
        <meshStandardMaterial color={colors.accent} roughness={0.85} />
      </mesh>
      <mesh position={[0.5, GROUND_Y + 1.2, 0.1]}>
        <boxGeometry args={[0.5, 0.4, 0.4]} />
        <meshStandardMaterial color="#fef3c7" roughness={0.9} />
      </mesh>
      {/* Sign board */}
      <mesh position={[0, GROUND_Y + 1.85, -0.55]}>
        <boxGeometry args={[1.4, 0.45, 0.06]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.7} />
      </mesh>
      {label ? (
        <Html center position={[0, GROUND_Y + 2.85, 0]} distanceFactor={22} style={{ pointerEvents: "none" }}>
          <div
            style={{
              background: "rgba(15,23,42,0.85)",
              color: "#fef3c7",
              padding: "2px 8px",
              borderRadius: 3,
              fontSize: 11,
              fontWeight: 700,
              whiteSpace: "nowrap",
            }}
          >
            {label}
          </div>
        </Html>
      ) : null}
    </group>
  );
}

function StallGlb({
  url,
  targetLength,
}: {
  url: string;
  targetLength: number;
}) {
  const { scene } = useGLTF(url);
  const group = useMemo(() => {
    const g = new THREE.Group();
    g.add(scene.clone(true));
    fitGroundedModel(g, targetLength, GROUND_Y);
    g.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    return g;
  }, [scene, targetLength]);
  return <primitive object={group} />;
}

function StallInstance({
  placement,
  variant,
  glbReady,
}: {
  placement: StallPlacement;
  variant: StallVariantDef;
  glbReady: boolean;
}) {
  const pos = latLngToWorld(placement.lat, placement.lng, GROUND_Y);
  const url = stallGlbUrl(variant.file);
  const label = placement.label || variant.label;
  const scale = placement.scale ?? 1;

  return (
    <group
      position={[pos.x, 0, pos.z]}
      rotation={[0, placement.rotationY || 0, 0]}
      scale={[scale, scale, scale]}
    >
      {glbReady ? (
        <Suspense fallback={<ProceduralStall variant={placement.variant} label={label} />}>
          <StallGlb url={url} targetLength={variant.targetLength} />
          {label ? (
            <Html center position={[0, GROUND_Y + 3.2, 0]} distanceFactor={24} style={{ pointerEvents: "none" }}>
              <div
                style={{
                  background: "rgba(15,23,42,0.8)",
                  color: "#fef3c7",
                  padding: "2px 8px",
                  borderRadius: 3,
                  fontSize: 11,
                  fontWeight: 700,
                  whiteSpace: "nowrap",
                }}
              >
                {label}
              </div>
            </Html>
          ) : null}
        </Suspense>
      ) : (
        <ProceduralStall variant={placement.variant} label={label} />
      )}
    </group>
  );
}

/**
 * Street stalls from Unity Indian Street Stalls pack (GLB) with procedural fallback.
 */
export function StreetStallsLayer() {
  const [manifest, setManifest] = useState<StreetStallsManifest | null>(null);
  const [available, setAvailable] = useState<AvailableMap>({});

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(STREET_STALLS_MANIFEST_URL, { cache: "no-store" });
        if (!res.ok) throw new Error("manifest missing");
        const doc = (await res.json()) as StreetStallsManifest;
        if (!alive) return;
        setManifest(doc);

        const variants = { ...DEFAULT_STALL_VARIANTS, ...(doc.variants || {}) };
        const checks = await Promise.all(
          Object.entries(variants).map(async ([id, def]) => {
            const url = stallGlbUrl(def.file);
            try {
              const get = await fetch(url, {
                method: "GET",
                headers: { Range: "bytes=0-3" },
                cache: "no-store",
              });
              return [id, await isGlbResponse(get)] as const;
            } catch {
              return [id, false] as const;
            }
          })
        );
        if (!alive) return;
        const map: AvailableMap = {};
        for (const [id, ok] of checks) map[id] = ok;
        setAvailable(map);
      } catch {
        if (alive) {
          setManifest({
            version: 1,
            unityPackUrl: "https://assetstore.unity.com/packages/3d/props/furniture/indian-street-stalls-216128",
            variants: DEFAULT_STALL_VARIANTS,
            placements: [],
          });
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const variants = useMemo(
    () => ({ ...DEFAULT_STALL_VARIANTS, ...(manifest?.variants || {}) }),
    [manifest]
  );
  const placements = manifest?.placements || [];

  if (!placements.length) return null;

  return (
    <group name="street-stalls">
      {placements.map((p) => {
        const v = variants[p.variant] || DEFAULT_STALL_VARIANTS.snack;
        return (
          <StallInstance
            key={p.id}
            placement={p}
            variant={v}
            glbReady={!!available[p.variant]}
          />
        );
      })}
    </group>
  );
}

/** Cluster of stalls for a market landmark (local offsets in meters). */
export function MarketStallCluster({
  count = 5,
  radius = 10,
}: {
  count?: number;
  radius?: number;
}) {
  const [available, setAvailable] = useState<AvailableMap>({});
  const order: (keyof typeof DEFAULT_STALL_VARIANTS)[] = ["chai", "panipuri", "fruit", "juice", "snack"];

  useEffect(() => {
    let alive = true;
    (async () => {
      const checks = await Promise.all(
        order.map(async (id) => {
          const def = DEFAULT_STALL_VARIANTS[id];
          try {
            const res = await fetch(stallGlbUrl(def.file), {
              method: "GET",
              headers: { Range: "bytes=0-3" },
              cache: "no-store",
            });
            return [id, await isGlbResponse(res)] as const;
          } catch {
            return [id, false] as const;
          }
        })
      );
      if (!alive) return;
      const map: AvailableMap = {};
      for (const [id, ok] of checks) map[id] = ok;
      setAvailable(map);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const items = useMemo(() => {
    const out: { variant: keyof typeof DEFAULT_STALL_VARIANTS; x: number; z: number; rot: number }[] = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.4;
      out.push({
        variant: order[i % order.length],
        x: Math.cos(a) * radius,
        z: Math.sin(a) * radius,
        rot: a + Math.PI,
      });
    }
    return out;
  }, [count, radius]);

  return (
    <group>
      {items.map((it, i) => {
        const v = DEFAULT_STALL_VARIANTS[it.variant];
        const ready = !!available[it.variant];
        return (
          <group key={i} position={[it.x, 0, it.z]} rotation={[0, it.rot, 0]}>
            {ready ? (
              <Suspense fallback={<ProceduralStall variant={it.variant} label={v.label} />}>
                <StallGlb url={stallGlbUrl(v.file)} targetLength={v.targetLength} />
              </Suspense>
            ) : (
              <ProceduralStall variant={it.variant} label={v.label} />
            )}
          </group>
        );
      })}
    </group>
  );
}
