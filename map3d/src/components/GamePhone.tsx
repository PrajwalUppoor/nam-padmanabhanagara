import { useGameMode, type GameMode } from "@/state/gameMode";
import { useEffect, useRef, useState } from 'react';
import { useCarStore } from '@/state/carStore';
import { useMissionStore } from '@/state/missionStore';
import { OPEN_PHONE } from '@/we4/doings';
import { requestLook, setGameInputBlocked } from '@/game/input';
import { loadStreetViewGrid, nearestStreetView, type StreetViewPoint } from '@/game/streetview';
import { useShell } from '@/ui/shell/shellStore';
import { Smartphone } from 'lucide-react';
import './GamePhone.css';

const contacts = ['arjun', 'kavya', 'auto_ramanna', 'nikhil', 'shobha_aunty', 'pipeline_putta'];
const references = ['carmel_school', 'brahmins_cafe', 'rk_layout_park', 'yogananda_hospital', 'prajwal_home_road'];
const apps = ['contacts', 'map', 'quests', 'gallery'] as const;
type PhoneApp = typeof apps[number] | 'home';

/** A friend's picture, or their initial when there is no picture of them. */
function Contact({ id }: { id: string }) {
  const [plain, setPlain] = useState(false), name = id.split('_').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
  return <div className="phone-contact">{plain ? <span className="phone-initial" aria-hidden style={{ background: `hsl(${(id.length * 47 + id.charCodeAt(0) * 13) % 360} 45% 38%)` }}>{name[0]}</span> : <img src={`/local-assets/characters/${id}.jpg`} alt="" onError={() => setPlain(true)} />}<span>{name}</span></div>;
}

export function GamePhone({ onChangeMode }: { onChangeMode: (mode: GameMode) => void }) {
  const gameMode = useGameMode((g) => g.mode);
  const [open, setOpen] = useState(false);
  const [app, setApp] = useState<PhoneApp>('home');
  const [points, setPoints] = useState<StreetViewPoint[]>([]);
  const [error, setError] = useState('');
  const closeRef = useRef<HTMLButtonElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const coords = useCarStore(s => s.playerCoords);
  const mission = useMissionStore(s => s.activeMission);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement)?.matches('input,textarea,[contenteditable=true]')) return;
      if (event.code === 'KeyP' && !event.repeat) { event.preventDefault(); setOpen(value => !value); }
      if (event.code === 'Escape') setOpen(false);
    };
    const show = () => setOpen(true);
    window.addEventListener('keydown', key); window.addEventListener(OPEN_PHONE, show);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener(OPEN_PHONE, show); };
  }, []);
  useEffect(() => {
    if (!open) return;
    document.exitPointerLock?.();
    setGameInputBlocked(true);
    closeRef.current?.focus();
    let active = true;
    loadStreetViewGrid().then(rows => { if (active) { setPoints(rows); setError(''); } })
      .catch(() => { if (active) setError('Street View references could not be loaded.'); });
    return () => { active = false; setGameInputBlocked(false); (document.activeElement as HTMLElement | null)?.blur(); requestLook(); };
  }, [open]);
  const panorama = nearestStreetView(points, coords.lat, coords.lng);
  return <>
    <button ref={launcher} className="phone-launcher" onClick={() => setOpen(true)} aria-label="Open phone"><Smartphone size={20} /><span>Phone</span><kbd>Tab</kbd></button>
    {open && <div className="phone-shade" onClick={() => setOpen(false)}>
      <section role="dialog" aria-modal="true" aria-label="Phone" className="game-phone" onClick={event => event.stopPropagation()} onKeyDown={event => {
        if (event.key !== 'Tab') return;
        const elements = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button,a[href]'));
        const first = elements[0], last = elements[elements.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }}>
        <header><strong>Padmanabhanagar</strong><button ref={closeRef} onClick={() => setOpen(false)} aria-label="Close phone">✕</button></header>
        <h2>{app === 'home' ? 'Your neighborhood' : app}</h2>
        <main>
          {app === 'home' && <div className="phone-apps">{apps.map(name => <button key={name} onClick={() => setApp(name)}><img src={`/local-assets/phone/buttons/${name}.png`} alt="" />{name}</button>)}<button onClick={() => { setOpen(false); onChangeMode(gameMode === "story" ? "roam" : "story"); }}><span aria-hidden style={{ fontSize: 30, lineHeight: "44px" }}>{gameMode === "story" ? "🚲" : "📖"}</span>{gameMode === "story" ? "free roam" : "story"}</button><button onClick={() => { setOpen(false); useShell.getState().set({ paused: true }); }}><span className="phone-glyph" aria-hidden="true">💾</span>save and settings</button></div>}
          {app === 'contacts' && contacts.map(name => <Contact key={name} id={name} />)}
          {app === 'map' && <><p>Current GPS</p><p>{coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}</p><p>{points.length} cached Street View references</p>{error && <p role="alert">{error}</p>}{panorama && <a href={`https://www.google.com/maps/@?api=1&map_action=pano&pano=${encodeURIComponent(panorama.pano_id)}`} target="_blank" rel="noopener noreferrer">Open nearest Street View ↗</a>}</>}
          {app === 'quests' && (mission ? <><h3>{mission.title}</h3>{mission.objectives.map(objective => <p key={objective.id}>{objective.completed ? '✓' : '○'} {objective.text}</p>)}</> : <p>No active mission.</p>)}
          {app === 'gallery' && references.map(name => <figure key={name}><img loading="lazy" src={`/local-assets/background/${name}.png`} alt={name.replace(/_/g, ' ')} /><figcaption>{name.replace(/_/g, ' ')}</figcaption></figure>)}
        </main>
        <button className="phone-home" onClick={() => setApp('home')}>Home</button>
      </section>
    </div>}
  </>;
}
