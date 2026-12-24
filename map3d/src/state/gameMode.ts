import { create } from "zustand";
import { useMissionStore } from "@/state/missionStore";

export type GameMode = "story" | "roam";
type StoryState = Pick<ReturnType<typeof useMissionStore.getState>, "activeMission" | "missionTimeRemaining" | "isMissionComplete" | "rewardPaid">;
const EMPTY: StoryState = { activeMission: null, missionTimeRemaining: null, isMissionComplete: false, rewardPaid: false };
const read = (): StoryState => { const m = useMissionStore.getState(); return { activeMission: m.activeMission, missionTimeRemaining: m.missionTimeRemaining, isMissionComplete: m.isMissionComplete, rewardPaid: m.rewardPaid }; };

/** Both modes share one world and one save. Free roam sets the current story mission aside, clock stopped. */
export const useGameMode = create<{ mode: GameMode; heldStory: StoryState | null; setMode: (mode: GameMode) => void; storyLoaded: () => void }>((set, get) => ({
  mode: "story",
  heldStory: null,
  setMode: (mode) => {
    const { heldStory } = get();
    if (mode === "roam" && !heldStory) { set({ mode, heldStory: read() }); useMissionStore.setState(EMPTY); }
    else if (mode === "story") { if (heldStory) useMissionStore.setState(heldStory); set({ mode, heldStory: null }); }
  },
  /** A save was just loaded into the mission store: while roaming, set that story aside instead. */
  storyLoaded: () => { if (get().mode === "roam") { set({ heldStory: read() }); useMissionStore.setState(EMPTY); } },
}));
/** Story progress to save, whichever mode the player is in. */
export const storyProgress = (): StoryState => useGameMode.getState().heldStory ?? read();
