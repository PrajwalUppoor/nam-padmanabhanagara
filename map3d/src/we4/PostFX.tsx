import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { BlendFunction, BloomEffect, EffectComposer, EffectPass, GodRaysEffect, KernelSize, RenderPass, SMAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { N8AOPostPass } from "n8ao";
import { getGameHour } from "@/three/DayNightCycle";
import { useVisualQualityStore } from "@/three/VisualQuality";
import { moodAt, sunAt } from "./mood";

/** Contact shade, sun shafts, glow and ACES film tones. The "performance" preset skips all of it. */
export default function PostFX() {
  const { gl, scene, camera, size } = useThree(), preset = useVisualQualityStore((s) => s.preset);
  const fx = useMemo(() => {
    if (preset === "performance") return null;
    const composer = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
    composer.addPass(new RenderPass(scene, camera));
    const ao = new N8AOPostPass(scene, camera, 4, 4); ao.setQualityMode("Performance"); ao.autoDetectTransparency = false;
    Object.assign(ao.configuration, { aoRadius: 1.4, distanceFalloff: 0.8, intensity: 2.2, halfRes: true, depthAwareUpsampling: true, gammaCorrection: false, transparencyAware: false });
    composer.addPass(ao);
    const sun = new THREE.Mesh(new THREE.SphereGeometry(16, 16, 12), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false }));
    const rays = new GodRaysEffect(camera, sun, { blendFunction: BlendFunction.SCREEN, resolutionScale: 0.3, samples: 24, density: 0.94, decay: 0.93, weight: 0.32, exposure: 0.42, clampMax: 0.8, kernelSize: KernelSize.SMALL });
    // Two versions of the final picture: the dearer one, with sun shafts, runs only when you face the sun.
    const glow = () => new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.05, luminanceSmoothing: 0.25, intensity: 0.65, radius: 0.7 });
    const film = () => new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
    const lit = new EffectPass(camera, rays, glow(), film()), plain = new EffectPass(camera, glow(), film());
    composer.addPass(lit); composer.addPass(plain);
    composer.addPass(new EffectPass(camera, new SMAAEffect({ preset: SMAAPreset.LOW })));
    return { composer, sun, rays, lit, plain };
  }, [gl, scene, camera, preset]);
  useEffect(() => { fx?.composer.setSize(size.width, size.height); }, [fx, size]);
  useEffect(() => { (window as any).__WE4_POST__ = !!fx; if (import.meta.env.DEV) (window as any).__WE4_VIEW__ = { gl, scene, fx }; return () => { fx?.composer.dispose(); fx?.sun.geometry.dispose(); (fx?.sun.material as THREE.Material | undefined)?.dispose(); }; }, [fx, gl, scene]);

  useFrame((state, delta) => {
    if (!fx) { gl.render(scene, camera); return; }
    const hour = getGameHour(), m = moodAt(hour), at = sunAt(hour), up = at[1] > 4 && m.sun > 0.6;
    fx.sun.position.set(...at).normalize().multiplyScalar(420).add(state.camera.position); fx.sun.updateMatrixWorld();
    (fx.sun.material as THREE.MeshBasicMaterial).color.setRGB(m.sunColor[0], m.sunColor[1], m.sunColor[2], THREE.SRGBColorSpace);
    // Shafts only when looking roughly towards a sun that is up.
    const facing = state.camera.getWorldDirection(dir).dot(toSun.set(...at).normalize());
    const shafts = up ? THREE.MathUtils.smoothstep(facing, 0.25, 0.8) : 0;
    fx.rays.blendMode.opacity.value = shafts; fx.lit.enabled = shafts > 0.02; fx.plain.enabled = !fx.lit.enabled;
    fx.composer.render(delta);
  }, 1);
  return null;
}
const dir = new THREE.Vector3(), toSun = new THREE.Vector3();
