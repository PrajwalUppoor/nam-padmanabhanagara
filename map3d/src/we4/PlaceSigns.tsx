import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { getGameHour } from "@/three/DayNightCycle";
import { moodAt } from "./mood";
import type { Sign } from "./rooms";

const COLS = 4, CW = 512, CH = 128;
/** Every painted board shares one picture, so all the signs are a single draw call. */
export default function PlaceSigns({ signs }: { signs: Sign[] }) {
  const { geometry, material, texture } = useMemo(() => {
    const rows = Math.max(1, Math.ceil(signs.length / COLS)), c = document.createElement("canvas"); c.width = COLS * CW; c.height = rows * CH;
    const x = c.getContext("2d")!, position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
    signs.forEach((s, i) => {
      const cx = (i % COLS) * CW, cy = Math.floor(i / COLS) * CH;
      x.fillStyle = s.bg; x.fillRect(cx, cy, CW, CH); x.fillStyle = "rgba(0,0,0,.18)"; x.fillRect(cx, cy + CH - 7, CW, 7);
      x.fillStyle = s.fg; x.textAlign = "center"; x.textBaseline = "middle";
      // The board may be wider or narrower than its cell: squeeze the lettering so it looks right on the wall.
      const squeeze = (s.w / s.h) / (CW / CH);
      for (const [text, y, size, colour] of [[s.kn, 40, 44, s.knColor ?? s.fg], [s.name, 92, 42, s.fg]] as const) {
        x.fillStyle = colour;
        x.save(); x.translate(cx + CW / 2, cy + y); x.scale(1 / squeeze, 1); x.font = `800 ${size}px "Nirmala UI", "Noto Sans Kannada", Tunga, Arial, sans-serif`;
        const fit = Math.min(1, (CW * squeeze - 30) / x.measureText(text).width); x.scale(fit, fit); x.fillText(text, 0, 0); x.restore();
      }
      const r = { x: s.n.z, z: -s.n.x }, b = position.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        position.push(s.p[0] + (r.x * u * s.w) / 2, s.p[1] + (v * s.h) / 2, s.p[2] + (r.z * u * s.w) / 2); normal.push(s.n.x, 0, s.n.z);
        uv.push((cx + (u + 1) / 2 * CW) / c.width, 1 - (cy + (1 - (v + 1) / 2) * CH) / c.height);
      }
      index.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3)); geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3)); geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geometry.setIndex(index);
    return { geometry, texture, material: new THREE.MeshStandardMaterial({ map: texture, roughness: 0.55, emissive: "#ffffff", emissiveMap: texture, emissiveIntensity: 0.12 }) };
  }, [signs]);
  useEffect(() => () => { geometry.dispose(); material.dispose(); texture.dispose(); }, [geometry, material, texture]);
  useFrame(() => { material.emissiveIntensity = moodAt(getGameHour()).sun < 1.2 ? 1.1 : 0.08; });
  return <mesh geometry={geometry} material={material} />;
}
