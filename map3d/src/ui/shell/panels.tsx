import { useEffect, useRef, useState, type ReactNode } from "react";
import { applySave, deleteSlot, getActiveSlot, loadSlots, saveToSlot, setActiveSlot, SAVE_SLOT_COUNT } from "@/game/saveGame";
import { SEASONS } from "@/we4/seasons";
import { RECOMMENDED, useSettingsStore } from "@/state/settingsStore";

export function Panel({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  const back = useRef<HTMLButtonElement>(null); useEffect(() => back.current?.focus(), []);
  return <div className="panel" role="dialog" aria-modal="true" aria-label={title}><div><button ref={back} className="back" onClick={onBack}>‹ Back</button><h2>{title}</h2>{children}</div></div>;
}
const Row = ({ name, help, children }: { name: string; help?: string; children: ReactNode }) => <div className="row"><div><strong>{name}</strong>{help && <p>{help}</p>}</div>{children}</div>;
const Switch = ({ name, help, on, set }: { name: string; help?: string; on: boolean; set: (v: boolean) => void }) => <Row name={name} help={help}><button className="switch" role="switch" aria-checked={on} aria-label={name} onClick={() => set(!on)} /></Row>;
const Slider = ({ name, help, value, set }: { name: string; help?: string; value: number; set: (v: number) => void }) => <Row name={name} help={help}><input type="range" aria-label={name} min={0} max={100} step={5} value={value} onChange={(e) => set(Number(e.target.value))} /></Row>;

const PICTURES = [["performance", "Smooth"], ["balanced", "Balanced"], ["cinematic", "Beautiful"]] as const;
const ABOUT = { performance: "Runs best on older computers. No shadows or glow.", balanced: "Soft light and glow, without shadows.", cinematic: "Shadows, sun rays and glow. Needs a graphics card." };

export function Settings({ onBack }: { onBack: () => void }) {
  const s = useSettingsStore(), picture = s.picture ?? "cinematic", [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => { const f = () => setFull(!!document.fullscreenElement); document.addEventListener("fullscreenchange", f); return () => document.removeEventListener("fullscreenchange", f); }, []);
  return <Panel title="Settings" onBack={onBack}>
    <p className="where">Changes are kept as you make them.</p>
    <section><h3>Picture</h3>
      <Row name="Quality" help={ABOUT[picture]}><div className="choices" role="radiogroup" aria-label="Quality">{PICTURES.map(([id, label]) => <button key={id} role="radio" aria-checked={picture === id} onClick={() => s.change({ picture: id })}>{label}</button>)}</div></Row>
      <Switch name="Full screen" on={full} set={(v) => void (v ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => {})} />
      <Switch name="Save battery" help="Uses less power and keeps the computer cooler. Movement looks a little less smooth." on={s.fpsLimit === 30} set={(v) => s.setFpsLimit(v ? 30 : 0)} />
    </section>
    <section><h3>Controls</h3>
      <Slider name="Mouse speed" help="How fast you look around." value={s.mouseSpeed} set={(mouseSpeed) => s.change({ mouseSpeed })} />
      <Switch name="Flip up and down" help="Push the mouse forward to look down." on={s.invertLook} set={(invertLook) => s.change({ invertLook })} />
      <Switch name="Buttons on the screen" help="For phones, tablets and touch screens." on={s.showTouchControls} set={s.setShowTouchControls} />
    </section>
    <section><h3>Sound</h3><Slider name="Car radio" help="Press R while driving to change the station." value={s.radioVolume} set={(radioVolume) => s.change({ radioVolume })} /></section>
    <section><h3>On the screen</h3>
      <Switch name="Bigger text" on={s.bigText} set={(bigText) => s.change({ bigText })} />
      <Switch name="Show the map" on={s.showMap} set={(showMap) => s.change({ showMap })} />
      <Switch name="Show key hints" help="Reminds you which key does what." on={s.showHints} set={(showHints) => s.change({ showHints })} />
    </section>
    <section><button className="btn" onClick={() => { s.change(RECOMMENDED); s.setFpsLimit(0); }}>Put everything back to normal</button></section>
  </Panel>;
}

const K = ({ children }: { children: string }) => <kbd>{children}</kbd>;
export function HowToPlay({ onBack }: { onBack: () => void }) {
  return <Panel title="How to play" onBack={onBack}>
    <section><h3>On foot</h3><div className="keys">
      <span><K>W</K><K>A</K><K>S</K><K>D</K></span><span>Move. The arrow keys work too.</span>
      <span><K>Mouse</K></span><span>Look around</span>
      <span><K>Enter</K></span><span>Do what the screen offers: talk, buy, join in, get into a vehicle</span>
      <span><K>Tab</K></span><span>The second choice, when there is one. Otherwise, your phone.</span>
      <span><K>Shift</K></span><span>Hold to run</span>
      <span><K>C</K></span><span>Hold to stroll</span>
      <span><K>Space</K></span><span>Jump</span>
      <span><K>Click</K></span><span>Punch. The police notice if you hit people.</span></div></section>
    <section><h3>Driving</h3><div className="keys">
      <span><K>W</K><K>S</K></span><span>Go and brake</span><span><K>A</K><K>D</K></span><span>Steer</span>
      <span><K>Space</K></span><span>Handbrake</span><span><K>R</K></span><span>Change the radio station</span><span><K>Enter</K></span><span>Get out</span></div></section>
    <section><h3>Any time</h3><div className="keys"><span><K>Tab</K></span><span>Open your phone</span><span><K>Esc</K></span><span>Pause and open this menu</span></div>
      <p style={{ marginTop: 18, maxWidth: "60ch" }}>In the story, the top left corner tells you what to do next, and the dot on the map shows where. Your game is saved for you every minute or so.</p></section>
  </Panel>;
}

export function Seasons({ onBack }: { onBack: () => void }) {
  const { season, change } = useSettingsStore();
  return <Panel title="Seasons and festivals" onBack={onBack}><p className="where">Same streets, different time of year. Pick one and go outside.</p><section role="radiogroup" aria-label="Season">{SEASONS.map((s) => <button key={s.id} className="season" role="radio" aria-checked={season === s.id} onClick={() => change({ season: s.id })}><strong>{s.name}<small lang="kn">{s.kn}</small></strong><span>{s.about}</span></button>)}</section></Panel>;
}

const when = (iso: string) => { const d = new Date(iso); return isNaN(+d) ? "Earlier" : d.toLocaleString("en-IN", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }); };
export function SavedGames({ onBack, onLoad, canSave }: { onBack: () => void; onLoad: () => void; canSave: boolean }) {
  const [slots, setSlots] = useState(loadSlots), [sure, setSure] = useState(0), [said, setSaid] = useState(""), active = getActiveSlot();
  const numbers = Array.from({ length: SAVE_SLOT_COUNT }, (_, i) => i + 1), used = numbers.filter((n) => slots[n]), empty = numbers.find((n) => !slots[n]);
  const refresh = (text: string) => { setSlots(loadSlots()); setSure(0); setSaid(text); };
  return <Panel title="Saved games" onBack={onBack}>
    <p className="said" role="status">{said}</p>
    {canSave && empty && <section style={{ marginTop: 8 }}><button className="btn main" onClick={() => { saveToSlot(empty); refresh("Saved as a new game."); }}>Save as a new game</button></section>}
    <section>
      {!used.length && <p>Nothing saved yet. Start playing and the game saves itself.</p>}
      {used.map((n) => { const g = slots[n]!; return <Row key={n} name={g.mission.activeMission?.title ?? "Exploring"} help={`${when(g.savedAt)}, ₹${g.player.cash.toLocaleString("en-IN")}${n === active ? ". This is the one you are playing." : ""}`}>
        <div className="choices">
          {sure === n ? <><button className="btn warn" onClick={() => { deleteSlot(n); refresh("Deleted."); }}>Yes, delete it</button><button onClick={() => setSure(0)}>Keep it</button></>
            : <><button onClick={() => { const r = applySave(g); if (r.ok === false) return setSaid(r.error); setActiveSlot(n); onLoad(); }}>Play this</button>{canSave && <button onClick={() => { saveToSlot(n); refresh("Saved."); }}>Save over it</button>}<button onClick={() => setSure(n)}>Delete</button></>}
        </div></Row>; })}
    </section>
  </Panel>;
}
