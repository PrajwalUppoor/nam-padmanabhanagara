import { useEffect, useRef, useState } from "react";
import { Heart, Menu as MenuIcon, Star } from "lucide-react";
import { useAdminStore } from "@/state/adminStore";
import { useCarStore } from "@/state/carStore";
import { useSettingsStore } from "@/state/settingsStore";
import { FestivalHud } from "./FestivalHud";
import { useShell } from "./shellStore";

/** Only what you need right now: health always; money, speed and police when they matter. */
export function Hud() {
  const health = useCarStore((s) => s.health), stars = useCarStore((s) => s.wantedStars), driving = useCarStore((s) => s.isInVehicle), speed = useCarStore((s) => Math.round(s.vehicleSpeed * 3.6)), cash = useCarStore((s) => s.cash);
  const near = useCarStore((s) => s.nearbyVehicleId), locked = useCarStore((s) => s.pointerLocked), { bigText, showHints, showTouchControls } = useSettingsStore(), set = useShell((s) => s.set);
  const fee = useAdminStore((s) => s.hospitalFee) || 5000;
  const last = useRef(cash), [change, setChange] = useState<number | null>(null);
  useEffect(() => { const d = cash - last.current; last.current = cash; if (!d) return; setChange(d); const t = setTimeout(() => setChange(null), 4500); return () => clearTimeout(t); }, [cash]);
  return <div className={`hud${bigText ? " big" : ""}`}>
    <div className="stats">
      <div className={`health${health <= 25 ? " low" : ""}`} aria-label="Health" style={{ ["--v" as string]: health }}><Heart size={20} fill="#e2475a" color="#e2475a" /><i /><b>{Math.round(health)}</b></div>
      {change !== null && <div className="money">₹{cash.toLocaleString("en-IN")}<em className={change < 0 ? "out" : ""}>{change < 0 ? "−" : "+"}₹{Math.abs(change).toLocaleString("en-IN")}</em></div>}
      {stars > 0 && <div className="stars" aria-label={`Police interest: ${stars} of 5`}>Police {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={20} strokeWidth={2.5} color="#f6b52e" fill={n <= stars ? "#f6b52e" : "transparent"} />)}</div>}
      {driving && <div className="speed">{speed}<small>km/h</small></div>}
    </div>
    <div className="corner"><button onClick={() => set({ paused: true })} aria-label="Pause"><MenuIcon size={20} /><span>Menu</span><kbd>Esc</kbd></button></div>
    <FestivalHud />
    {near && !driving && health > 0 && <div className="ask"><kbd>Enter</kbd>Get in</div>}
    {!locked && !showTouchControls && <div className="look">Click the street to look around with the mouse</div>}
    {showHints && <Coach key={driving ? "drive" : "walk"} driving={driving} />}
    {health === 0 && <div className="down"><h2>Knocked out</h2><p>The hospital patched you up. That cost ₹{fee.toLocaleString("en-IN")}.</p></div>}
  </div>;
}
function Coach({ driving }: { driving: boolean }) {
  const [on, setOn] = useState(true); useEffect(() => { const t = setTimeout(() => setOn(false), 10000); return () => clearTimeout(t); }, []);
  if (!on) return null;
  const keys = driving ? [["W", "Go"], ["S", "Brake"], ["A", ""], ["D", "Steer"], ["Enter", "Get out"]] : [["W", ""], ["A", ""], ["S", ""], ["D", "Move"], ["Shift", "Run"], ["Enter", "Talk, buy or get in"], ["Tab", "Phone"]];
  return <div className="coach game-keyboard-help">{keys.map(([k, t]) => <span key={k}><kbd>{k}</kbd>{t}</span>)}</div>;
}
