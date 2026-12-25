import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getGameHour } from "@/three/DayNightCycle";
import { moodAt, sunAt } from "./mood";

/** Hazy sky that always meets the street fog in the same colour, with a soft glow around the sun. */
export default function SkyDome() {
  const ref = useRef<THREE.Mesh>(null);
  const material = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, haze: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() } },
    vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform vec3 top, haze, glow, sun; varying vec3 d;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 v = normalize(d); float up = max(v.y, 0.); vec3 c = mix(haze, top, smoothstep(.02, .62, up));
        vec2 p = v.xz / (up + .18) * 1.6; float cloud = smoothstep(.46, .9, n(p)*.55 + n(p*2.3)*.3 + n(p*5.1)*.15) * smoothstep(.04, .3, up);
        c = mix(c, mix(haze, vec3(1.), .25), cloud * .55);
        float s = max(dot(v, normalize(sun)), 0.); float low = 1. - smoothstep(.0, .34, sun.y / length(sun));
        c += glow * (pow(s, 7.) * .16 + pow(s, 220.) * mix(.9, .45, low)) + mix(glow, vec3(1., .8, .5), .35) * smoothstep(.99935, .99955, s) * low * 2.2 * smoothstep(-.03, .01, v.y);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), []);
  useFrame(({ camera }) => {
    const m = moodAt(getGameHour()), u = material.uniforms; ref.current?.position.copy(camera.position);
    u.top.value.setRGB(...(m.top as [number, number, number]), THREE.SRGBColorSpace); u.haze.value.setRGB(...(m.haze as [number, number, number]), THREE.SRGBColorSpace);
    u.glow.value.setRGB(...(m.sunColor as [number, number, number]), THREE.SRGBColorSpace).multiplyScalar(m.sun > 0.6 ? 1 : 0.15); u.sun.value.set(...sunAt(getGameHour()));
  });
  return <mesh ref={ref} material={material} renderOrder={-10} frustumCulled={false}><sphereGeometry args={[700, 32, 20]} /></mesh>;
}
