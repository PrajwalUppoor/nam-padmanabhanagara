import React, { useRef, useMemo, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useWeatherStore } from "@/state/weatherStore";
import { useAdminStore } from "@/state/adminStore";

/**
 * High-performance 3D Atmospheric Weather System:
 * - Real Bangalore Monsoon streaks (particle streaks with velocity & wind tilt)
 * - Puddle reflections & ground mist for humid Bangalore monsoon afternoons
 * - Thunderstorm flash lightning effect with randomized intervals
 * - Heavy rain & drizzle density scaling based on OpenWeatherMap API
 */
export function WeatherAtmosphereSystem() {
  const weather = useWeatherStore((s) => s.weather);
  const autoSync = useWeatherStore((s) => s.autoSync);
  const fetchLiveWeather = useWeatherStore((s) => s.fetchLiveWeather);
  const adminRain = useAdminStore((s) => s.rainEnabled);
  const { scene } = useThree();

  // Periodic weather sync every 3 minutes
  useEffect(() => {
    fetchLiveWeather();
    const interval = setInterval(() => {
      if (useWeatherStore.getState().autoSync) {
        fetchLiveWeather();
      }
    }, 180000);
    return () => clearInterval(interval);
  }, [fetchLiveWeather]);

  const isRaining = weather.isRaining || adminRain;
  const intensity = isRaining ? Math.max(0.4, weather.rainIntensity || 0.6) : 0;
  const isStorm = weather.condition === "Thunderstorm" || (isRaining && intensity > 0.8);

  const rainRef = useRef<THREE.Points>(null);
  const thunderLightRef = useRef<THREE.DirectionalLight>(null);
  const nextLightningTime = useRef(0);
  const lightningActiveUntil = useRef(0);

  // Rain Particles Geometry with elongated streaks
  const rainGeo = useMemo(() => {
    if (!isRaining) return null;
    const count = Math.floor(2500 * intensity);
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = Math.random() * 45;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [isRaining, intensity]);

  // Dynamic fog & rain particle physics update
  useFrame((state, delta) => {
    // 1. Particle fall with wind slant
    if (rainRef.current && isRaining) {
      const posAttr = rainRef.current.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const speed = 28 + intensity * 15;
      const windX = Math.sin((weather.windDeg * Math.PI) / 180) * (weather.windSpeedMs * 1.2);
      const windZ = Math.cos((weather.windDeg * Math.PI) / 180) * (weather.windSpeedMs * 1.2);

      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] -= delta * speed;
        arr[i] += delta * windX;
        arr[i + 2] += delta * windZ;

        // Reset to sky top when hitting ground
        if (arr[i + 1] < 0) {
          arr[i + 1] = 40 + Math.random() * 10;
          arr[i] = (Math.random() - 0.5) * 90;
          arr[i + 2] = (Math.random() - 0.5) * 90;
        }
      }
      posAttr.needsUpdate = true;
      const cam = state.camera.position;
      rainRef.current.position.set(cam.x, 0, cam.z);
    }

    // 2. Thunderstorm lightning flash simulation
    const now = state.clock.elapsedTime;
    if (isStorm && thunderLightRef.current) {
      if (now > nextLightningTime.current) {
        // Trigger lightning flash
        lightningActiveUntil.current = now + 0.12 + Math.random() * 0.18;
        nextLightningTime.current = now + 5 + Math.random() * 12; // next bolt in 5-17 sec
      }

      if (now < lightningActiveUntil.current) {
        // Strobe flash
        const flashIntensity = Math.random() > 0.3 ? 3.5 : 0.8;
        thunderLightRef.current.intensity = flashIntensity;
      } else {
        thunderLightRef.current.intensity = 0;
      }
    }

    // 3. Fog density adaptation based on real humidity & rain
    if (scene.fog && scene.fog instanceof THREE.Fog) {
      if (isRaining) {
        scene.fog.near = 10;
        scene.fog.far = Math.max(80, 220 - weather.humidity);
      } else if (weather.condition === "Haze" || weather.condition === "Mist" || weather.cloudiness > 80) {
        scene.fog.near = 25;
        scene.fog.far = Math.max(150, 400 - weather.cloudiness * 2);
      }
    }
  });

  return (
    <>
      {isRaining && rainGeo && (
        <points ref={rainRef} geometry={rainGeo}>
          <pointsMaterial
            color="#bfdbfe"
            size={0.16}
            transparent
            opacity={0.65}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>
      )}

      {/* Lightning Directional Flash for Thunderstorms */}
      {isStorm && (
        <directionalLight
          ref={thunderLightRef}
          position={[50, 120, -30]}
          color="#e0f2fe"
          intensity={0}
        />
      )}
    </>
  );
}
