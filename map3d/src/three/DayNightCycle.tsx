import React, { useRef, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { moodAt, sunAt } from "@/we4/mood";
import { useVisualQualityStore } from "@/three/VisualQuality";
import SkyDome from "@/we4/SkyDome";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { useAdminStore } from "@/state/adminStore";

const SHADOW_M = 48, SHADOW_PX = 2048, UP = new THREE.Vector3(0, 1, 0);
const sunDir = new THREE.Vector3(), side = new THREE.Vector3(), over = new THREE.Vector3(), look = new THREE.Vector3(), focus = new THREE.Vector3();
let gameHour=16.4;
export function getGameHour(){return gameHour;}
let wanted:number|null=null;
/** Jump to a time of day, for example dawn when the blossom season is chosen. */
export function setGameHour(hour:number){wanted=hour;}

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
  const clockRef = useRef(16.4), shadowHour = useRef(-1), frame = useRef(0), shadows = useVisualQualityStore((s) => s.shadows);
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

  useEffect(() => {
    switch (timeOfDay) {
      case "morning":
        clockRef.current = 7.2;
        break;
      case "noon":
        clockRef.current = 12;
        break;
      case "afternoon":
        clockRef.current = 16.4;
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
    if (wanted !== null) { clockRef.current = wanted; wanted = null; shadowHour.current = -1; }
    clockRef.current = (clockRef.current + delta * (dayNightSpeed ?? 1) * 0.0083) % 24;
    const time = clockRef.current;
    gameHour=time;
    const mood = moodAt(time), rgb = (c: THREE.Color, v: number[]) => c.setRGB(v[0], v[1], v[2], THREE.SRGBColorSpace);
    const [sunX, sunY, sunZ] = sunAt(time);
    if (dirLightRef.current) {
      // The shadow area follows the view, moved in whole shadow pixels so edges do not crawl.
      const light = dirLightRef.current, cam = _s.camera;
      if (Math.abs(time - shadowHour.current) > 0.04) { shadowHour.current = time; sunDir.set(sunX, Math.max(sunY, 40), sunZ).normalize(); side.crossVectors(sunDir, UP).normalize(); over.crossVectors(side, sunDir); }
      cam.getWorldDirection(look); focus.copy(cam.position).addScaledVector(look.setY(0).normalize(), SHADOW_M * 0.55); focus.y = 0;
      const px = (SHADOW_M * 2) / SHADOW_PX, a = focus.dot(side), b = focus.dot(over);
      focus.addScaledVector(side, Math.round(a / px) * px - a).addScaledVector(over, Math.round(b / px) * px - b);
      light.position.copy(focus).addScaledVector(sunDir, 160); light.target.position.copy(focus); light.target.updateMatrixWorld();
      _s.gl.shadowMap.autoUpdate = false; frame.current++; if (frame.current % 2 === 0) _s.gl.shadowMap.needsUpdate = true;
      dirLightRef.current.intensity = mood.sun;
      rgb(dirLightRef.current.color, mood.sunColor);
    }
    if (hemiLightRef.current) {
      hemiLightRef.current.intensity = mood.sky;
      rgb(hemiLightRef.current.color, mood.skyColor);
      rgb(hemiLightRef.current.groundColor, mood.groundColor);
    }
    if (ambRef.current) ambRef.current.intensity = mood.fill + (streetLightsOn && mood.sun < 0.6 ? 0.25 : 0);
    scene.environmentIntensity = mood.reflect;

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

    if (scene.fog instanceof THREE.Fog) rgb(scene.fog.color, mood.haze);
  });

  return (
    <>
      <ambientLight ref={ambRef} intensity={0.45} color="#fff5e6" />
      <directionalLight ref={dirLightRef} castShadow={shadows} intensity={1.1} color="#fff2d6" shadow-mapSize={[SHADOW_PX, SHADOW_PX]} shadow-bias={-0.0004} shadow-normalBias={0.05} shadow-radius={2.2}>
        <orthographicCamera attach="shadow-camera" args={[-SHADOW_M, SHADOW_M, SHADOW_M, -SHADOW_M, 20, 330]} />
      </directionalLight>
      <hemisphereLight ref={hemiLightRef} args={["#87b8d4", "#c4a574", 0.4]} />
      <SkyDome />
    </>
  );
}

export default DayNightCycle;
