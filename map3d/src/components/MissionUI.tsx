import React, { useEffect, useState, useRef } from "react";
import { useMissionStore } from "@/state/missionStore";
import "./MissionUI.css";

export function MissionUI() {
  const activeMission = useMissionStore((state) => state.activeMission);
  const missionTimeRemaining = useMissionStore((state) => state.missionTimeRemaining);
  const isMissionComplete = useMissionStore((state) => state.isMissionComplete);
  const finishMission = useMissionStore((state) => state.finishMission);
  const claimReward = useMissionStore((state) => state.claimReward);

  const [showReward, setShowReward] = useState(false);
  const [rewardAmount, setRewardAmount] = useState(0);
  const handledRef = useRef(false);

  useEffect(() => {
    if (!isMissionComplete || !activeMission || handledRef.current) return;
    handledRef.current = true;

    const amount = claimReward();
    setRewardAmount(amount);
    setShowReward(true);

    const timer = setTimeout(() => {
      finishMission();
      setShowReward(false);
      handledRef.current = false;
    }, 4000);
    return () => clearTimeout(timer);
  }, [isMissionComplete, activeMission, finishMission, claimReward]);

  // Reset gate when a new mission starts
  useEffect(() => {
    if (activeMission && !isMissionComplete) handledRef.current = false;
  }, [activeMission?.id, isMissionComplete]);

  if (!activeMission && !showReward) return null;

  const current = activeMission?.objectives[activeMission.currentObjectiveIndex];
  const clock = (t: number) =>
    `${Math.floor(t / 60)}:${Math.floor(t % 60).toString().padStart(2, "0")}`;

  return (
    <section className="game-mission" aria-label="Objective">
      {showReward ? (
        <>
          <h3>Mission passed</h3>
          {rewardAmount > 0 && <p>₹{rewardAmount.toLocaleString("en-IN")}</p>}
        </>
      ) : (
        <>
          <h3>{activeMission?.title}</h3>
          <ul>{current && <li>{current.text}</li>}</ul>
          {missionTimeRemaining !== null && (
            <p className={missionTimeRemaining < 30 ? "urgent" : ""}>{clock(missionTimeRemaining)}</p>
          )}
        </>
      )}
    </section>
  );
}

export default MissionUI;
