import * as THREE from "three";
import { gait, strideFor } from "../we4/gait.ts";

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
  | "drink"
  | "film"
  | "push"
  | "carry"
  | "shove"
  | "sorry"
  | "sit"
  | "dandiya";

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
  /** Blend weights kept between frames so moves flow into each other. */
  moving?: number; air?: number; act?: number; lastAct?: LocomotionMode; leftHand?: boolean; pace?: number;
  /** Where the music is, in beats, for dancing. */
  beat?: number;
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

  const speed = Math.max(0, state.speed), t = state.time;
  if (speed > 0.15) state.pace = speed;
  const pace = state.pace ?? 1.2, ease = (from: number, to: number, rate: number) => THREE.MathUtils.damp(from, to, rate, dt);
  state.moving = ease(state.moving ?? 0, state.isGrounded ? THREE.MathUtils.smoothstep(speed, 0.05, 0.9) : 0, 16);
  state.air = ease(state.air ?? 0, state.isGrounded ? 0 : 1, state.isGrounded ? 16 : 11);
  // The cycle advances by distance covered, never by the clock, so feet keep to the ground.
  if (state.isGrounded) state.phase = (state.phase + (dt * speed * Math.PI * 2) / strideFor(pace)) % (Math.PI * 2);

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
  {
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

  // 2. Walk, jog and run
  if (state.moving > 0.001) {
    const g = gait(pace, state.phase / (Math.PI * 2)), k = state.moving, mix = (o: any, key: string, v: number) => { o[key] += (v - o[key]) * k; };
    mix(pose.hips, "y", g.drop); mix(pose.hips, "sway", Math.sin(state.phase) * 0.018); pose.hips.leanRoll = THREE.MathUtils.clamp(-state.turnRate * 0.03, -0.16, 0.16) * k;
    mix(pose.torso, "pitch", g.lean); mix(pose.torso, "yaw", g.swing * g.twist); mix(pose.torso, "roll", pose.hips.leanRoll); mix(pose.head, "pitch", -g.lean * 0.7); mix(pose.head, "yaw", -g.swing * g.twist * 0.8);
    mix(pose.leftLeg, "hipPitch", g.left.hip); mix(pose.leftLeg, "kneePitch", g.left.knee); mix(pose.rightLeg, "hipPitch", g.right.hip); mix(pose.rightLeg, "kneePitch", g.right.knee); mix(pose.leftLeg, "anklePitch", g.left.ankle); mix(pose.rightLeg, "anklePitch", g.right.ankle);
    // Each arm goes with the opposite leg; the elbow closes as the hand comes up.
    mix(pose.leftArm, "shoulderPitch", g.swing * g.arm + g.arm * 0.12); mix(pose.rightArm, "shoulderPitch", -g.swing * g.arm + g.arm * 0.12);
    mix(pose.leftArm, "elbowPitch", g.elbow - g.swing * g.arm * 0.35); mix(pose.rightArm, "elbowPitch", g.elbow + g.swing * g.arm * 0.35);
  }

  // 3. Jump, fall and landing
  if (state.air > 0.001) {
    const k = state.air, to = (o: any, v: Record<string, number>) => { for (const key in v) o[key] += (v[key] - o[key]) * k; };
    to(pose.leftLeg, { hipPitch: -0.75, kneePitch: 1.15, anklePitch: 0.35 }); to(pose.rightLeg, { hipPitch: 0.12, kneePitch: 0.6, anklePitch: 0.5 });
    to(pose.leftArm, { shoulderPitch: -0.7, shoulderRoll: 0.5, elbowPitch: 0.7 }); to(pose.rightArm, { shoulderPitch: 0.35, shoulderRoll: -0.5, elbowPitch: 0.7 }); to(pose.torso, { pitch: 0.14 });
  }
  if (state.landSquash > 0.01) {
    // Knees fold just enough to keep the feet down while the hips drop.
    const drop = Math.min(0.3, state.landSquash), fold = Math.acos(1 - drop / 0.81);
    pose.hips.y -= drop; for (const leg of [pose.leftLeg, pose.rightLeg]) { leg.hipPitch -= fold; leg.kneePitch += fold * 2; leg.anklePitch -= fold; } pose.torso.pitch += drop * 1.2;
  }

  // 4. Punch & Combat Gestures
  if (state.punchTimer > 0) {
    const pt = 1 - state.punchTimer, guard = Math.sin(Math.min(1, pt * 1.02) * Math.PI) ** 0.45;
    // Short wind-up, a snap at 40%, then back to guard. Hands take turns.
    const strike = THREE.MathUtils.smoothstep(pt, 0.18, 0.4) * (1 - THREE.MathUtils.smoothstep(pt, 0.5, 0.95)), side = state.leftHand ? -1 : 1;
    const hit = state.leftHand ? pose.leftArm : pose.rightArm, cover = state.leftHand ? pose.rightArm : pose.leftArm;
    const to = (o: any, v: Record<string, number>, k: number) => { for (const key in v) o[key] += (v[key] - o[key]) * k; };
    to(hit, { shoulderPitch: -0.55 - strike, shoulderRoll: -side * 0.1, elbowPitch: 1.9 - strike * 1.75 }, guard); to(cover, { shoulderPitch: -0.75, shoulderRoll: side * 0.2, elbowPitch: 1.95 }, guard);
    pose.torso.yaw += side * (strike * 0.5 - (1 - strike) * 0.15) * guard; pose.head.yaw -= side * strike * 0.4 * guard; pose.torso.pitch += 0.1 * guard;
  }

  // 5. Cultural NPC Activity Gestures
  switch (state.mode) {
    case "laugh":
      // Laughing club: rhythmic clapping/chest bounce + arms raised
      pose.hips.y = Math.abs(Math.sin(t * 6)) * 0.03;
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
      // Namaste: palms together in front of the chest
      pose.leftArm.shoulderPitch = pose.rightArm.shoulderPitch = -0.3;
      pose.leftArm.elbowPitch = pose.rightArm.elbowPitch = 1.85;
      pose.leftArm.shoulderYaw = 0.3; pose.rightArm.shoulderYaw = -0.3;
      pose.head.pitch = 0.22;
      break;

    case "vendor":
      // Hand extending/serving customers
      pose.rightArm.shoulderPitch = -0.85 + Math.sin(t * 2.5) * 0.2;
      pose.rightArm.elbowPitch = 0.6;
      pose.leftArm.shoulderPitch = 0.2;
      break;

    case "film":
      // Phone held up in both hands, swaying to keep everyone in the frame.
      Object.assign(pose.rightArm, { shoulderPitch: -1.25 + Math.sin(t * 0.9) * 0.03, shoulderRoll: 0.12, elbowPitch: 0.75 }); Object.assign(pose.leftArm, { shoulderPitch: -1.2, shoulderRoll: -0.2, elbowPitch: 0.85 });
      pose.torso.yaw += Math.sin(t * 0.6) * 0.1; pose.head.pitch = 0.05; break;
    case "push":
      for (const [arm, k] of [[pose.leftArm, 1], [pose.rightArm, -1]] as const) Object.assign(arm, { shoulderPitch: -0.62, shoulderRoll: 0.06 * k, elbowPitch: 0.55 });
      pose.torso.pitch += 0.12; pose.head.pitch -= 0.08; break;
    case "carry":
      for (const [arm, k] of [[pose.leftArm, 1], [pose.rightArm, -1]] as const) Object.assign(arm, { shoulderPitch: -0.45, shoulderRoll: -0.12 * k, elbowPitch: 1.15 });
      pose.torso.pitch -= 0.06; break;
    case "shove": {
      // Pointing, chest out, with a sudden push now and then.
      const push = Math.max(0, Math.sin(t * 1.7)) ** 6;
      Object.assign(pose.rightArm, { shoulderPitch: -0.9 - push * 0.5 + Math.sin(t * 7) * 0.12, elbowPitch: 0.9 - push * 0.75 }); Object.assign(pose.leftArm, { shoulderPitch: -0.35 - push, elbowPitch: 0.9 - push * 0.7, shoulderRoll: 0.3 });
      pose.torso.pitch += 0.08 + push * 0.18; pose.leftLeg.hipPitch -= 0.22; pose.leftLeg.kneePitch += 0.22; pose.rightLeg.hipPitch += 0.2; pose.head.yaw = Math.sin(t * 2.3) * 0.12; break;
    }
    case "dandiya": {
      // Four counts: strike high, open wide with a dip, strike low, open and turn. Feet change on every beat.
      const b = state.beat ?? t * 2, near = Math.pow(0.5 + 0.5 * Math.cos(b * Math.PI), 2.2), high = 0.5 + 0.5 * Math.cos((b * Math.PI) / 2), step = Math.sin(b * Math.PI), lift = Math.max(0, step), lift2 = Math.max(0, -step);
      for (const [arm, k] of [[pose.leftArm, 1], [pose.rightArm, -1]] as const) Object.assign(arm, { shoulderPitch: -0.75 - high * 0.95 - near * 0.15, shoulderRoll: k * (0.58 - near * 0.85), shoulderYaw: k * near * 0.25, elbowPitch: 0.55 + near * 0.75 });
      pose.hips.y = -0.05 + 0.055 * Math.abs(Math.cos(b * Math.PI)); pose.hips.sway = Math.sin((b * Math.PI) / 2) * 0.05; pose.torso.yaw = Math.sin((b * Math.PI) / 2) * 0.38; pose.torso.roll = Math.sin((b * Math.PI) / 2) * 0.1; pose.torso.pitch = 0.05 + (1 - high) * 0.16; pose.head.yaw = -Math.sin((b * Math.PI) / 2) * 0.3; pose.head.pitch = -0.06;
      Object.assign(pose.leftLeg, { hipPitch: -0.22 - lift * 0.55, kneePitch: 0.42 + lift * 0.85, anklePitch: -0.2 - lift * 0.2 }); Object.assign(pose.rightLeg, { hipPitch: -0.22 - lift2 * 0.55, kneePitch: 0.42 + lift2 * 0.85, anklePitch: -0.2 - lift2 * 0.2 }); break;
    }
    case "sit":
      // On a bench: thighs level, feet down, hands resting on the knees, looking about a little.
      for (const [leg, k] of [[pose.leftLeg, 1], [pose.rightLeg, -1]] as const) Object.assign(leg, { hipPitch: -1.5, kneePitch: 1.46 + k * 0.05, anklePitch: 0.04, hipRoll: 0.1 * k });
      for (const [arm, k] of [[pose.leftArm, 1], [pose.rightArm, -1]] as const) Object.assign(arm, { shoulderPitch: -0.62, shoulderRoll: 0.1 * k, elbowPitch: 0.62 });
      pose.hips.y = -0.44; pose.torso.pitch = 0.04 + Math.sin(t * 1.5) * 0.01; pose.head.yaw = Math.sin(t * 0.35) * 0.16; pose.head.pitch = -0.04; break;
    case "sorry":
      pose.head.pitch = 0.4; pose.torso.pitch += 0.12; break;

    case "eat":
    case "drink":
      // Bringing snack or chai cup to mouth
      { const sip = Math.max(0, Math.min(1, Math.sin(t * 0.9) * 2.2)); // down to the chest, then up to the mouth
      pose.rightArm.shoulderPitch = -0.35 - sip * 0.3; pose.rightArm.elbowPitch = 1.6 + sip * 0.45; pose.rightArm.shoulderYaw = -0.25 - sip * 0.2;
      pose.head.pitch = 0.05 - sip * 0.12; }
      break;
  }

  return pose;
}
