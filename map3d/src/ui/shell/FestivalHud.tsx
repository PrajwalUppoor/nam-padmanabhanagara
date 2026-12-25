import { useEffect, useRef, useState } from "react";
import { setGameInputBlocked } from "@/game/input";
import { useSettingsStore } from "@/state/settingsStore";
import { caption } from "@/we4/doings";
import { BEAT_S, DANCE_STRIKES, judge, offBeat, press, STRIKE_EVERY, verdictFor, type Score } from "@/we4/dandiya";
import { useFestival } from "@/we4/festival";
import type { Season } from "@/we4/seasons";

/** One line about the festival, the dance ring, and colour on your screen at Holi. */
export function FestivalHud() {
  const season = useSettingsStore((s) => s.season) as Season, { seen, total, dancing } = useFestival(), n = Math.min(seen[season]?.length ?? 0, Math.max(0, total));
  const line = season === "ganesha" ? `${n} of ${total} Ganeshas seen` : season === "navaratri" ? `${n} of ${total} doll displays seen` : season === "holi" ? `${Math.max(0, -total)} people coloured` : null;
  return <>{line && <div className="feast">{line}</div>}{dancing && <Dance />}{season === "holi" && <Splashes />}</>;
}
function Dance() {
  const ring = useRef<HTMLDivElement>(null), score = useRef<Score>({ hits: 0, best: 0, streak: 0 }), [word, setWord] = useState("Press Enter when the ring closes"), [streak, setStreak] = useState(0), used = useRef(-1), began = useRef(performance.now());
  useEffect(() => {
    setGameInputBlocked(true); let raf = 0; const every = BEAT_S * STRIKE_EVERY * 1000, stop = (early: boolean) => { useFestival.setState({ dancing: false }); caption(early ? "You step out of the circle to breathe." : verdictFor(score.current), 5000); };
    const tick = () => { raf = requestAnimationFrame(tick); const now = performance.now(), left = 1 - ((now % every) / every); if (ring.current) ring.current.style.transform = `scale(${1 + left * 1.6})`; if (now - began.current > DANCE_STRIKES * every) stop(false); }; tick();
    const hit = () => { const now = performance.now(), slot = Math.round(now / every); if (slot === used.current) return; used.current = slot; const v = judge(offBeat(now)); score.current = press(score.current, v); setStreak(score.current.streak); setWord(v); };
    const key = (e: KeyboardEvent) => { if (!["Enter", "Space", "Escape", "Tab", "KeyF"].includes(e.code)) return; e.preventDefault(); e.stopPropagation(); if (e.repeat) return; if (e.code === "Escape" || e.code === "Tab") stop(true); else hit(); }; const click = () => hit();
    window.addEventListener("keydown", key, true); window.addEventListener("pointerdown", click); return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", key, true); window.removeEventListener("pointerdown", click); setGameInputBlocked(false); };
  }, []);
  return <div className="dance"><div className="target"><div ref={ring} className="closing" /></div><p role="status">{word}</p>{streak > 2 && <p className="streak">{streak} in a row</p>}<p className="leave"><kbd>Tab</kbd>Leave the circle</p></div>;
}
function Splashes() {
  const [all, setAll] = useState<{ id: number; c: string; x: number; y: number; s: number }[]>([]);
  useEffect(() => { let id = 0; const f = (e: Event) => { const q = { id: id++, c: (e as CustomEvent).detail as string, x: 8 + Math.random() * 84, y: 5 + Math.random() * 85, s: 22 + Math.random() * 22 }; setAll((l) => [...l.slice(-5), q]); setTimeout(() => setAll((l) => l.filter((p) => p !== q)), 3200); }; window.addEventListener("we4:splash", f); return () => window.removeEventListener("we4:splash", f); }, []);
  return <div className="splashes" aria-hidden>{all.map((q) => <i key={q.id} style={{ left: `${q.x}%`, top: `${q.y}%`, width: `${q.s}vmin`, height: `${q.s}vmin`, background: q.c }} />)}</div>;
}
