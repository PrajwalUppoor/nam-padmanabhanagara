import { create } from "zustand";
import { useCarStore } from "@/state/carStore";
import { useAdminStore } from "@/state/adminStore";
import { getCharacterPerks } from "@/game/characters";

export type MissionType = "story" | "side" | "random";

/** How an objective is satisfied — proximity alone is not enough for enter/wanted. */
export type ObjectiveKind = "reach" | "enter_vehicle" | "wanted_min" | "wanted_clear";

export type MissionObjective = {
  id: string;
  text: string;
  targetLat?: number;
  targetLng?: number;
  completed: boolean;
  kind?: ObjectiveKind;
  /** For wanted_min — stars required */
  requireWanted?: number;
  /** For enter_vehicle — optional type filter (e.g. "auto") */
  vehicleType?: string;
};

export type Mission = {
  id: string;
  title: string;
  type: MissionType;
  objectives: MissionObjective[];
  currentObjectiveIndex: number;
  timeLimit?: number;
  rewardCash?: number;
};

type MissionStore = {
  activeMission: Mission | null;
  missionTimeRemaining: number | null;
  isMissionComplete: boolean;
  /** Prevents double-payout if finishMission is called twice */
  rewardPaid: boolean;
  startMission: (mission: Mission) => void;
  completeObjective: (objectiveId: string) => void;
  failMission: () => void;
  /** Credits cash once; returns amount paid */
  claimReward: () => number;
  finishMission: () => void;
  tickTimer: (delta: number) => void;
};

function payoutReward(mission: Mission | null) {
  if (!mission?.rewardCash) return 0;
  const mult = useAdminStore.getState().missionRewardMultiplier || 1;
  const charId = useCarStore.getState().characterId;
  const charMult = getCharacterPerks(charId).cashRewardMult;
  const amount = Math.round(mission.rewardCash * mult * charMult);
  const cash = useCarStore.getState().cash;
  useCarStore.getState().setCash(cash + amount);
  return amount;
}

export const useMissionStore = create<MissionStore>((set, get) => ({
  activeMission: null,
  missionTimeRemaining: null,
  isMissionComplete: false,
  rewardPaid: false,

  startMission: (mission) =>
    set({
      activeMission: {
        ...mission,
        objectives: mission.objectives.map((o) => ({ ...o, completed: false })),
        currentObjectiveIndex: 0,
      },
      missionTimeRemaining: mission.timeLimit || null,
      isMissionComplete: false,
      rewardPaid: false,
    }),

  completeObjective: (objectiveId) =>
    set((state) => {
      if (!state.activeMission) return state;
      const obj = state.activeMission.objectives.find((o) => o.id === objectiveId);
      if (!obj || obj.completed) return state;
      // Only allow completing the current objective (no skipping ahead)
      const cur = state.activeMission.objectives[state.activeMission.currentObjectiveIndex];
      if (cur && cur.id !== objectiveId) return state;

      const newObjectives = state.activeMission.objectives.map((o) =>
        o.id === objectiveId ? { ...o, completed: true } : o
      );
      const allCompleted = newObjectives.every((o) => o.completed);
      let newIndex = state.activeMission.currentObjectiveIndex;
      if (newObjectives[newIndex]?.completed) newIndex++;

      return {
        activeMission: {
          ...state.activeMission,
          objectives: newObjectives,
          currentObjectiveIndex: newIndex,
        },
        isMissionComplete: allCompleted,
      };
    }),

  failMission: () =>
    set({
      activeMission: null,
      missionTimeRemaining: null,
      isMissionComplete: false,
      rewardPaid: false,
    }),

  finishMission: () => {
    const state = get();
    if (!state.rewardPaid) payoutReward(state.activeMission);
    set({
      activeMission: null,
      missionTimeRemaining: null,
      isMissionComplete: false,
      rewardPaid: true,
    });
  },

  claimReward: () => {
    const state = get();
    if (state.rewardPaid || !state.activeMission) return 0;
    const amount = payoutReward(state.activeMission);
    set({ rewardPaid: true });
    return amount;
  },

  tickTimer: (delta) =>
    set((state) => {
      if (state.missionTimeRemaining !== null && state.missionTimeRemaining > 0) {
        const newTime = state.missionTimeRemaining - delta;
        if (newTime <= 0) {
          return {
            activeMission: null,
            missionTimeRemaining: null,
            isMissionComplete: false,
            rewardPaid: false,
          };
        }
        return { missionTimeRemaining: newTime };
      }
      return state;
    }),
}));
