import { createRoot } from "react-dom/client";
import "./index.css";
import { lazy, Suspense } from 'react';
import { useCarStore } from "./state/carStore";
import { useMissionStore } from "./state/missionStore";
import { getFrameInput } from './game/input';

// Debug bridge for Playwright / QA
if (typeof window !== "undefined") {
  (window as any).__GTA_DEBUG__ = {
    getState: () => {
      const c = useCarStore.getState();
      const m = useMissionStore.getState();
      return {
        health: c.health,
        cash: c.cash,
        wantedStars: c.wantedStars,
        playerCoords: c.playerCoords,
        isInVehicle: c.isInVehicle,
        vehicleType: c.vehicleType,
        nearbyVehicleId: c.nearbyVehicleId,
        vehicleSpeed: c.vehicleSpeed,
        pointerLocked: c.pointerLocked,
        cameraDistance: c.cameraDistance,
        input: getFrameInput(),
        activeMission: m.activeMission?.title ?? null,
        missionObjective: m.activeMission?.objectives?.[m.activeMission.currentObjectiveIndex]?.text ?? null,
        trafficHint: "Traffic NPCs recycle in a ~160m bubble around the player",
      };
    },
    setCoords: (lat: number, lng: number) => useCarStore.getState().setPlayerCoords({ lat, lng }),
  };
}

const review = new URLSearchParams(window.location.search).get('review');
const Root = review === 'characters' ? lazy(() => import('./three/CharacterReview')) : review === 'cafe' ? lazy(() => import('./three/CafeReview'))
  : review === 'asset' ? lazy(() => import('./three/AssetReview')) : lazy(() => import('./ui/App'));
createRoot(document.getElementById("root")!).render(<Suspense fallback={<div>Loading Padmanabhanagar…</div>}><Root /></Suspense>);
