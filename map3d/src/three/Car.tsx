import React, { useRef, useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";

import { RigidBody, CapsuleCollider, CuboidCollider, RapierRigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { useSettingsStore } from "@/state/settingsStore";
import { useCarStore } from "@/state/carStore";
import { useMissionStore } from "@/state/missionStore";
import { useAdminStore } from "@/state/adminStore";
import { getFrameInput } from "@/game/input";
import { VEHICLE_SPECS, GROUND_Y } from "@/game/vehicles";
import { projectRoadside } from "@/game/modelFit";
import { GEO_SCALE, REF_LAT, REF_LNG, project, unproject, haversineMeters } from "@/game/geo";
import { getCharacterPerks } from "@/game/characters";
import { kitRoomAt, kitWalls } from "@/we4/city";
import { queryObstacles } from "@/game/obstacleRegistry";
import {
  buildBuildingHash,
  queryBuildingBoxes,
  separateCircleFromAabb,
  separateCircles,
} from "@/game/buildingCollision";
import { useFestival } from "@/we4/festival";
import { beatNow } from "@/we4/dandiya";
import { floorAt, heroLift, holdOnDeck } from "@/we4/flyover";
import { closeUp, heroBusy, heroPath, skyward, throwing } from "@/we4/doings";
import { WALK } from "@/we4/gait";
import { TexturedHuman, CITIZEN_MODELS } from "./TexturedHuman";
import { createLocomotionState, evaluateLocomotion, LocomotionPose } from "@/game/animationEngine";

const scale = GEO_SCALE;
const refLat = REF_LAT;
const refLng = REF_LNG;

const SPAWN_POS = projectRoadside(12.92148, 77.56005, Math.PI * 0.5, 5.6, scale, refLat, refLng);
const SPAWN_X = SPAWN_POS.x;
const SPAWN_Z = SPAWN_POS.z;
/** Where the body is made. It must never change: the physics engine would move the player back here. */
const START: [number, number, number] = [SPAWN_X, GROUND_Y + 1, SPAWN_Z];
const SPAWN_YAW = Math.PI * 0.5;
const JUMP_VEL = 7.5;
const LAND_DAMAGE_VY = -14;

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _camOffset = new THREE.Vector3();
const _desiredCam = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();

const VEHICLE_HALF: Record<string, [number, number, number]> = {
  auto: [0.7, 0.75, 1.3],
  wagonr: [0.8, 0.75, 1.85],
  creta: [0.9, 0.8, 2.15],
  alto: [0.75, 0.7, 1.75],
  maruti800: [0.7, 0.7, 1.65],
  tiago: [0.8, 0.75, 1.9],
  tatapunch: [0.85, 0.8, 1.9],
  default: [0.85, 0.8, 2.0],
};

const Car = React.forwardRef<THREE.Group, { buildings?: any[]; vegetation?: any[] }>(
  ({ buildings = [], vegetation = [] }, ref) => {
    const gaze = useRef(0);
    const dancing = useFestival((f) => f.dancing);
    const bodyRef = useRef<RapierRigidBody>(null);
    const trackerRef = useRef<THREE.Group>(null);
    const visualRef = useRef<THREE.Group>(null);
    const { camera } = useThree();
    React.useImperativeHandle(ref, () => trackerRef.current as THREE.Group);

    const health = useCarStore((s) => s.health);
    const setHealth = useCarStore((s) => s.setHealth);
    const wantedStars = useCarStore((s) => s.wantedStars);
    const setWantedStars = useCarStore((s) => s.setWantedStars);
    const cash = useCarStore((s) => s.cash);
    const setCash = useCarStore((s) => s.setCash);
    const setPlayerCoords = useCarStore((s) => s.setPlayerCoords);
    const isInVehicle = useCarStore((s) => s.isInVehicle);
    const vehicleType = useCarStore((s) => s.vehicleType);
    const setVehicleSpeed = useCarStore((s) => s.setVehicleSpeed);
    const setPointerLocked = useCarStore((s) => s.setPointerLocked);
    const setCameraDistance = useCarStore((s) => s.setCameraDistance);
    const selectedCharacter = useCarStore((s) => s.selectedCharacter);
    const characterId = useCarStore((s) => s.characterId);
    const perks = useMemo(() => getCharacterPerks(characterId), [characterId]);
    const superSpeed = useCarStore((s) => s.superSpeed);
    const jetpack = useCarStore((s) => s.jetpack);
    const teleportCoords = useCarStore((s) => s.teleportCoords);
    const clearTeleport = useCarStore((s) => s.clearTeleport);
    const clearVehicleSnap = useCarStore((s) => s.clearVehicleSnap);
    const pendingVehicleSnap = useCarStore((s) => s.pendingVehicleSnap);
    const physics = useAdminStore((s) => s.physics);

    const activeMission = useMissionStore((s) => s.activeMission);
    const tickTimer = useMissionStore((s) => s.tickTimer);
    const completeObjective = useMissionStore((s) => s.completeObjective);

    const speedRef = useRef(0); // forward scalar speed
    const yVel = useRef(0);
    const isGrounded = useRef(true);
    const respawnTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const camYaw = useRef(SPAWN_YAW);
    const camPitch = useRef(0.18);
    const playerYaw = useRef(SPAWN_YAW);
    const wasInVehicle = useRef(false);
    const lastPointerLocked = useRef(false);
    const coordsTimer = useRef(0);
    const lastSpeedSent = useRef(-1);
    const lastPitch = useRef(0);
    const lastRoll = useRef(0);
    const pitch = useRef(0);
    const roll = useRef(0);
    const lastVel = useRef(0);
    const walkPhase = useRef(0);
    const jumpStretch = useRef(1);
    const landSquash = useRef(0);
    const jumpConsumed = useRef(false);
    const lastImpactAt = useRef(0);
    const spawnGraceUntil = useRef(performance.now() + 2500);
    const locomotionStateRef = useRef(createLocomotionState());
    const locomotionPoseRef = useRef<LocomotionPose>(evaluateLocomotion(locomotionStateRef.current, 0));
    const lastPlayerYaw = useRef(SPAWN_YAW);

    const buildingHash = useMemo(() => buildBuildingHash(buildings), [buildings]);

    const nearbyTrees = useMemo(() => {
      if (!vegetation) return [] as { x: number; z: number }[];
      return vegetation.slice(0, 600).map((t: any) => {
        const p = project(t.lat, t.lng);
        return { x: p.x, z: -p.y };
      });
    }, [vegetation]);

    useEffect(() => {
      if (!pendingVehicleSnap || !bodyRef.current) return;
      const half = VEHICLE_HALF[useCarStore.getState().vehicleType || ""] || VEHICLE_HALF.default;
      bodyRef.current.setTranslation(
        { x: pendingVehicleSnap.x, y: GROUND_Y + heroLift.y + half[1] + 0.05, z: pendingVehicleSnap.z },
        true
      );
      bodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
      playerYaw.current = pendingVehicleSnap.yaw;
      camYaw.current = pendingVehicleSnap.yaw;
      speedRef.current = 0;
      clearVehicleSnap();
    }, [pendingVehicleSnap, clearVehicleSnap]);

    // Getting out: stand beside the vehicle, on the same ground or deck.
    const wasDriving = useRef(false);
    useEffect(() => {
      const out = wasDriving.current && !isInVehicle; wasDriving.current = isInVehicle; const rb = bodyRef.current; if (!out || !rb) return;
      const t = rb.translation(), yaw = playerYaw.current, beside = (k: number) => ({ x: t.x + Math.cos(yaw) * k, z: t.z - Math.sin(yaw) * k }), free = (p: { x: number; z: number }) => !kitWalls()?.resolve(p.x, p.z, 0.4, t.y) && !(heroLift.y > 0 && holdOnDeck(p.x, p.z, 0.4));
      const p = [-2.2, 2.2].map(beside).find(free) ?? { x: t.x, z: t.z };
      rb.setTranslation({ x: p.x, y: GROUND_Y + heroLift.y + 0.82, z: p.z }, true); rb.setLinvel({ x: 0, y: 0, z: 0 }, true); speedRef.current = 0; yVel.current = 0;
    }, [isInVehicle]);

    useEffect(() => {
      if (!teleportCoords || !bodyRef.current) return;
      const pos = projectRoadside(
        teleportCoords.lat,
        teleportCoords.lng,
        0,
        3.5,
        scale,
        refLat,
        refLng
      );
      heroLift.y = 0;
      bodyRef.current.setTranslation({ x: pos.x, y: GROUND_Y + 1.0, z: pos.z }, true);
      bodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
      if (teleportCoords.yaw !== undefined) camYaw.current = playerYaw.current = teleportCoords.yaw;
      clearTeleport();
    }, [teleportCoords, clearTeleport]);

    // Dev/test hook: put the player exactly on a point, facing a heading.
    useEffect(() => {
      if (!import.meta.env.DEV) return;
      (window as any).__GTA_TOUR__ = (lat: number, lng: number, yaw = 0) => {
        const p = project(lat, lng);
        heroLift.y = 0;
        bodyRef.current?.setTranslation({ x: p.x, y: GROUND_Y + 1.0, z: -p.y }, true);
        bodyRef.current?.setLinvel({ x: 0, y: 0, z: 0 }, true);
        camYaw.current = yaw;
        playerYaw.current = yaw;
      };
      return () => { delete (window as any).__GTA_TOUR__; };
    }, []);

    useEffect(() => {
      if (health !== 0) return;
      speedRef.current = 0;
      yVel.current = 0;
      if (!respawnTimer.current) {
        respawnTimer.current = setTimeout(() => {
          setCash(Math.max(0, cash - (useAdminStore.getState().hospitalFee || 5000)));
          setWantedStars(0);
          setHealth(100);
          heroLift.y = 0;
          bodyRef.current?.setTranslation({ x: SPAWN_X, y: GROUND_Y + 1, z: SPAWN_Z }, true);
          bodyRef.current?.setLinvel({ x: 0, y: 0, z: 0 }, true);
          respawnTimer.current = null;
        }, 3000);
      }
    }, [health, cash, setCash, setHealth, setWantedStars]);

    useFrame((_state, delta) => {
      const rb = bodyRef.current;
      const tracker = trackerRef.current;
      if (!rb || !tracker || health === 0) return;

      const dt = Math.min(delta, 0.05);
      const input = getFrameInput();
      const t = rb.translation();

      // Proxy for Vehicles / Police / Traffic that read playerRef.position
      const rest = isInVehicle ? half[1] : 0.8, lift = (heroLift.y = floorAt(t.x, t.z, t.y - rest - GROUND_Y, heroLift.y));
      tracker.position.set(t.x, GROUND_Y + lift, t.z);
      tracker.rotation.y = playerYaw.current;

      if (input.pointerLocked !== lastPointerLocked.current) {
        lastPointerLocked.current = input.pointerLocked;
        setPointerLocked(input.pointerLocked);
      }
      if (input.scrollDelta !== 0) {
        setCameraDistance(useCarStore.getState().cameraDistance + input.scrollDelta * 0.001);
      }
      if (input.pointerLocked) {
        const { mouseSpeed, invertLook } = useSettingsStore.getState(), look = 0.25 + (mouseSpeed / 50) * 0.75;
        camYaw.current -= input.mouseDeltaX * 0.0035 * look;
        camPitch.current = THREE.MathUtils.clamp(
          camPitch.current + input.mouseDeltaY * 0.002 * look * (invertLook ? -1 : 1),
          0.02,
          0.5
        );
      }

      if (isInVehicle && !wasInVehicle.current) {
        camYaw.current = playerYaw.current;
        spawnGraceUntil.current = performance.now() + 2000;
      }
      wasInVehicle.current = isInVehicle;

      if (heroPath.at) { rb.setTranslation({ x: heroPath.at.x, y: t.y, z: heroPath.at.z }, true); playerYaw.current = heroPath.at.yaw + Math.PI; if (heroBusy.mode === "sit") camYaw.current = playerYaw.current; else camYaw.current += dt * 0.12; camPitch.current = THREE.MathUtils.damp(camPitch.current, 0.2, 2, dt); }
      if (input.punch && !isInVehicle && !throwing.on) {
        const now = performance.now();
        if (now - lastImpactAt.current > 400) {
          lastImpactAt.current = now;
          // Only a punch that lands on somebody brings the police.
          const fx = -Math.sin(playerYaw.current), fz = -Math.cos(playerYaw.current);
          if (queryObstacles(t.x, t.z, 2).some((o) => o.kind === "npc" && Math.hypot(o.x - t.x, o.z - t.z) < 1.7 && (o.x - t.x) * fx + (o.z - t.z) * fz > 0)) setWantedStars(Math.min(5, wantedStars + 1));
        }
      }

      const adminPhysics = physics;
      let maxSpeed: number;
      let accelRate: number;
      const decelRate = 14;

      if (isInVehicle && vehicleType) {
        const specs = VEHICLE_SPECS[vehicleType] || VEHICLE_SPECS.auto;
        maxSpeed = specs.maxSpeed * (adminPhysics.carTopSpeed / 120);
        accelRate = specs.accel * (adminPhysics.carAcceleration / 25);
        const bonus = perks.vehicleSpeedBonus;
        if (bonus && (bonus.type === "*" || bonus.type === vehicleType)) {
          maxSpeed *= bonus.mult;
          accelRate *= bonus.mult;
        }
      } else {
        maxSpeed = (input.sprint ? adminPhysics.playerSprintSpeed * perks.sprintMult : input.walk ? WALK : adminPhysics.playerWalkSpeed);
        accelRate = 13;
      }
      if (superSpeed) {
        maxSpeed *= 2.5;
        accelRate *= 4;
      }

      let vx = 0;
      let vz = 0;
      let vy = rb.linvel().y;

      if (isInVehicle) {
        if (input.forward > 0) speedRef.current = Math.min(maxSpeed, speedRef.current + accelRate * dt);
        else if (input.forward < 0) speedRef.current = Math.max(-maxSpeed * 0.45, speedRef.current - accelRate * dt);
        else {
          if (speedRef.current > 0) speedRef.current = Math.max(0, speedRef.current - decelRate * dt);
          else if (speedRef.current < 0) speedRef.current = Math.min(0, speedRef.current + decelRate * dt);
        }

        const specs = VEHICLE_SPECS[vehicleType || "auto"] || VEHICLE_SPECS.auto;
        const speedFactor = Math.max(0.25, 1 - Math.abs(speedRef.current) / (maxSpeed * 1.3));
        const turn = specs.turnSpeed * speedFactor;
        if (input.strafe < 0) playerYaw.current += turn * dt;
        if (input.strafe > 0) playerYaw.current -= turn * dt;
        if (input.handbrake) speedRef.current *= adminPhysics.carDriftFactor;

        const yawDiff = Math.atan2(
          Math.sin(playerYaw.current - camYaw.current),
          Math.cos(playerYaw.current - camYaw.current)
        );
        camYaw.current += yawDiff * Math.min(1, 10 * dt);

        _forward.set(0, 0, -1).applyAxisAngle(_up, playerYaw.current);
        vx = _forward.x * speedRef.current;
        vz = _forward.z * speedRef.current;
        // Keep cars planted — damp vertical, slight downforce
        vy = THREE.MathUtils.clamp(vy, -2, 2) * 0.5 - 2.5;

        const spd = Math.abs(speedRef.current);
        if (Math.abs(spd - lastSpeedSent.current) > 0.5) {
          lastSpeedSent.current = spd;
          setVehicleSpeed(spd);
        }
        if (visualRef.current) visualRef.current.scale.set(1, 1, 1);
      } else {
        _forward.set(0, 0, -1).applyAxisAngle(_up, camYaw.current);
        _right.set(1, 0, 0).applyAxisAngle(_up, camYaw.current);
        _move.set(0, 0, 0);
        _move.addScaledVector(_forward, input.forward);
        _move.addScaledVector(_right, input.strafe);
        const hasMove = _move.lengthSq() > 0.01;
        if (hasMove) {
          _move.normalize();
          const want = Math.atan2(-_move.x, -_move.z), off = Math.atan2(Math.sin(want - playerYaw.current), Math.cos(want - playerYaw.current));
          playerYaw.current += off * (1 - Math.exp(-13 * dt));
          speedRef.current = speedRef.current > maxSpeed ? Math.max(maxSpeed, speedRef.current - decelRate * dt) : Math.min(maxSpeed, speedRef.current + accelRate * dt);
          walkPhase.current += dt * (input.sprint ? 11 : 8.2) * Math.min(1.4, speedRef.current / 4);
        } else {
          speedRef.current = Math.max(0, speedRef.current - decelRate * dt);
          walkPhase.current *= Math.max(0, 1 - dt * 5);
        }

        const air = isGrounded.current ? 1 : 0.55;
        vx = hasMove ? _move.x * speedRef.current * air : 0;
        vz = hasMove ? _move.z * speedRef.current * air : 0;

        if (jetpack) {
          isGrounded.current = false;
          vy = input.jump ? 12 : input.sprint ? -12 : 0;
        } else {
          if (input.jump && isGrounded.current && !jumpConsumed.current) {
            vy = JUMP_VEL;
            isGrounded.current = false;
            jumpConsumed.current = true;
            jumpStretch.current = 1.2;
          }
          if (!input.jump) jumpConsumed.current = false;
          // Gravity comes from Rapier — boost when falling
          if (!isGrounded.current && vy < 0) {
            vy -= adminPhysics.gravity * 0.35 * dt;
          }
        }

        jumpStretch.current = THREE.MathUtils.damp(jumpStretch.current, 1, 11, dt);
        landSquash.current = THREE.MathUtils.damp(landSquash.current, 0, 14, dt);

        const animState = locomotionStateRef.current;
        animState.speed = speedRef.current;
        animState.isGrounded = isGrounded.current;
        animState.isSprinting = !!(input.sprint && hasMove);
        animState.turnRate = (playerYaw.current - lastPlayerYaw.current) / Math.max(0.001, dt);
        lastPlayerYaw.current = playerYaw.current;
        animState.jumpStretch = jumpStretch.current;
        animState.landSquash = landSquash.current;
        if (input.punch) {
          if (animState.punchTimer < 0.45) { animState.punchTimer = 1.0; animState.leftHand = !animState.leftHand; }
        } else if (animState.punchTimer > 0) {
          animState.punchTimer = Math.max(0, animState.punchTimer - dt * 2.4);
        }
        animState.mode = !isGrounded.current
          ? "jump"
          : animState.isSprinting
          ? "sprint"
          : hasMove
          ? "walk"
          : animState.punchTimer > 0
          ? "punch"
          : "idle";
        if (heroBusy.mode && performance.now() < heroBusy.until && !hasMove) animState.mode = heroBusy.mode;
        animState.beat = beatNow(performance.now());

        locomotionPoseRef.current = evaluateLocomotion(animState, dt);

        if (visualRef.current) {
          visualRef.current.position.y = -0.9 + locomotionPoseRef.current.rootY;
          visualRef.current.scale.set(1, 1, 1);
        }
      }

      // Ground contact from Rapier height
      if (t.y <= GROUND_Y + lift + (lift > 0 ? rest + 0.3 : isInVehicle ? 0.95 : 1.05) && !(lift > 0 && vy > 1)) {
        if (!isGrounded.current && vy < LAND_DAMAGE_VY && !jetpack) {
          setHealth(Math.max(0, health - Math.floor(Math.abs(vy) * 2)));
        }
        if (!isGrounded.current && vy < -3) {
          landSquash.current = Math.min(0.28, Math.abs(vy) * 0.02);
        }
        isGrounded.current = true;
        if (vy < 0) vy = 0;
      } else if (!jetpack) {
        isGrounded.current = false;
      }

      // Soft CPU resolve vs buildings/obstacles (backup if Rapier CCD misses thin walls)
      const radius = isInVehicle ? 1.35 : 0.4;
      let px = t.x;
      let pz = t.z;
      const separations = queryBuildingBoxes(buildingHash, px, pz, 1)
        .filter((b) => t.y <= b.maxY + 0.5)
        .map((b) => () => separateCircleFromAabb(px, pz, radius, b));
      separations.push(() => {
        const clear = kitWalls()?.resolve(px, pz, radius, t.y);
        return clear ? new THREE.Vector2(clear.x - px, clear.z - pz) : null;
      });
      for (const separate of separations) {
        const sep = separate();
        if (sep) {
          px += sep.x;
          pz += sep.y;
          // Kill velocity into wall
          const into = vx * sep.x + vz * sep.y;
          if (into < 0) {
            const nlen = Math.hypot(sep.x, sep.y) || 1;
            const nx = sep.x / nlen;
            const nz = sep.y / nlen;
            const dot = vx * nx + vz * nz;
            vx -= nx * dot;
            vz -= nz * dot;
            speedRef.current *= 0.55;
            const now = performance.now();
            if (Math.abs(speedRef.current) > 12 && now - lastImpactAt.current > 600 && now > spawnGraceUntil.current) {
              lastImpactAt.current = now;
              setHealth(Math.max(0, health - Math.min(15, Math.floor(Math.abs(speedRef.current) * 0.4))));
            }
          }
        }
      }

      for (const tree of nearbyTrees) {
        const sep = separateCircles(px, pz, radius, tree.x, tree.z, isInVehicle ? 0.7 : 0.35);
        if (sep) {
          px += sep.x;
          pz += sep.y;
          speedRef.current *= 0.7;
        }
      }

      for (const o of queryObstacles(px, pz, 12)) {
        if (o.kind === "vehicle" && useCarStore.getState().currentVehicleId && o.id.includes(useCarStore.getState().currentVehicleId!)) {
          continue;
        }
        if (Math.abs((o.y ?? GROUND_Y) - GROUND_Y - lift) > 2.4) continue; // on the flyover, or under it
        const or = o.halfExtents ? Math.max(o.halfExtents[0], o.halfExtents[2]) : o.radius;
        const sep = separateCircles(px, pz, radius, o.x, o.z, or);
        if (sep) {
          px += sep.x * 1.05;
          pz += sep.y * 1.05;
          const impact = Math.abs(speedRef.current);
          speedRef.current *= 0.4;
          const now = performance.now();
          if (impact > 10 && now - lastImpactAt.current > 500) {
            lastImpactAt.current = now;
            setHealth(Math.max(0, health - Math.min(12, Math.floor(impact * 0.35))));
            if (impact > 16) setWantedStars(Math.min(5, wantedStars + 1));
          }
        }
      }

      // Up on the flyover: stay between the parapets and follow the slope of the deck.
      let py = t.y;
      if (lift > 0) {
        const held = holdOnDeck(px, pz, isInVehicle ? 1.1 : 0.4); if (held) { px = held.x; pz = held.z; }
        const deck = GROUND_Y + floorAt(px + vx * dt, pz + vz * dt, t.y - rest - GROUND_Y, lift) + rest; if (isGrounded.current || py < deck) { py = deck; vy = 0; }
      }
      if (Math.hypot(px - t.x, pz - t.z) > 0.001 || Math.abs(py - t.y) > 0.001) {
        rb.setTranslation({ x: px, y: py, z: pz }, true);
      }

      rb.setLinvel({ x: vx, y: vy, z: vz }, true);
      _quat.setFromAxisAngle(_up, playerYaw.current);
      rb.setRotation({ x: _quat.x, y: _quat.y, z: _quat.z, w: _quat.w }, true);

      // Suspension visual
      const accel = dt > 0 ? (speedRef.current - lastVel.current) / dt : 0;
      lastVel.current = speedRef.current;
      pitch.current += ((isInVehicle ? -accel * 0.004 : 0) - pitch.current) * 0.12;
      roll.current += ((isInVehicle ? -input.strafe * 0.06 : 0) - roll.current) * 0.12;
      if (Math.abs(pitch.current - lastPitch.current) > 0.01 || Math.abs(roll.current - lastRoll.current) > 0.01) {
        lastPitch.current = pitch.current;
        lastRoll.current = roll.current;
        useCarStore.getState().setSuspension(pitch.current, roll.current);
      }

      coordsTimer.current += dt;
      if (coordsTimer.current > 0.12) {
        coordsTimer.current = 0;
        const tr = rb.translation();
        setPlayerCoords(unproject(tr.x, -tr.z));
      }

      if (activeMission) {
        tickTimer(delta);
        const obj = activeMission.objectives[activeMission.currentObjectiveIndex];
        if (obj && !obj.completed) {
          const kind = obj.kind || (obj.targetLat != null ? "reach" : undefined);
          const stars = useCarStore.getState().wantedStars;
          if (kind === "wanted_min" && stars >= (obj.requireWanted || 1)) {
            completeObjective(obj.id);
          } else if (kind === "wanted_clear" && stars === 0) {
            // Only after heat_1 is done (current objective is clear)
            completeObjective(obj.id);
          } else if (kind === "reach" && obj.targetLat != null && obj.targetLng != null) {
            const tr = rb.translation();
            const coords = unproject(tr.x, -tr.z);
            if (haversineMeters(coords.lat, coords.lng, obj.targetLat, obj.targetLng) < 22) {
              completeObjective(obj.id);
            }
          }
          // enter_vehicle handled in Vehicles.tsx on successful F enter
        }
      }

      const tr = rb.translation();
      const camDist = useCarStore.getState().cameraDistance;
      const baseDist = isInVehicle ? 8 : 4.4;
      const baseHeight = isInVehicle ? 3 : 2.0;
      const dist = baseDist * camDist;
      const height = baseHeight + Math.sin(camPitch.current) * 4;
      _camOffset.set(Math.sin(camYaw.current) * dist, height, Math.cos(camYaw.current) * dist);
      _desiredCam.set(tr.x, tr.y, tr.z).add(_camOffset);
      // Indoors: over the shoulder, below the top of the door, so the wall above it never gets in the way.
      const room = isInVehicle ? null : kitRoomAt(tr.x, tr.z), side = room ? 0.85 : 0, sx = Math.cos(camYaw.current) * side, sz = -Math.sin(camYaw.current) * side;
      if (room) { _camOffset.x += sx; _camOffset.z += sz; _desiredCam.set(tr.x + _camOffset.x, GROUND_Y + Math.min(2.02, room.height - 0.2), tr.z + _camOffset.z); }
      // Pull the camera in rather than letting it look out from inside a house.
      const walls = kitWalls(), eye = room ? _desiredCam.y : tr.y + 1.5;
      if (walls) for (let k = 1; k <= 14; k++) {
        const f = k / 14, y = eye + (_desiredCam.y - eye) * f;
        if (!walls.blocksView(tr.x + _camOffset.x * f, tr.z + _camOffset.z * f, 0.3, y)) continue;
        const keep = Math.max(0.16, (k - 1) / 14);
        _desiredCam.set(tr.x + _camOffset.x * keep, eye + (_desiredCam.y - eye) * keep, tr.z + _camOffset.z * keep);
        break;
      }
      const follow = 1 - Math.exp(-28 * dt);
      camera.position.lerp(_desiredCam, follow);
      const up = performance.now() < skyward.until ? 1 : 0; gaze.current = THREE.MathUtils.damp(gaze.current, up, up ? 2.4 : 1.6, dt);
      _lookAt.set(tr.x + sx, room ? GROUND_Y + 1.42 : tr.y + (isInVehicle ? 1.7 : 1.5) + gaze.current * 3.1, tr.z + sz);
      camera.lookAt(_lookAt);
      const close = performance.now() < closeUp.until;
      if (close) { camera.position.set(closeUp.from[0], closeUp.from[1], closeUp.from[2]); _lookAt.set(closeUp.at[0], closeUp.at[1], closeUp.at[2]); camera.lookAt(_lookAt); }
      const lens = camera as THREE.PerspectiveCamera, angle = close && closeUp.fov ? closeUp.fov : 68; if (Math.abs(lens.fov - angle) > 0.01) { lens.fov = angle; lens.updateProjectionMatrix(); }
      if (visualRef.current) visualRef.current.visible = !close || closeUp.show;
      if (import.meta.env.DEV) (window as any).__GTA_MOTION__ = {
        x: tr.x, y: tr.y, lift: heroLift.y, z: tr.z, yaw: playerYaw.current, cameraYaw: camYaw.current,
        vx, vz, forwardX: -Math.sin(playerYaw.current), forwardZ: -Math.cos(playerYaw.current),
        speed: speedRef.current, inputForward: input.forward, inputStrafe: input.strafe,
      };
    });

    const half = VEHICLE_HALF[vehicleType || ""] || VEHICLE_HALF.default;

    return (
      <>
        <group ref={trackerRef} position={[SPAWN_X, GROUND_Y, SPAWN_Z]} />
        <RigidBody
          ref={bodyRef}
          position={START}
          colliders={false}
          enabledRotations={[false, true, false]}
          linearDamping={isInVehicle ? 0.35 : 0.8}
          angularDamping={2}
          canSleep={false}
          ccd
        >
          {isInVehicle ? (
            <CuboidCollider args={half} friction={1.0} restitution={0.08} />
          ) : (
            <CapsuleCollider args={[0.45, 0.35]} friction={0.9} restitution={0.05} />
          )}
          {!isInVehicle && (
            <group ref={visualRef} position={[0, -0.9, 0]}>
              <TexturedHuman sticks={dancing} poseRef={locomotionPoseRef} yaw={Math.PI}
                url={!selectedCharacter || selectedCharacter === '/human.glb' ? CITIZEN_MODELS[0] : selectedCharacter}/>

            </group>
          )}
        </RigidBody>
      </>
    );
  }
);

Car.displayName = "Car";
export default Car;
