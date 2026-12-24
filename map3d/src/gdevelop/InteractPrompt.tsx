import { useEffect, useState } from "react";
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

  if (!prompt) return null;

  return (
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
  );
}
