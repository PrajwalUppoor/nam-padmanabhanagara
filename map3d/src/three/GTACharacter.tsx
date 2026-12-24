import React, { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { LocomotionPose } from "@/game/animationEngine";

interface GTACharacterProps {
  poseRef?: React.MutableRefObject<LocomotionPose>;
  pose?: LocomotionPose;
  tint?: string;
  skinTone?: string;
  shirtColor?: string;
  pantsColor?: string;
  shoeColor?: string;
  castShadow?: boolean;
  useHumanTexture?: boolean;
}

/**
 * Articulated GTA-style humanoid character model with hierarchical skeleton:
 * - Hips / Pelvis with natural sway, tilt, bounce and lean
 * - Torso / Chest with counter-twist and breathing
 * - Head & neck with sunglasses / cap
 * - Dual-jointed arms (shoulder + elbow + fist)
 * - Dual-jointed legs (hip + knee + shoe)
 *
 * Driven by the Animation Engine via 60fps useFrame updates.
 */
export const GTACharacter: React.FC<GTACharacterProps> = ({
  poseRef,
  pose,
  tint = "#38bdf8",
  skinTone = "#d4a373",
  shirtColor,
  pantsColor = "#1e293b",
  shoeColor = "#0f172a",
  castShadow = true,
  useHumanTexture = true,
}) => {
  const hipsRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftUpperArmRef = useRef<THREE.Group>(null);
  const leftForearmRef = useRef<THREE.Group>(null);
  const rightUpperArmRef = useRef<THREE.Group>(null);
  const rightForearmRef = useRef<THREE.Group>(null);
  const leftThighRef = useRef<THREE.Group>(null);
  const leftCalfRef = useRef<THREE.Group>(null);
  const rightThighRef = useRef<THREE.Group>(null);
  const rightCalfRef = useRef<THREE.Group>(null);

  // Load human.glb realistic photorealistic skin and clothes map
  const humanTexture = useTexture("/models/human_skin.png");
  if (humanTexture) {
    humanTexture.wrapS = THREE.RepeatWrapping;
    humanTexture.wrapT = THREE.RepeatWrapping;
    humanTexture.colorSpace = THREE.SRGBColorSpace;
  }

  const shirt = shirtColor || tint;

  useFrame(() => {
    const p = poseRef?.current || pose;
    if (!p) return;

    // Hips / Pelvis
    if (hipsRef.current) {
      hipsRef.current.position.y = 0.95 + p.hips.y;
      hipsRef.current.position.x = p.hips.sway;
      hipsRef.current.rotation.x = p.hips.leanPitch;
      hipsRef.current.rotation.z = p.hips.tilt + p.hips.leanRoll;
    }

    // Torso / Chest
    if (torsoRef.current) {
      torsoRef.current.position.y = 0.32 + p.torso.breathY;
      torsoRef.current.rotation.x = p.torso.pitch;
      torsoRef.current.rotation.y = p.torso.yaw;
      torsoRef.current.rotation.z = p.torso.roll;
    }

    // Head
    if (headRef.current) {
      headRef.current.rotation.x = p.head.pitch;
      headRef.current.rotation.y = p.head.yaw;
      headRef.current.rotation.z = p.head.roll;
    }

    // Left Arm
    if (leftUpperArmRef.current) {
      leftUpperArmRef.current.rotation.x = p.leftArm.shoulderPitch;
      leftUpperArmRef.current.rotation.y = p.leftArm.shoulderYaw;
      leftUpperArmRef.current.rotation.z = p.leftArm.shoulderRoll;
    }
    if (leftForearmRef.current) {
      leftForearmRef.current.rotation.x = -p.leftArm.elbowPitch;
    }

    // Right Arm
    if (rightUpperArmRef.current) {
      rightUpperArmRef.current.rotation.x = p.rightArm.shoulderPitch;
      rightUpperArmRef.current.rotation.y = p.rightArm.shoulderYaw;
      rightUpperArmRef.current.rotation.z = p.rightArm.shoulderRoll;
    }
    if (rightForearmRef.current) {
      rightForearmRef.current.rotation.x = -p.rightArm.elbowPitch;
    }

    // Left Leg
    if (leftThighRef.current) {
      leftThighRef.current.rotation.x = p.leftLeg.hipPitch;
      leftThighRef.current.rotation.z = p.leftLeg.hipRoll;
    }
    if (leftCalfRef.current) {
      leftCalfRef.current.rotation.x = p.leftLeg.kneePitch;
    }

    // Right Leg
    if (rightThighRef.current) {
      rightThighRef.current.rotation.x = p.rightLeg.hipPitch;
      rightThighRef.current.rotation.z = p.rightLeg.hipRoll;
    }
    if (rightCalfRef.current) {
      rightCalfRef.current.rotation.x = p.rightLeg.kneePitch;
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Pelvis / Hips */}
      <group ref={hipsRef} position={[0, 0.95, 0]}>
        {/* Belt & Waist with denim/trouser texture from human.glb */}
        <mesh position={[0, 0, 0]} castShadow={castShadow}>
          <boxGeometry args={[0.34, 0.16, 0.22]} />
          <meshStandardMaterial
            map={useHumanTexture ? humanTexture : undefined}
            color={pantsColor}
            roughness={0.7}
          />
        </mesh>
        <mesh position={[0, 0.05, 0.115]}>
          <boxGeometry args={[0.08, 0.05, 0.02]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.7} roughness={0.3} />
        </mesh>

        {/* Torso / Upper Body */}
        <group ref={torsoRef} position={[0, 0.32, 0]}>
          {/* Main Chest with human.glb shirt/cloth texture */}
          <mesh position={[0, 0, 0]} castShadow={castShadow}>
            <boxGeometry args={[0.38, 0.46, 0.24]} />
            <meshStandardMaterial
              map={useHumanTexture ? humanTexture : undefined}
              color={shirt}
              roughness={0.65}
            />
          </mesh>
          {/* Collar / V-neck */}
          <mesh position={[0, 0.21, 0.11]}>
            <boxGeometry args={[0.16, 0.08, 0.04]} />
            <meshStandardMaterial
              map={useHumanTexture ? humanTexture : undefined}
              color={skinTone}
              roughness={0.6}
            />
          </mesh>

          {/* Head & Neck */}
          <group ref={headRef} position={[0, 0.34, 0]}>
            {/* Neck */}
            <mesh position={[0, -0.06, 0]} castShadow={castShadow}>
              <cylinderGeometry args={[0.07, 0.08, 0.1, 8]} />
              <meshStandardMaterial
                map={useHumanTexture ? humanTexture : undefined}
                color={skinTone}
                roughness={0.6}
              />
            </mesh>
            {/* Head with skin texture from human.glb */}
            <mesh position={[0, 0.1, 0]} castShadow={castShadow}>
              <sphereGeometry args={[0.13, 16, 16]} />
              <meshStandardMaterial
                map={useHumanTexture ? humanTexture : undefined}
                color={skinTone}
                roughness={0.55}
              />
            </mesh>
            {/* Hair / Cap */}
            <mesh position={[0, 0.16, -0.01]} castShadow={castShadow}>
              <sphereGeometry args={[0.132, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
              <meshStandardMaterial color="#1e1b18" roughness={0.9} />
            </mesh>
            {/* Cool Sunglasses (GTA classic) */}
            <mesh position={[0, 0.11, 0.12]}>
              <boxGeometry args={[0.17, 0.04, 0.05]} />
              <meshStandardMaterial color="#09090b" roughness={0.2} metalness={0.8} />
            </mesh>
          </group>

          {/* Left Arm Hierarchy */}
          <group ref={leftUpperArmRef} position={[0.24, 0.16, 0]}>
            {/* Shoulder sleeve with cloth texture */}
            <mesh position={[0, 0, 0]} castShadow={castShadow}>
              <sphereGeometry args={[0.09, 8, 8]} />
              <meshStandardMaterial
                map={useHumanTexture ? humanTexture : undefined}
                color={shirt}
                roughness={0.65}
              />
            </mesh>
            {/* Bicep */}
            <mesh position={[0, -0.14, 0]} castShadow={castShadow}>
              <capsuleGeometry args={[0.06, 0.18, 4, 8]} />
              <meshStandardMaterial
                map={useHumanTexture ? humanTexture : undefined}
                color={skinTone}
                roughness={0.6}
              />
            </mesh>
            {/* Forearm & Hand */}
            <group ref={leftForearmRef} position={[0, -0.26, 0]}>
              <mesh position={[0, -0.12, 0]} castShadow={castShadow}>
                <capsuleGeometry args={[0.05, 0.16, 4, 8]} />
                <meshStandardMaterial
                  map={useHumanTexture ? humanTexture : undefined}
                  color={skinTone}
                  roughness={0.6}
                />
              </mesh>
              {/* Fist */}
              <mesh position={[0, -0.22, 0]} castShadow={castShadow}>
                <boxGeometry args={[0.065, 0.08, 0.065]} />
                <meshStandardMaterial
                  map={useHumanTexture ? humanTexture : undefined}
                  color={skinTone}
                  roughness={0.6}
                />
              </mesh>
            </group>
          </group>

          {/* Right Arm Hierarchy */}
          <group ref={rightUpperArmRef} position={[-0.24, 0.16, 0]}>
            {/* Shoulder sleeve with cloth texture */}
            <mesh position={[0, 0, 0]} castShadow={castShadow}>
              <sphereGeometry args={[0.09, 8, 8]} />
              <meshStandardMaterial
                map={useHumanTexture ? humanTexture : undefined}
                color={shirt}
                roughness={0.65}
              />
            </mesh>
            {/* Bicep */}
            <mesh position={[0, -0.14, 0]} castShadow={castShadow}>
              <capsuleGeometry args={[0.06, 0.18, 4, 8]} />
              <meshStandardMaterial
                map={useHumanTexture ? humanTexture : undefined}
                color={skinTone}
                roughness={0.6}
              />
            </mesh>
            {/* Forearm & Hand */}
            <group ref={rightForearmRef} position={[0, -0.26, 0]}>
              <mesh position={[0, -0.12, 0]} castShadow={castShadow}>
                <capsuleGeometry args={[0.05, 0.16, 4, 8]} />
                <meshStandardMaterial
                  map={useHumanTexture ? humanTexture : undefined}
                  color={skinTone}
                  roughness={0.6}
                />
              </mesh>
              {/* Fist */}
              <mesh position={[0, -0.22, 0]} castShadow={castShadow}>
                <boxGeometry args={[0.065, 0.08, 0.065]} />
                <meshStandardMaterial
                  map={useHumanTexture ? humanTexture : undefined}
                  color={skinTone}
                  roughness={0.6}
                />
              </mesh>
            </group>
          </group>
        </group>

        {/* Left Leg Hierarchy */}
        <group ref={leftThighRef} position={[0.11, -0.06, 0]}>
          <mesh position={[0, -0.2, 0]} castShadow={castShadow}>
            <capsuleGeometry args={[0.075, 0.28, 4, 8]} />
            <meshStandardMaterial
              map={useHumanTexture ? humanTexture : undefined}
              color={pantsColor}
              roughness={0.75}
            />
          </mesh>
          {/* Lower Leg / Calf */}
          <group ref={leftCalfRef} position={[0, -0.38, 0]}>
            <mesh position={[0, -0.2, 0]} castShadow={castShadow}>
              <capsuleGeometry args={[0.065, 0.28, 4, 8]} />
              <meshStandardMaterial
                map={useHumanTexture ? humanTexture : undefined}
                color={pantsColor}
                roughness={0.75}
              />
            </mesh>
            {/* Shoe / Sneaker with texture */}
            <mesh position={[0, -0.38, 0.05]} castShadow={castShadow}>
              <boxGeometry args={[0.11, 0.08, 0.24]} />
              <meshStandardMaterial
                map={useHumanTexture ? humanTexture : undefined}
                color={shoeColor}
                roughness={0.7}
              />
            </mesh>
          </group>
        </group>

        {/* Right Leg Hierarchy */}
        <group ref={rightThighRef} position={[-0.11, -0.06, 0]}>
          <mesh position={[0, -0.2, 0]} castShadow={castShadow}>
            <capsuleGeometry args={[0.075, 0.28, 4, 8]} />
            <meshStandardMaterial
              map={useHumanTexture ? humanTexture : undefined}
              color={pantsColor}
              roughness={0.75}
            />
          </mesh>
          {/* Lower Leg / Calf */}
          <group ref={rightCalfRef} position={[0, -0.38, 0]}>
            <mesh position={[0, -0.2, 0]} castShadow={castShadow}>
              <capsuleGeometry args={[0.065, 0.28, 4, 8]} />
              <meshStandardMaterial
                map={useHumanTexture ? humanTexture : undefined}
                color={pantsColor}
                roughness={0.75}
              />
            </mesh>
            {/* Shoe / Sneaker with texture */}
            <mesh position={[0, -0.38, 0.05]} castShadow={castShadow}>
              <boxGeometry args={[0.11, 0.08, 0.24]} />
              <meshStandardMaterial
                map={useHumanTexture ? humanTexture : undefined}
                color={shoeColor}
                roughness={0.7}
              />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
};
