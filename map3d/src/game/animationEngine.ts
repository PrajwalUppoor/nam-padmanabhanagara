import * as THREE from "three";

/**
 * GTA Padmanabhanagar Character & NPC Animation Engine
 *
 * Implements a natural locomotion state machine and kinematic solver:
 * - Natural pelvis double-bounce per stride cycle (vertical dip and rise)
 * - Lateral hip sway shifting weight onto the planted leg
 * - Forward body lean proportional to walk/sprint velocity
 * - Counter-rotating torso twist against pelvis for natural posture
 * - Leg kinematics with swing-phase knee clearance and stance extension
 * - Arm swings in natural opposition to legs with sprint elbow tuck
 * - Idle natural breathing & relaxed limb sway
 * - Dynamic punch, jump, land squash, and cultural NPC gestures (laugh, talk, pray)
 */

export type LocomotionMode =
  | "idle"
  | "walk"
  | "sprint"
  | "jump"
  | "fall"
  | "land"
  | "punch"
  | "laugh"
  | "talk"
  | "pray"
  | "wait"
  | "stretch"
  | "vendor"
  | "eat"
  | "drink";

export interface LocomotionState {
  phase: number;
  speed: number;
  isGrounded: boolean;
  isSprinting: boolean;
  mode: LocomotionMode;
  turnRate: number;
  punchTimer: number;
  jumpStretch: number;
  landSquash: number;
  time: number;
}

export interface LimbPose {
  pitch: number;
  yaw: number;
  roll: number;
}

export interface LocomotionPose {
  rootY: number;
  hips: {
    y: number;
    sway: number;
    tilt: number;
    leanPitch: number;
    leanRoll: number;
  };
  torso: {
    pitch: number;
    yaw: number;
    roll: number;
    breathY: number;
  };
  head: {
    pitch: number;
    yaw: number;
    roll: number;
  };
  leftLeg: {
    hipPitch: number;
    hipRoll: number;
    kneePitch: number;
    anklePitch: number;
  };
  rightLeg: {
    hipPitch: number;
    hipRoll: number;
    kneePitch: number;
    anklePitch: number;
  };
  leftArm: {
    shoulderPitch: number;
    shoulderRoll: number;
    shoulderYaw: number;
    elbowPitch: number;
  };
  rightArm: {
    shoulderPitch: number;
    shoulderRoll: number;
    shoulderYaw: number;
    elbowPitch: number;
  };
}

export function createLocomotionState(): LocomotionState {
  return {
    phase: 0,
    speed: 0,
    isGrounded: true,
    isSprinting: false,
    mode: "idle",
    turnRate: 0,
    punchTimer: 0,
    jumpStretch: 1,
    landSquash: 0,
    time: 0,
  };
}

/**
 * Advance locomotion state and calculate full skeletal pose angles and offsets.
 */
export function evaluateLocomotion(state: LocomotionState, dt: number): LocomotionPose {
  state.time += dt;

  // Stride frequency scales with velocity
  const speed = Math.max(0, state.speed);
  const isMoving = speed > 0.1 && state.isGrounded;
  const isSprinting = state.isSprinting && isMoving;

  if (isMoving) {
    const strideFreq = isSprinting ? 11.5 : (6.5 + speed * 0.8);
    state.phase = (state.phase + dt * strideFreq) % (Math.PI * 2);
  } else {
    // Smoothly settle phase to neutral when stopping
    state.phase = (state.phase * Math.max(0, 1 - dt * 6)) % (Math.PI * 2);
  }

  const p = state.phase;
  const t = state.time;
  const speedFactor = Math.min(1.4, speed / (isSprinting ? 6.5 : 3.2));

  // Initialize pose
  const pose: LocomotionPose = {
    rootY: 0,
    hips: { y: 0, sway: 0, tilt: 0, leanPitch: 0, leanRoll: 0 },
    torso: { pitch: 0, yaw: 0, roll: 0, breathY: 0 },
    head: { pitch: 0, yaw: 0, roll: 0 },
    leftLeg: { hipPitch: 0, hipRoll: 0.05, kneePitch: 0, anklePitch: 0 },
    rightLeg: { hipPitch: 0, hipRoll: -0.05, kneePitch: 0, anklePitch: 0 },
    leftArm: { shoulderPitch: 0, shoulderRoll: 0.12, shoulderYaw: 0, elbowPitch: 0.1 },
    rightArm: { shoulderPitch: 0, shoulderRoll: -0.12, shoulderYaw: 0, elbowPitch: 0.1 },
  };

  // 1. Idle Breathing and Subtle Shifting
  if (!isMoving && state.isGrounded) {
    const breath = Math.sin(t * 1.8);
    pose.torso.breathY = breath * 0.012;
    pose.torso.pitch = breath * 0.015;
    pose.hips.y = breath * 0.005;
    pose.head.pitch = -breath * 0.01;
    pose.leftArm.shoulderPitch = Math.sin(t * 1.2) * 0.03;
    pose.rightArm.shoulderPitch = Math.sin(t * 1.2 + 0.4) * 0.03;
    pose.leftArm.shoulderRoll = 0.14 + Math.sin(t * 1.5) * 0.015;
    pose.rightArm.shoulderRoll = -0.14 - Math.sin(t * 1.5) * 0.015;
  }

  // 2. Locomotion Kinematics (Walk / Sprint)
  if (isMoving) {
    // Pelvis double-bounce (2 dips per stride cycle)
    const bounceAmp = isSprinting ? 0.055 : 0.035;
    pose.hips.y = -Math.abs(Math.sin(p)) * bounceAmp * speedFactor;

    // Lateral hip sway (shifts weight onto supporting leg)
    const swayAmp = isSprinting ? 0.04 : 0.025;
    pose.hips.sway = Math.sin(p) * swayAmp * speedFactor;
    pose.hips.tilt = Math.cos(p) * (isSprinting ? 0.06 : 0.035) * speedFactor;

    // Body forward lean & banking roll into turns
    const forwardLean = (isSprinting ? 0.22 : 0.09) * Math.min(1.2, speedFactor);
    pose.hips.leanPitch = forwardLean;
    pose.hips.leanRoll = THREE.MathUtils.clamp(-state.turnRate * 0.15, -0.2, 0.2);

    // Torso counter-twist keeps shoulders looking forward while pelvis rotates
    const twistAmp = isSprinting ? 0.18 : 0.1;
    pose.torso.yaw = -Math.sin(p) * twistAmp * speedFactor;
    pose.torso.pitch = -forwardLean * 0.35; // Slight arch so chest stays proud
    pose.head.pitch = -forwardLean * 0.65; // Head stays level with horizon

    // Leg swings (Left and Right 180 degrees out of phase)
    const strideAmp = (isSprinting ? 0.95 : 0.62) * speedFactor;
    const leftSwing = Math.sin(p);
    const rightSwing = Math.sin(p + Math.PI);

    pose.leftLeg.hipPitch = leftSwing * strideAmp;
    pose.rightLeg.hipPitch = rightSwing * strideAmp;

    // Knee flexion: knee bends during recovery (swing forward) to clear foot off ground
    // Bend only when swinging forward (negative hip pitch)
    const leftKneeBend = Math.max(0, -leftSwing) * (isSprinting ? 1.3 : 0.78) * speedFactor;
    const rightKneeBend = Math.max(0, -rightSwing) * (isSprinting ? 1.3 : 0.78) * speedFactor;
    pose.leftLeg.kneePitch = leftKneeBend;
    pose.rightLeg.kneePitch = rightKneeBend;

    // Ankle flexion: toe-off to heel strike
    pose.leftLeg.anklePitch = Math.sin(p + 0.3) * 0.25 * speedFactor;
    pose.rightLeg.anklePitch = Math.sin(p + Math.PI + 0.3) * 0.25 * speedFactor;

    // Arms swing in opposition to legs (Right arm with Left leg, Left arm with Right leg)
    const armAmp = (isSprinting ? 1.15 : 0.65) * speedFactor;
    pose.leftArm.shoulderPitch = rightSwing * armAmp;
    pose.rightArm.shoulderPitch = leftSwing * armAmp;

    // Elbows flex on forward swing (especially pronounced in GTA running)
    const baseElbow = isSprinting ? 0.9 : 0.2;
    pose.leftArm.elbowPitch = baseElbow + Math.max(0, rightSwing) * (isSprinting ? 0.6 : 0.35);
    pose.rightArm.elbowPitch = baseElbow + Math.max(0, leftSwing) * (isSprinting ? 0.6 : 0.35);

    // Arm outward flare to clear hips
    pose.leftArm.shoulderRoll = 0.16 + (isSprinting ? 0.12 : 0.04);
    pose.rightArm.shoulderRoll = -0.16 - (isSprinting ? 0.12 : 0.04);
  }

  // 3. Jump, In-Air Tuck, and Land Compression
  if (!state.isGrounded) {
    // Legs tuck up slightly while airborne
    pose.leftLeg.hipPitch = 0.3;
    pose.leftLeg.kneePitch = 0.55;
    pose.rightLeg.hipPitch = -0.15;
    pose.rightLeg.kneePitch = 0.4;
    // Arms spread out for balance
    pose.leftArm.shoulderRoll = 0.55;
    pose.rightArm.shoulderRoll = -0.55;
    pose.leftArm.shoulderPitch = -0.25;
    pose.rightArm.shoulderPitch = -0.25;
    pose.hips.y = 0.05 * state.jumpStretch;
  } else if (state.landSquash > 0.01) {
    // Impact compression on landing
    const sq = state.landSquash;
    pose.hips.y = -sq * 0.35;
    pose.leftLeg.kneePitch = sq * 0.9;
    pose.rightLeg.kneePitch = sq * 0.9;
    pose.torso.pitch = sq * 0.3;
  }

  // 4. Punch & Combat Gestures
  if (state.punchTimer > 0) {
    const pt = 1 - state.punchTimer; // 0 -> 1
    // Punch strike curve: fast windup, snap forward, return
    const strike = Math.sin(pt * Math.PI);
    pose.rightArm.shoulderPitch = -1.5 * strike;
    pose.rightArm.elbowPitch = 0.15 + (1 - strike) * 0.8;
    pose.rightArm.shoulderYaw = strike * 0.4;
    pose.torso.yaw += strike * 0.45;
    pose.leftArm.shoulderPitch = -0.6; // Guarding face with left
    pose.leftArm.elbowPitch = 1.4;
    pose.leftArm.shoulderRoll = 0.3;
  }

  // 5. Cultural NPC Activity Gestures
  switch (state.mode) {
    case "laugh":
      // Laughing club: rhythmic clapping/chest bounce + arms raised
      pose.hips.y = Math.abs(Math.sin(t * 6)) * 0.08;
      pose.torso.pitch = -0.1 + Math.sin(t * 6) * 0.08;
      pose.leftArm.shoulderPitch = -1.2 + Math.sin(t * 5) * 0.2;
      pose.rightArm.shoulderPitch = -1.2 + Math.cos(t * 5) * 0.2;
      pose.leftArm.shoulderRoll = 0.5;
      pose.rightArm.shoulderRoll = -0.5;
      pose.head.pitch = -0.25 + Math.sin(t * 6) * 0.1;
      break;

    case "talk":
      // Expressive hand gesturing
      pose.rightArm.shoulderPitch = -0.5 + Math.sin(t * 3.5) * 0.35;
      pose.rightArm.elbowPitch = 0.8 + Math.cos(t * 3.5) * 0.3;
      pose.leftArm.shoulderPitch = -0.25;
      pose.torso.yaw += Math.sin(t * 1.5) * 0.06;
      pose.head.yaw = Math.sin(t * 1.2) * 0.1;
      break;

    case "pray":
      // Anjali mudra / Namaste: hands together near chest
      pose.leftArm.shoulderPitch = -1.1;
      pose.rightArm.shoulderPitch = -1.1;
      pose.leftArm.shoulderRoll = 0.25;
      pose.rightArm.shoulderRoll = -0.25;
      pose.leftArm.elbowPitch = 1.35;
      pose.rightArm.elbowPitch = 1.35;
      pose.head.pitch = 0.22;
      break;

    case "vendor":
      // Hand extending/serving customers
      pose.rightArm.shoulderPitch = -0.85 + Math.sin(t * 2.5) * 0.2;
      pose.rightArm.elbowPitch = 0.6;
      pose.leftArm.shoulderPitch = 0.2;
      break;

    case "eat":
    case "drink":
      // Bringing snack or chai cup to mouth
      pose.rightArm.shoulderPitch = -1.45;
      pose.rightArm.elbowPitch = 1.5;
      pose.rightArm.shoulderRoll = -0.15;
      pose.head.pitch = -0.1 + Math.sin(t * 2) * 0.04;
      break;
  }

  return pose;
}
