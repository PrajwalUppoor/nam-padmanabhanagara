import React, { useRef, useEffect, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Sky } from "@react-three/drei";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { useAdminStore } from "@/state/adminStore";

let gameHour=12;
export function getGameHour(){return gameHour;}

/**
 * Continuous Bangalore day/night — Promont/Hanumagiri sunsets biased westward.
 * dayNightSpeed 1.0 ≈ readable day cycle for cinematic capture.
 */
export function DayNightCycle() {
  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);
  const ambRef = useRef<THREE.AmbientLight>(null);
  const timeOfDay = useAdminStore((state) => state.timeOfDay);
  const dayNightSpeed = useAdminStore((state) => state.physics.dayNightSpeed);
  const rainEnabled = useAdminStore((state) => state.rainEnabled);
  const streetLightsOn = useAdminStore((state) => state.streetLightsOn);
  const clockRef = useRef(12);
  const rainRef = useRef<THREE.Points>(null);
  const { scene, gl } = useThree();
  useEffect(() => {
    // PBR vehicle paints need indirect reflections; hemisphere lights alone
    // leave metallic GLTF materials black. Bake once without a network HDRI.
    const previous = scene.environment;
    const generator = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = generator.fromScene(room, 0.04);
    scene.environment = target.texture;
    room.dispose();
    generator.dispose();
    return () => {
      scene.environment = previous;
      target.dispose();
    };
  }, [scene, gl]);
  const [sunPos, setSunPos] = useState<[number, number, number]>([80, 120, 40]);
  const sunAcc = useRef(0);

  useEffect(() => {
    switch (timeOfDay) {
      case "morning":
        clockRef.current = 7.2;
        break;
      case "noon":
        clockRef.current = 12;
        break;
      case "sunset":
        clockRef.current = 18.1;
        break;
      case "night":
        clockRef.current = 21.5;
        break;
      default:
        break;
    }
  }, [timeOfDay]);

  useEffect(() => {
    if (!rainEnabled) return;
    const count = 1200;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 80;
      positions[i * 3 + 1] = Math.random() * 40;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 80;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xa0b4c8,
      size: 0.12,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    rainRef.current = pts;
    scene.add(pts);
    return () => {
      scene.remove(pts);
      geo.dispose();
      mat.dispose();
      rainRef.current = null;
    };
  }, [rainEnabled, scene]);

  useFrame((_s, delta) => {
    clockRef.current = (clockRef.current + delta * (dayNightSpeed ?? 1) * 0.05) % 24;
    const time = clockRef.current;
    gameHour=time;
    // West-biased sun arc so Promont ridge catches golden hour
    const angle = ((time - 6) / 12) * Math.PI;
    const sunY = Math.sin(angle) * 280;
    const sunX = Math.cos(angle) * -240;
    const sunZ = Math.cos(angle) * 40;
    const day = time >= 6 && time <= 18.5;
    const dusk = time > 16.5 && time < 19.2;
    const dawn = time > 5.5 && time < 8;

    sunAcc.current += delta;
    if (sunAcc.current > 0.35) {
      sunAcc.current = 0;
      setSunPos([sunX, sunY, sunZ]);
    }

    if (dirLightRef.current) {
      dirLightRef.current.position.set(sunX, Math.max(sunY, 25), sunZ);
      dirLightRef.current.intensity = day ? (dusk || dawn ? 0.85 : 1.2) : streetLightsOn ? 0.35 : 0.25;
      dirLightRef.current.color.setHex(
        dusk ? 0xff7a3d : dawn ? 0xffc08a : day ? 0xfff2d6 : 0x8ba6c6
      );
      dirLightRef.current.castShadow = false;
    }
    if (hemiLightRef.current) {
      hemiLightRef.current.intensity = day ? (dusk ? 0.65 : 1.1) : streetLightsOn ? 0.32 : 0.22;
      if (dusk) hemiLightRef.current.color.set("#ffb38a");
      else hemiLightRef.current.color.set("#87b8d4");
    }
    if (ambRef.current) {
      ambRef.current.intensity = day ? (dusk ? 0.38 : 0.48) : streetLightsOn ? 0.45 : 0.35;
      ambRef.current.color.set(dusk ? "#ffd7b5" : day ? "#fff5e6" : "#2a3b53");
    }

    if (rainRef.current) {
      const pos = rainRef.current.geometry.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] -= delta * 18;
        if (arr[i + 1] < 0) arr[i + 1] = 35 + Math.random() * 10;
      }
      pos.needsUpdate = true;
      const cam = _s.camera.position;
      rainRef.current.position.set(cam.x, 0, cam.z);
    }

    // Warm fog at golden hour for Uncharted-like readability
    if (scene.fog && scene.fog instanceof THREE.Fog) {
      scene.fog.color.set(dusk ? "#e8a87c" : dawn ? "#c9b8a0" : day ? "#c6d5dc" : "#0f172a");
    }
  });

  return (
    <>
      <ambientLight ref={ambRef} intensity={0.45} color="#fff5e6" />
      <directionalLight ref={dirLightRef} castShadow={false} intensity={1.1} color="#fff2d6" />
      <hemisphereLight ref={hemiLightRef} args={["#87b8d4", "#c4a574", 0.4]} />
      <Sky
        distance={450000}
        sunPosition={sunPos}
        inclination={0.49}
        azimuth={0.18}
        mieCoefficient={0.006}
        mieDirectionalG={0.75}
        rayleigh={duskRayleigh(sunPos[1])}
        turbidity={sunPos[1] < 80 ? 8 : 4.5}
      />
    </>
  );
}

function duskRayleigh(sunY: number) {
  if (sunY < 40) return 0.8;
  if (sunY < 100) return 1.4;
  return 2.1;
}

export default DayNightCycle;
