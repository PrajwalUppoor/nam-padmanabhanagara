import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useCarStore } from "@/state/carStore";
import { useAdminStore } from "@/state/adminStore";
import { getCharacterPerks } from "@/game/characters";

/**
 * Slowly decays wanted stars when the player isn't committing crimes.
 * Rate comes from admin physics.wantedDecayRate × character perk.
 */
export default function WantedDecay() {
  const accumulator = useRef(0);

  useFrame((_state, delta) => {
    const { wantedStars, setWantedStars, isInVehicle, vehicleSpeed, characterId } =
      useCarStore.getState();
    if (wantedStars <= 0) {
      accumulator.current = 0;
      return;
    }

    const { wantedDecayRate } = useAdminStore.getState().physics;
    const perk = getCharacterPerks(characterId).wantedDecayMult;
    const speedFactor = isInVehicle && vehicleSpeed > 15 ? 0.3 : 1.0;
    accumulator.current += delta * wantedDecayRate * speedFactor * perk * 0.4;

    if (accumulator.current >= 1) {
      accumulator.current = 0;
      setWantedStars(wantedStars - 1);
    }
  });

  return null;
}
