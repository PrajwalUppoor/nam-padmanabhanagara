import { useEffect, useState } from "react";
import { useCaption } from "@/we4/doings";
import { useGDevelopStore } from "./gdevelopStore";

/** Shows craft / GDevelop F-prompt when near an interaction zone. */
export function InteractPrompt() {
  const [prompt, setPrompt] = useState<string | null>(null);
  const gdOpen = useGDevelopStore((s) => Boolean(s.session));

  useEffect(() => {
    const id = window.setInterval(() => {
      if (gdOpen) {
        setPrompt(null);
        return;
      }
      const near = (window as any).__GTA_NEAR_INTERACT__;
      setPrompt(near?.prompt ? String(near.prompt) : null);
    }, 120);
    return () => window.clearInterval(id);
  }, [gdOpen]);

  const said = useCaption((s) => s.text);
  return (<>
    {said && <div style={{ position: "fixed", bottom: "9%", left: "50%", transform: "translateX(-50%)", zIndex: 50, maxWidth: "min(720px, 86vw)", textAlign: "center", color: "#f7ead0", font: "500 19px Georgia, serif", textShadow: "0 2px 6px #000, 0 0 2px #000", pointerEvents: "none" }}>{said}</div>}
    {prompt && (
    <div
      style={{
        position: "fixed",
        bottom: "18%",
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 50,
        padding: "10px 18px",
        borderRadius: 8,
        background: "rgba(28, 25, 23, 0.88)",
        color: "#fef3c7",
        fontFamily: "system-ui, sans-serif",
        fontSize: 15,
        letterSpacing: 0.02,
        border: "1px solid #78716c",
        pointerEvents: "none",
      }}
    >
      {prompt}
    </div>
    )}
  </>);
}
