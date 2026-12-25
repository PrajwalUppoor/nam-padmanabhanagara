import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GROUND_Y } from "@/game/vehicles";
import { getGameHour } from "@/three/DayNightCycle";
import { moodAt } from "./mood";
import type { Lamp } from "./dressing";

export function glowTexture() { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d")!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,.42)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }
/** Warm sodium heads on the lamp arms, each with its pool of light on the road. Painted light, so hundreds cost nothing. */
export default function StreetLamps({ lamps }: { lamps: Lamp[] }) {
  const kit = useMemo(() => {
    const n = lamps.length, head = new THREE.MeshBasicMaterial({ color: "#d9d4c8", toneMapped: false }), pool = new THREE.MeshBasicMaterial({ map: glowTexture(), color: "#ff9d42", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -5 });
    const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.035, 0.26), head, n), pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2), pool, n), m = new THREE.Matrix4();
    lamps.forEach((l, i) => { heads.setMatrixAt(i, m.makeTranslation(l.x, l.y, l.z)); pools.setMatrixAt(i, m.makeTranslation(l.x, GROUND_Y + 0.02, l.z)); }); heads.frustumCulled = pools.frustumCulled = false; pools.renderOrder = 3; return { heads, pools, head, pool };
  }, [lamps]);
  useEffect(() => () => { for (const m of [kit.heads, kit.pools]) { m.geometry.dispose(); m.dispose(); } kit.pool.map?.dispose(); kit.head.dispose(); kit.pool.dispose(); }, [kit]);
  useFrame(() => { const k = THREE.MathUtils.clamp((1.3 - moodAt(getGameHour()).sun) / 0.9, 0, 1); kit.head.color.setRGB(0.55 + k * 5.5, 0.52 + k * 2.6, 0.46 + k * 0.7); kit.pool.opacity = k * 0.3; kit.pools.visible = k > 0.01; });
  return <><primitive object={kit.heads} /><primitive object={kit.pools} /></>;
}
