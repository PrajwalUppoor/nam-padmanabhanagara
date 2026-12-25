import { useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { createLocomotionState, evaluateLocomotion, type LocomotionMode } from "@/game/animationEngine";
import { TexturedHuman } from "@/three/TexturedHuman";
import { clothFor, dyeFor, type Robe } from "./clothes";

export type Looks = { shirt: string; pants: string; border?: string; woman?: boolean; child?: boolean; clean?: boolean; robe?: Robe; height: number };
export type Doing = { x: number; y: number; z: number; yaw: number; speed: number; mode: LocomotionMode };

/** An ordinary person of the neighbourhood: the same body and movement as the hero, dressed their own way. */
export function Citizen({ looks, now, reach = 90, children }: { looks: Looks; now: () => Doing; reach?: number; children?: ReactNode }) {
  const g = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null), skirt = useRef<THREE.Mesh>(null), state = useRef(createLocomotionState()), pose = useRef(evaluateLocomotion(state.current, 0));
  const cloth = looks.robe ? clothFor(looks.robe) : null, outfit = useMemo(() => ({ shirt: looks.shirt, pants: looks.pants }), [looks.shirt, looks.pants]), long = looks.robe === "saree" || looks.robe === "dhoti";
  useFrame(({ camera }, dt) => {
    const o = g.current; if (!o) return; const d = now(); o.position.set(d.x, d.y, d.z); o.rotation.y = d.yaw; o.visible = camera.position.distanceTo(o.position) < reach; if (!o.visible) return;
    const s = state.current; s.speed = d.speed; s.isSprinting = d.speed > 3.4; s.mode = d.mode === "walk" ? "idle" : d.mode; let p = evaluateLocomotion(s, Math.min(dt, 0.05));
    // Long cloth means short steps.
    if (long) p = { ...p, leftLeg: { ...p.leftLeg, hipPitch: p.leftLeg.hipPitch * 0.55, kneePitch: p.leftLeg.kneePitch * 0.5 }, rightLeg: { ...p.rightLeg, hipPitch: p.rightLeg.hipPitch * 0.55, kneePitch: p.rightLeg.kneePitch * 0.5 } };
    pose.current = p;
    if (skirt.current) { const step = Math.max(Math.abs(p.leftLeg.hipPitch), Math.abs(p.rightLeg.hipPitch)); skirt.current.position.y = p.hips.y; skirt.current.scale.set(1, 1, 1 + step * (long ? 1.1 : 0.3)); skirt.current.rotation.z = p.torso.roll * 0.3; }
    if (body.current) { body.current.position.y = p.hips.y; body.current.rotation.set(p.torso.pitch, p.torso.yaw, p.torso.roll); }
  });
  return <group ref={g}>
    <TexturedHuman height={looks.height} poseRef={pose} outfit={outfit} ground={0} woman={looks.woman} child={looks.child} clean={looks.clean} under={long ? 0.2 : looks.robe ? 0.56 : undefined} />
    {cloth && <group scale={looks.height / 1.7}>
      <mesh ref={skirt} geometry={cloth.skirt} material={dyeFor(looks.robe === "kurta" ? looks.shirt : looks.pants)} castShadow receiveShadow>{cloth.edge && <mesh geometry={cloth.edge} scale={[1.012, 1, 1.012]} material={dyeFor(looks.border ?? "#d9a21b", true)} />}</mesh>
      {cloth.top && <group ref={body}><mesh geometry={cloth.top} material={dyeFor(looks.pants)} castShadow /></group>}
    </group>}
    {children}
  </group>;
}
