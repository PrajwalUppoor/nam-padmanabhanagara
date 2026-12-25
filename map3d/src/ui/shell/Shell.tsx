import { useCallback, useEffect, useRef, useState } from "react";
import { captureSave, applySave, DEFAULT_SPAWN, hasLocalSave, loadSlots, SAVE_SLOT_COUNT, saveToLocalStorage, setActiveSlot } from "@/game/saveGame";
import { isInputBlocked, requestLook, setGameInputBlocked } from "@/game/input";
import { useGDevelopStore } from "@/gdevelop/gdevelopStore";
import { useCarStore } from "@/state/carStore";
import { useGameMode, type GameMode } from "@/state/gameMode";
import { useMissionStore } from "@/state/missionStore";
import { useSettingsStore } from "@/state/settingsStore";
import { HowToPlay, SavedGames, Seasons, Settings } from "./panels";
import { useShell } from "./shellStore";
import "./shell.css";

type Open = null | "settings" | "seasons" | "how" | "saves" | "again";
type Item = { label: string; note?: string; go: () => void; first?: boolean };
const TIPS = [
  "Press Enter near a shop counter, a vendor or an open gate to see what happens.",
  "The hale paper vendor pays for old newspapers. Listen for the call.",
  "Someone dumping garbage at the corner? Walk up to them and press Enter.",
  "Hold Shift to run, or C for a slow evening stroll.",
  "Banagiri Park has the best sunset. Look west, towards Promont.",
  "Press Tab for your phone. Your map, tasks and contacts are on it.",
  "Lost? Press Esc any time. The game waits for you.",
];

function Menu({ items }: { items: Item[] }) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => list.current?.querySelector("button")?.focus({ preventScroll: true }), []);
  return <ul className="menu" ref={list} onKeyDown={(e) => {
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0; if (!step) return; e.preventDefault();
    const all = [...list.current!.querySelectorAll("button")], i = all.indexOf(document.activeElement as HTMLButtonElement); all[(i + step + all.length) % all.length].focus();
  }}>{items.map((q) => <li key={q.label}><button className={q.first ? "first" : ""} aria-label={q.label} onClick={q.go}>{q.label}{q.note && <small>{q.note}</small>}</button></li>)}</ul>;
}
export const Bar = ({ value }: { value: number }) => <div className="bar" role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}><i className="kerb" style={{ clipPath: `inset(0 ${100 - value}% 0 0)` }} /></div>;

/** Title, loading and pause screens. The game itself runs underneath. */
export function Shell({ begin, changeMode, error, retry }: { begin: (mode: GameMode) => void; changeMode: (mode: GameMode) => void; error: string | null; retry: () => void }) {
  const { phase, paused, ready, progress, set } = useShell(), [open, setOpen] = useState<Open>(null), [said, setSaid] = useState(""), [tip, setTip] = useState(() => Math.floor(Math.random() * TIPS.length));
  const mode = useGameMode((g) => g.mode), task = useMissionStore((m) => m.activeMission), cash = useCarStore((c) => c.cash), waiting = phase === "playing" && !ready;
  const close = useCallback(() => setOpen(null), []);
  const resume = useCallback(() => { setOpen(null); setSaid(""); set({ paused: false }); requestLook(); }, [set]);
  const play = (m: GameMode) => { setOpen(null); begin(m); set({ phase: "playing", paused: false }); requestLook(); };

  // Pausing: Esc (which frees the mouse first), the menu button, or leaving the tab.
  useEffect(() => {
    if (phase !== "playing" || !ready) return;
    const busy = () => isInputBlocked() || useCarStore.getState().isCharacterSelectOpen || !!useGDevelopStore.getState().session || useSettingsStore.getState().saveManagerOpen;
    let locked = !!document.pointerLockElement, freed = 0;
    const lock = () => { const now = !!document.pointerLockElement; if (locked && !now && !busy()) { freed = performance.now(); set({ paused: true }); } locked = now; };
    const key = (e: KeyboardEvent) => { if (e.key !== "Escape" || e.repeat || performance.now() - freed < 400) return; /* the same press that freed the mouse */ if (useShell.getState().paused) { if (open) setOpen(null); else resume(); } else if (!busy()) set({ paused: true }); };
    const away = () => { if (document.hidden && !busy()) set({ paused: true }); };
    document.addEventListener("pointerlockchange", lock); window.addEventListener("keydown", key, true); document.addEventListener("visibilitychange", away);
    return () => { document.removeEventListener("pointerlockchange", lock); window.removeEventListener("keydown", key, true); document.removeEventListener("visibilitychange", away); };
  }, [phase, ready, open, resume, set]);
  useEffect(() => { if (!paused && phase === "playing") return; if (document.pointerLockElement) document.exitPointerLock(); setGameInputBlocked(true); return () => setGameInputBlocked(false); }, [paused, phase]);
  useEffect(() => { if (!waiting) return; const t = setInterval(() => setTip((i) => (i + 1) % TIPS.length), 4500); return () => clearInterval(t); }, [waiting]);
  useEffect(() => { if (phase !== "menu" || !open) return; const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [phase, open]);

  const startOver = () => {
    const slots = loadSlots(), empty = Array.from({ length: SAVE_SLOT_COUNT }, (_, i) => i + 1).find((n) => !slots[n]);
    if (!empty) { setOpen("saves"); return; }
    useGameMode.getState().setMode("story"); const s = captureSave();
    applySave({ ...s, player: { ...s.player, ...DEFAULT_SPAWN, health: 100, cash: useCarStore.getInitialState().cash, wantedStars: 0 }, mission: { activeMission: null, missionTimeRemaining: null, isMissionComplete: false } });
    setActiveSlot(empty); play("story");
  };
  const panel = open === "settings" ? <Settings onBack={close} /> : open === "seasons" ? <Seasons onBack={close} /> : open === "how" ? <HowToPlay onBack={close} /> : open === "saves" ? <SavedGames onBack={close} canSave={phase === "playing"} onLoad={() => { if (phase === "menu") play("story"); else { changeMode("story"); resume(); } }} /> : null;

  if (error) return <div className="sh cover"><div className="loading"><h2>The neighbourhood could not be loaded</h2><p>Check that you are connected, then try again.</p><div><button className="btn main" onClick={retry}>Try again</button></div></div></div>;
  if (phase === "menu") {
    const saved = hasLocalSave();
    return <div className="sh cover"><div className="title">
      <h1><span className="kn" lang="kn">ಪದ್ಮನಾಭನಗರ</span><span className="en">Padmanabhanagar</span></h1>
      <Menu key={String(saved)} items={[
        { label: saved ? "Continue story" : "Start story", note: saved ? "Carry on from where you stopped" : "You and your friends, one neighbourhood", first: true, go: () => play("story") },
        { label: "Explore freely", go: () => play("roam") },
        ...(saved ? [{ label: "Start a new story", go: startOver }, { label: "Saved games", go: () => setOpen("saves") }] : []),
        { label: "Seasons and festivals", go: () => setOpen("seasons") },
        { label: "Choose your player", go: () => useCarStore.getState().setIsCharacterSelectOpen(true) },
        { label: "How to play", go: () => setOpen("how") },
        { label: "Settings", go: () => setOpen("settings") },
      ]} />
      <div className="foot">{ready ? <span>Ready to play</span> : <><div style={{ width: 190 }}><Bar value={progress} /></div><span>Getting the streets ready</span></>}</div>
    </div>{panel}</div>;
  }
  if (waiting) return <div className="sh cover"><div className="loading"><h2>Walking over to Padmanabhanagar</h2><Bar value={progress} /><p>{TIPS[tip]}</p></div></div>;
  if (!paused) return null;
  return <div className="sh pause" role="dialog" aria-modal="true" aria-label="Paused"><div className="title">
    <div><h2>Paused</h2><p className="where">{mode === "story" && task ? task.title : "Exploring freely"}, ₹{cash.toLocaleString("en-IN")} in your pocket</p></div>
    <Menu items={[
      { label: "Resume", first: true, go: resume },
      { label: "Save game", go: () => { saveToLocalStorage(); setSaid("Game saved."); } },
      { label: "Saved games", go: () => setOpen("saves") },
      { label: mode === "story" ? "Switch to exploring" : "Go back to the story", go: () => { changeMode(mode === "story" ? "roam" : "story"); resume(); } },
      { label: "Seasons and festivals", go: () => setOpen("seasons") },
      { label: "How to play", go: () => setOpen("how") },
      { label: "Settings", go: () => setOpen("settings") },
      { label: "Save and leave", go: () => { saveToLocalStorage(); setSaid(""); set({ phase: "menu", paused: false }); } },
    ]} /><p className="said" role="status">{said}</p>
  </div>{panel}</div>;
}
