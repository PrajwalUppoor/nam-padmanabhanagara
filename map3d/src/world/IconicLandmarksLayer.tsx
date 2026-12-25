import React, { useMemo } from "react";
import { WorldLabel as Html } from "@/components/WorldLabel";
import * as THREE from "three";
import { isInWe4Area } from "@/we4/area";
import { PLACES } from "@/we4/places";
import { PNAGAR_LANDMARKS, type PNagarLandmark } from "@/game/pnagarLandmarks";
import { latLngToWorld } from "./geoWorld";
import { GROUND_Y } from "@/game/vehicles";
import { ParkGrassGround } from "./ParkGrassGround";
import { MarketStallCluster } from "./StreetStallsLayer";

/**
 * Procedural iconic kits — Tata Promont skyline, parks, hospitals, petrol, playgrounds.
 * Not a replacement for OSM tiles; adds readable unique places + Hollywood-style skyline.
 */

function ParkKit({ lm }: { lm: PNagarLandmark }) {
  const p = latLngToWorld(lm.lat, lngSafe(lm), GROUND_Y);
  const trees = useMemo(() => {
    const out: [number, number][] = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      out.push([Math.cos(a) * (18 + (i % 3) * 3), Math.sin(a) * (14 + (i % 2) * 4)]);
    }
    return out;
  }, []);

  return (
    <group position={[p.x, 0, p.z]}>
      <ParkGrassGround radius={22} flowerCount={40} />
      <mesh position={[0, GROUND_Y + 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[8.2, 9.8, 48]} />
        <meshStandardMaterial color="#6e5842" roughness={0.9} />
      </mesh>
      {!isInWe4Area(lm.lat, lm.lng) && trees.map(([x, z], i) => (
        <Tree key={i} x={x} z={z} h={5 + (i % 4)} />
      ))}
      <Label lm={lm} y={6} />
    </group>
  );
}

function PlaygroundKit({ lm }: { lm: PNagarLandmark }) {
  const p = latLngToWorld(lm.lat, lngSafe(lm), GROUND_Y);
  return (
    <group position={[p.x, 0, p.z]}>
      <ParkGrassGround size={[36, 24]} flowerCount={24} />
      {/* Simple goal posts */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 16, GROUND_Y, 0]}>
          <mesh position={[0, 1.2, -3]}>
            <boxGeometry args={[0.15, 2.4, 0.15]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
          <mesh position={[0, 1.2, 3]}>
            <boxGeometry args={[0.15, 2.4, 0.15]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
          <mesh position={[0, 2.4, 0]}>
            <boxGeometry args={[0.15, 0.15, 6]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
        </group>
      ))}
      <Label lm={lm} y={5} />
    </group>
  );
}

function HospitalKit({ lm }: { lm: PNagarLandmark }) {
  const p = latLngToWorld(lm.lat, lngSafe(lm), GROUND_Y);
  return (
    <group position={[p.x, 0, p.z]}>
      <mesh position={[0, GROUND_Y + 6, 0]} castShadow>
        <boxGeometry args={[22, 12, 16]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.65} />
      </mesh>
      <mesh position={[0, GROUND_Y + 12.5, 8.2]}>
        <boxGeometry args={[4, 4, 0.4]} />
        <meshStandardMaterial color="#ef4444" emissive="#b91c1c" emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[0, GROUND_Y + 12.5, 8.35]}>
        <boxGeometry args={[1.2, 3.2, 0.2]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
      <mesh position={[0, GROUND_Y + 12.5, 8.35]}>
        <boxGeometry args={[3.2, 1.2, 0.2]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
      <Label lm={lm} y={16} />
    </group>
  );
}

function PetrolKit({ lm }: { lm: PNagarLandmark }) {
  const p = latLngToWorld(lm.lat, lngSafe(lm), GROUND_Y);
  return (
    <group position={[p.x, 0, p.z]}>
      <mesh position={[0, GROUND_Y + 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[16, 12]} />
        <meshStandardMaterial color="#292524" roughness={0.85} />
      </mesh>
      <mesh position={[0, GROUND_Y + 3.2, 0]}>
        <boxGeometry args={[12, 0.3, 8]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
      {[-3, 3].map((x) => (
        <mesh key={x} position={[x, GROUND_Y + 1.6, 0]}>
          <cylinderGeometry args={[0.2, 0.25, 3.2, 8]} />
          <meshStandardMaterial color="#a8a29e" metalness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, GROUND_Y + 4.2, -3]}>
        <boxGeometry args={[6, 1.6, 0.3]} />
        <meshStandardMaterial color="#f59e0b" emissive="#b45309" emissiveIntensity={0.35} />
      </mesh>
      <Label lm={lm} y={7} />
    </group>
  );
}

function FlyoverKit({ lm }: { lm: PNagarLandmark }) {
  const p = latLngToWorld(lm.lat, lngSafe(lm), GROUND_Y);
  const h = lm.elevationM ?? 8;
  return (
    <group position={[p.x, 0, p.z]}>
      <mesh position={[0, GROUND_Y + h, 0]} receiveShadow>
        <boxGeometry args={[48, 0.7, 10]} />
        <meshStandardMaterial color="#57534e" roughness={0.8} />
      </mesh>
      {[-16, 0, 16].map((x) => (
        <mesh key={x} position={[x, GROUND_Y + h / 2, 0]}>
          <boxGeometry args={[1.4, h, 1.4]} />
          <meshStandardMaterial color="#78716c" />
        </mesh>
      ))}
      <Label lm={lm} y={h + 4} />
    </group>
  );
}

function TraditionalCluster({ lm }: { lm: PNagarLandmark }) {
  const p = latLngToWorld(lm.lat, lngSafe(lm), GROUND_Y);
  const colors = ["#fda4af", "#5eead4", "#fde68a", "#e7e5e4", "#a5b4fc"];
  const isMarket = lm.kind === "market";
  const houses = useMemo(() => {
    const out: { x: number; z: number; c: string; h: number; w: number }[] = [];
    for (let i = 0; i < 9; i++) {
      out.push({
        x: (i % 3) * 8 - 8,
        z: Math.floor(i / 3) * 9 - 9,
        c: colors[i % colors.length],
        h: 4 + (i % 3) * 1.4,
        w: 5 + (i % 2),
      });
    }
    return out;
  }, []);

  return (
    <group position={[p.x, 0, p.z]}>
      {houses.map((h, i) => (
        <group key={i} position={[h.x, 0, h.z]}>
          <mesh position={[0, GROUND_Y + h.h / 2, 0]} castShadow>
            <boxGeometry args={[h.w, h.h, 5.5]} />
            <meshStandardMaterial color={h.c} roughness={0.85} />
          </mesh>
          {/* Terrace tank */}
          <mesh position={[h.w * 0.2, GROUND_Y + h.h + 0.55, 0]}>
            <cylinderGeometry args={[0.55, 0.55, 1.1, 10]} />
            <meshStandardMaterial color="#0ea5e9" roughness={0.4} />
          </mesh>
        </group>
      ))}
      {isMarket ? <MarketStallCluster count={5} radius={14} /> : null}
      <Tree x={-14} z={4} h={7} />
      <Tree x={12} z={-6} h={6} />
      <Tree x={3} z={14} h={8} />
      <Label lm={lm} y={10} />
    </group>
  );
}

function Tree({ x, z, h }: { x: number; z: number; h: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, GROUND_Y + h * 0.35, 0]}>
        <cylinderGeometry args={[0.25, 0.35, h * 0.7, 6]} />
        <meshStandardMaterial color="#7c2d12" />
      </mesh>
      <mesh position={[0, GROUND_Y + h * 0.85, 0]}>
        <sphereGeometry args={[h * 0.35, 8, 8]} />
        <meshStandardMaterial color="#166534" roughness={1} />
      </mesh>
    </group>
  );
}

function Label({ lm, y }: { lm: PNagarLandmark; y: number }) {
  return (
    <Html center position={[0, y, 0]} distanceFactor={55} style={{ pointerEvents: "none" }}>
      <div
        style={{
          background: lm.iconic ? "rgba(120,53,15,0.92)" : "rgba(15,23,42,0.88)",
          color: "#fef3c7",
          padding: "4px 10px",
          borderRadius: 4,
          fontFamily: "system-ui, sans-serif",
          fontSize: 11,
          fontWeight: 700,
          border: lm.iconic ? "1px solid #fbbf24" : "1px solid #64748b",
          whiteSpace: "nowrap",
          textAlign: "center",
        }}
      >
        {lm.nameKn ? <div style={{ fontSize: 12 }}>{lm.nameKn}</div> : null}
        <div>{lm.name}</div>
      </div>
    </Html>
  );
}

function lngSafe(lm: PNagarLandmark) {
  return lm.lng;
}

function MarkerOnly({ lm }: { lm: PNagarLandmark }) {
  const p = latLngToWorld(lm.lat, lngSafe(lm), GROUND_Y);
  return (
    <group position={[p.x, 0, p.z]}>
      <mesh position={[0, GROUND_Y + 4, 0]}>
        <cylinderGeometry args={[0.18, 0.22, 8, 8]} />
        <meshStandardMaterial color="#f59e0b" emissive="#b45309" emissiveIntensity={0.25} />
      </mesh>
      <Label lm={lm} y={10} />
    </group>
  );
}

export function IconicLandmarksLayer() {
  return (
    <group name="iconic-landmarks">
      {PNAGAR_LANDMARKS.map((lm) => {
        switch (lm.kit) {
          case "promount_towers":
            return null; // drawn by PromontView, near and far
          case "park_green":
            if (lm.id === "banagiri_park") return null; // drawn by BanagiriPark
            return <ParkKit key={lm.id} lm={lm} />;
          case "playground":
            return <PlaygroundKit key={lm.id} lm={lm} />;
          case "hospital_block":
            if (lm.id === "devegowda_hospital" || PLACES.some((q) => q.id === lm.id.replace("_hospital", ""))) return null; // a real building you can enter
            return <HospitalKit key={lm.id} lm={lm} />;
          case "petrol_bunk":
            return <PetrolKit key={lm.id} lm={lm} />;
          case "flyover_span":
            return <FlyoverKit key={lm.id} lm={lm} />;
          case "traditional_cluster":
            // The street kit already draws the real houses here.
            if (isInWe4Area(lm.lat, lm.lng)) return null;
            return <TraditionalCluster key={lm.id} lm={lm} />;
          default:
            return <MarkerOnly key={lm.id} lm={lm} />;
        }
      })}
    </group>
  );
}
