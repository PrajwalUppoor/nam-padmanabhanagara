import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GROUND_Y } from "@/game/vehicles";
import { getGameHour } from "@/three/DayNightCycle";
import { moodAt } from "./mood";
import { seeded } from "./random";
import type { DressedCity } from "./city";

const NEAR = 18, FALL = 1500, DRIFT = 260;
/** Bunches of five-lobed trumpet flowers with a yellow throat, drawn once. White, so the shader can dye them. */
export function blossomTexture() {
  const S = 512, c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d")!, r = seeded("blossom");
  for (let i = 0; i < 95; i++) {
    const a = r() * 7, d = Math.sqrt(r()) * S * 0.41, X = S / 2 + Math.cos(a) * d, Y = S / 2 + Math.sin(a) * d, R = 22 + r() * 16, turn = r() * 7, shade = 0.62 + r() * 0.38, open = 0.7 + r() * 0.3;
    x.save(); x.translate(X, Y); x.rotate(turn); x.scale(1, open);
    for (let k = 0; k < 5; k++) { x.save(); x.rotate((k / 5) * Math.PI * 2); const g = x.createRadialGradient(0, 0, 2, R * 0.6, 0, R), v = (q: number) => Math.round(255 * Math.min(1, shade * q)); g.addColorStop(0, `rgb(${v(0.72)},${v(0.6)},${v(0.6)})`); g.addColorStop(1, `rgb(${v(1.05)},${v(1.02)},${v(1.04)})`); x.fillStyle = g; x.beginPath(); x.ellipse(R * 0.55, 0, R * 0.52, R * 0.4, 0, 0, 7); x.fill(); x.restore(); }
    x.fillStyle = `rgba(255,214,90,${shade})`; x.beginPath(); x.arc(0, 0, R * 0.17, 0, 7); x.fill(); x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function carpetTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 1024; const x = c.getContext("2d")!, r = seeded("carpet");
  for (let i = 0; i < 5200; i++) { const a = r() * 7, d = Math.pow(r(), 0.8) * 500, s = 2.6 + r() * 2.8, l = 70 + r() * 22; x.save(); x.translate(512 + Math.cos(a) * d, 512 + Math.sin(a) * d); x.rotate(r() * 7); x.fillStyle = `hsla(${334 + r() * 14},${62 + r() * 20}%,${l}%,${0.75 + r() * 0.25})`; x.beginPath(); x.ellipse(0, 0, s, s * (0.45 + r() * 0.4), 0, 0, 7); x.fill(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Petals drifting down from the trees around you, and the pink carpet they leave on the road. */
export default function Blossom({ city }: { city: DressedCity }) {
  const trees = useMemo(() => city.things.filter((t) => t.kind === "tree" && t.bloom === 1), [city]);
  const kit = useMemo(() => {
    const u = { time: { value: 0 }, trees: { value: Array.from({ length: NEAR }, () => new THREE.Vector4(0, -100, 0, 1)) }, eye: { value: new THREE.Vector3() }, light: { value: new THREE.Color(1, 1, 1) } };
    const g = new THREE.InstancedBufferGeometry(), r = seeded("petals"), n = FALL + DRIFT, seed = new Float32Array(n * 4); for (let i = 0; i < seed.length; i++) seed[i] = r();
    // A petal is a small bent leaf shape: two triangles folded along the middle.
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -1, 0.62, 0.22, 0, 0, 0, 1, -0.62, 0.22, 0], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); g.setAttribute("seed", new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 seed; uniform float time; uniform vec4 trees[${NEAR}]; uniform vec3 eye; varying vec3 tint; varying float lift;
        mat3 turn(vec3 a){ vec3 s=sin(a), c=cos(a); return mat3(c.y*c.z, c.y*s.z, -s.y, s.x*s.y*c.z-c.x*s.z, s.x*s.y*s.z+c.x*c.z, s.x*c.y, c.x*s.y*c.z+s.x*s.z, c.x*s.y*s.z-s.x*c.z, c.x*c.y); }
        void main(){
          bool drift = gl_InstanceID >= ${FALL}; float speed = .055 + seed.w * .045, t = time * speed + seed.y, k = fract(t), n = floor(t), go = min(1., k * 1.12);
          vec2 h = fract(sin(vec2(n * 12.9 + seed.x * 311., n * 78.2 + seed.z * 97.)) * 43758.5); float gust = .5 + .5 * sin(time * .23 + seed.x); vec3 p; float y0;
          if (drift) { vec3 b = vec3(seed.x, 0., seed.z) * 44. + vec3(time * 1.1, 0., time * .5); p.xz = mod(b.xz - eye.xz + 22., 44.) - 22. + eye.xz; y0 = 6.5; }
          else { vec4 T = trees[gl_InstanceID % ${NEAR}]; float a = h.x * 6.283, d = sqrt(h.y) * T.w; p.xz = T.xz + vec2(cos(a), sin(a)) * d; y0 = T.y + seed.z * 1.6; }
          p.y = mix(y0, ${(GROUND_Y + 0.02).toFixed(3)}, go); float sway = (1. - go) ;
          p.x += (go * (1.2 + 2.2 * gust)) * (drift ? 0. : 1.) + sin(time * 1.7 + seed.x * 40.) * .35 * min(1., sway * 6.); p.z += go * .9 * (drift ? 0. : 1.) + cos(time * 1.3 + seed.z * 40.) * .3 * min(1., sway * 6.);
          vec3 spin = (vec3(2.1, 1.3, 1.7) * time + seed.xyz * 20.) * step(go, .999); if (go > .999) spin = vec3(0., seed.x * 6.28, 0.);
          float size = .042 + seed.w * .03; size *= smoothstep(0., .04, k) * (1. - smoothstep(.96, 1., k)); if (!drift && trees[gl_InstanceID % ${NEAR}].y < -50.) size = 0.;
          vec3 q = turn(spin) * (position * size); lift = .8 + .2 * normalize(turn(spin) * vec3(0., 1., 0.)).y; tint = mix(vec3(.93, .42, .60), vec3(1., .78, .86), seed.z);
          gl_Position = projectionMatrix * viewMatrix * vec4(p + q, 1.); }`,
      fragmentShader: `uniform vec3 light; varying vec3 tint; varying float lift; void main(){ gl_FragColor = vec4(tint * tint * lift * light, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    const petals = new THREE.Mesh(g, m); petals.frustumCulled = false;
    const cg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), carpet = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ map: carpetTexture(), transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4 }), trees.length), o = new THREE.Object3D();
    trees.forEach((t, i) => { const k = seeded(`carpet${t.seed}`); o.position.set(t.x, GROUND_Y + 0.009 + (i % 9) * 0.0006, t.z); o.rotation.y = k() * 6.3; o.scale.setScalar((7.5 + k() * 3.5) * t.size); o.updateMatrix(); carpet.setMatrixAt(i, o.matrix); }); carpet.frustumCulled = false; carpet.receiveShadow = true; carpet.renderOrder = 2;
    return { u, petals, carpet };
  }, [trees]);
  useEffect(() => () => { kit.petals.geometry.dispose(); (kit.petals.material as THREE.Material).dispose(); kit.carpet.geometry.dispose(); const m = kit.carpet.material as THREE.MeshStandardMaterial; m.map?.dispose(); m.dispose(); kit.carpet.dispose(); }, [kit]);
  const next = useRef(0);
  useFrame(({ camera }, dt) => {
    kit.u.time.value += Math.min(dt, 0.1); kit.u.eye.value.copy(camera.position); const m = moodAt(getGameHour());
    kit.u.light.value.setRGB(m.sunColor[0], m.sunColor[1], m.sunColor[2], THREE.SRGBColorSpace).multiplyScalar(0.35 + m.sun * 0.42).addScalar(0.12);
    if ((next.current -= dt) > 0) return; next.current = 0.6;
    // Each petal belongs to a slot; slots move on to the nearest trees as you walk.
    const near = trees.map((t) => ({ t, d: Math.hypot(t.x - camera.position.x, t.z - camera.position.z) })).filter((e) => e.d < 60).sort((a, b) => a.d - b.d).slice(0, NEAR), slots = kit.u.trees.value, keep = new Set<string>(), key = (x: number, z: number) => `${x.toFixed(1)}_${z.toFixed(1)}`;
    const want = new Map(near.map((e) => [key(e.t.x, e.t.z), e.t])); slots.forEach((s) => { const k = key(s.x, s.z); if (want.has(k)) keep.add(k); }); const fresh = [...want].filter(([k]) => !keep.has(k)).map(([, t]) => t);
    for (const s of slots) if (!keep.has(key(s.x, s.z)) || s.y < -50) { const t = fresh.pop(); if (t) s.set(t.x, 4.2 * t.size + GROUND_Y, t.z, 3 * t.size); else s.y = -100; }
  });
  return <group name="we4-blossom"><primitive object={kit.carpet} /><primitive object={kit.petals} /></group>;
}
