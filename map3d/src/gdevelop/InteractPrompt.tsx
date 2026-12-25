import { useEffect, useState } from "react";
import { closeUp, useCaption } from "@/we4/doings";
import { useGDevelopStore } from "./gdevelopStore";

/** Shows craft / GDevelop F-prompt when near an interaction zone. */
export function InteractPrompt() {
  const [prompt, setPrompt] = useState<string | null>(null), [more, setMore] = useState<string | null>(null);
  const gdOpen = useGDevelopStore((s) => Boolean(s.session));

  useEffect(() => {
    const id = window.setInterval(() => {
      if (gdOpen || performance.now() < closeUp.until) {
        setPrompt(null);
        return;
      }
      const near = (window as any).__GTA_NEAR_INTERACT__;
      setPrompt(near?.prompt ? String(near.prompt).replace(/^\[F\] /, "") : null); setMore(near?.more ?? null);
    }, 120);
    return () => window.clearInterval(id);
  }, [gdOpen]);

  const said = useCaption((s) => s.text);
  return (<>
    {said && <div style={{ position: "fixed", bottom: "9%", left: "50%", transform: "translateX(-50%)", zIndex: 50, maxWidth: "min(720px, 86vw)", textAlign: "center", color: "#f7ead0", font: "400 22px Bahnschrift, 'Nirmala UI', system-ui, sans-serif", textShadow: "0 2px 6px #000, 0 0 2px #000", pointerEvents: "none" }}>{said}</div>}
    {prompt && <div className="hud"><div className="ask"><kbd>Enter</kbd>{prompt}{more && <><kbd style={{ marginLeft: 14 }}>Tab</kbd>{more}</>}</div></div>}
  </>);
}
