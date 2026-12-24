/**
 * Playable character definitions + gameplay perk multipliers.
 * Visual models may share /human.glb until unique meshes exist — tint by id.
 */

export type CharacterId = "citizen" | "police" | "auto_driver" | "delivery";

export type CharacterPerks = {
  id: CharacterId;
  name: string;
  model: string;
  /** Multiply on-foot sprint / walk max speed */
  sprintMult: number;
  /** Starting / max health pool (clamped in store) */
  maxHealth: number;
  /** Wanted decay multiplier (>1 = cools faster) */
  wantedDecayMult: number;
  /** Mission cash payout multiplier */
  cashRewardMult: number;
  /** Extra top-speed when driving this vehicle type (or '*' for all) */
  vehicleSpeedBonus: { type: string; mult: number } | null;
  /** Mesh tint for shared human.glb */
  tint: string;
};

export const CHARACTER_PERKS: Record<CharacterId, CharacterPerks> = {
  citizen: {
    id: "citizen",
    name: "Prajwal (Local Citizen)",
    model: "/human.glb",
    sprintMult: 1,
    maxHealth: 100,
    wantedDecayMult: 1,
    cashRewardMult: 1,
    vehicleSpeedBonus: null,
    tint: "#38bdf8",
  },
  police: {
    id: "police",
    name: "Inspector Kumar",
    model: "/human.glb",
    sprintMult: 1.15,
    maxHealth: 120,
    wantedDecayMult: 1.5,
    cashRewardMult: 1,
    vehicleSpeedBonus: null,
    tint: "#ef4444",
  },
  auto_driver: {
    id: "auto_driver",
    name: "Manja (Namma Auto)",
    model: "/human.glb",
    sprintMult: 1.1,
    maxHealth: 100,
    wantedDecayMult: 1.2,
    cashRewardMult: 1,
    vehicleSpeedBonus: { type: "auto", mult: 1.25 },
    tint: "#f59e0b",
  },
  delivery: {
    id: "delivery",
    name: "Ramesh (Swiggy Hero)",
    model: "/human.glb",
    sprintMult: 1.25,
    maxHealth: 100,
    wantedDecayMult: 1,
    cashRewardMult: 2,
    vehicleSpeedBonus: null,
    tint: "#22c55e",
  },
};

export function getCharacterPerks(id: string | null | undefined): CharacterPerks {
  if (id && id in CHARACTER_PERKS) return CHARACTER_PERKS[id as CharacterId];
  return CHARACTER_PERKS.citizen;
}
