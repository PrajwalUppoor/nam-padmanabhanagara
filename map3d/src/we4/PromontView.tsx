import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getGameHour } from "@/three/DayNightCycle";
import { GROUND_Y } from "@/game/vehicles";
import { kitWalls } from "./city";
import { markSolid } from "@/game/buildingCollision";
import { moodAt, sunAt } from "./mood";
import { buildSkyline, DRUMS, PROMONT, TOWERS, viewOf, type Skin } from "./skyline";

const shape = (s: Skin) => { const g = new THREE.BufferGeometry(), a = (n: string, v: Float32Array, k: number) => g.setAttribute(n, new THREE.BufferAttribute(v, k)); a("position", s.position, 3); a("normal", s.normal, 3); a("color", s.color, 3); a("uv", s.uv, 2); a("base", s.base, 1); a("kind", s.kind, 1); g.setIndex(new THREE.BufferAttribute(s.index, 1)); return g; };
const rgb = (c: THREE.Color, v: number[]) => c.setRGB(v[0], v[1], v[2], THREE.SRGBColorSpace);

/** Promont on Hanumagiri, seen over the roofs from anywhere in the neighbourhood. It has its own haze, because the street haze would hide it. */
export default function PromontView() {
  const group = useRef<THREE.Group>(null), hill = useRef<THREE.Mesh>(null);
  const kit = useMemo(() => {
    const s = buildSkyline(), u = { lift: { value: 1 }, air: { value: 0.3 }, lit: { value: 0 }, haze: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, sky: { value: new THREE.Color() }, soil: { value: new THREE.Color() }, glow: { value: new THREE.Color() } };
    const material = new THREE.ShaderMaterial({ uniforms: u, fog: false,
      vertexShader: `attribute float base, kind; attribute vec3 color; uniform float lift; varying vec3 vN, vC, vW; varying vec2 vU; varying float vK, vH;
        void main(){ vec3 p = position; p.y -= base * (1. - lift); vN = normal; vC = color; vU = uv; vK = kind; vH = p.y; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float air, lit; uniform vec3 haze, sun, sunC, sky, soil, glow; varying vec3 vN, vC, vW; varying vec2 vU; varying float vK, vH;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
        void main(){
          vec3 n = normalize(vN), c = vC, e = vec3(0.); vec2 cell = floor(vU), f = fract(vU); float seen = 1. - smoothstep(.35, .9, fwidth(vU.y));
          if (vK > .5) {
            // Tower: a white balcony band on each floor with dark rooms behind it. Flats: one window to a room.
            float room = vK < 1.5 ? smoothstep(.36, .42, f.y) * (1. - smoothstep(.94, .98, f.y)) * mix(1., smoothstep(.0, .05, f.x) * (1. - smoothstep(.93, .98, f.x)), .8) : step(.3, f.x) * step(f.x, .7) * step(.35, f.y) * step(f.y, .75);
            float mean = vK < 1.5 ? .5 : .16; room = mix(mean, room, seen);
            float on = step(.62, h(cell + floor(vC.xy * 40.))) , warm = h(cell + 9.); on = mix(.38, on, seen);
            c = mix(c, vec3(.07, .08, .1), room * .86); e = mix(vec3(1., .5, .18), vec3(1., .74, .42), warm) * room * on * lit * 2.2;
          }
          float d = max(dot(n, normalize(sun)), 0.);
          vec3 l = c * (sunC * d + mix(soil, sky, n.y * .5 + .5)) + e;
          // Thicker air low down, where the valley is.
          vec3 v = normalize(vW - cameraPosition); float s = max(dot(v, normalize(sun)), 0.), a = clamp(air * (1. + 1.7 * (1. - smoothstep(0., 62., vH))), 0., .97);
          l = mix(l, haze + glow * pow(s, 7.) * .16, a);
          gl_FragColor = vec4(l, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    return { towers: shape(s.towers), hill: shape(s.hill), material, u };
  }, []);
  useEffect(() => () => { kit.towers.dispose(); kit.hill.dispose(); kit.material.dispose(); }, [kit]);
  // The towers themselves are solid when you walk up to them.
  useEffect(() => { const t = setInterval(() => { const w = kitWalls(); if (!w) return; clearInterval(t); if (!markSolid("promont")) return; for (const q of TOWERS) for (const d of DRUMS) w.addPolygon(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return { x: PROMONT.x + q.x + d.dx + Math.sin(a) * d.r, z: PROMONT.z + q.z + d.dz + Math.cos(a) * d.r }; }), 90); }, 500); return () => clearInterval(t); }, []);
  useFrame(({ camera }) => {
    const g = group.current; if (!g) return; const c = camera.position, d = Math.hypot(PROMONT.x - c.x, PROMONT.z - c.z), v = viewOf(d), m = moodAt(getGameHour()), u = kit.u;
    g.scale.setScalar(v.k * v.grow); g.position.set(c.x + (PROMONT.x - c.x) * v.k, c.y + (GROUND_Y - c.y) * v.k, c.z + (PROMONT.z - c.z) * v.k); g.updateMatrixWorld();
    if (hill.current) hill.current.visible = v.lift > 0.02;
    u.lift.value = v.lift; u.air.value = 0.05 + 0.22 * Math.min(1, d / 2300); u.lit.value = THREE.MathUtils.clamp((2.35 - m.sun) / 1.1, 0, 1);
    rgb(u.haze.value, m.haze); rgb(u.sunC.value, m.sunColor).multiplyScalar(m.sun / Math.PI); rgb(u.sky.value, m.skyColor).multiplyScalar(m.sky / Math.PI + m.fill / Math.PI); rgb(u.soil.value, m.groundColor).multiplyScalar(m.sky / Math.PI + m.fill / Math.PI); rgb(u.glow.value, m.sunColor).multiplyScalar(m.sun > 0.6 ? 1 : 0.15); u.sun.value.set(...sunAt(getGameHour()));
  });
  return <group ref={group} name="promont"><mesh geometry={kit.towers} material={kit.material} frustumCulled={false} /><mesh ref={hill} geometry={kit.hill} material={kit.material} frustumCulled={false} /></group>;
}
