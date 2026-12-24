import { useEffect, useRef } from "react";
import { useCarStore } from "@/state/carStore";
import { useGDevelopStore, snapshotFromCarStore } from "./gdevelopStore";
import {
  PNAGAR_BRIDGE_VERSION,
  isIslandMessage,
  type HostToIslandMessage,
  type PNagarExitResult,
} from "./protocol";

/**
 * Fullscreen iframe host for GDevelop GDJS exports or lightweight island HTML.
 * Speaks the pnagar:* postMessage protocol.
 */
export function GDevelopHost() {
  const session = useGDevelopStore((s) => s.session);
  const closeSession = useGDevelopStore((s) => s.closeSession);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const cash = useCarStore((s) => s.cash);
  const health = useCarStore((s) => s.health);
  const wantedStars = useCarStore((s) => s.wantedStars);
  const characterId = useCarStore((s) => s.characterId);

  const applyResult = (result: PNagarExitResult) => {
    const car = useCarStore.getState();
    if (typeof result.setCash === "number") car.setCash(result.setCash);
    else if (typeof result.cashDelta === "number") car.setCash(Math.max(0, car.cash + result.cashDelta));
    if (typeof result.setHealth === "number") car.setHealth(result.setHealth);
    if (typeof result.setWantedStars === "number") car.setWantedStars(result.setWantedStars);
    if (result.toast && typeof console !== "undefined") {
      console.info("[gdevelop]", result.toast);
    }
    (window as any).__GTA_GD_LAST__ = result;
  };

  useEffect(() => {
    if (!session) return;

    const onMessage = (ev: MessageEvent) => {
      if (!isIslandMessage(ev.data)) return;
      const msg = ev.data;
      if ("sessionId" in msg && msg.sessionId !== session.sessionId) return;

      if (msg.type === "pnagar:ready") {
        const init: HostToIslandMessage = {
          type: "pnagar:init",
          version: PNAGAR_BRIDGE_VERSION,
          sessionId: session.sessionId,
          sceneId: session.sceneId,
          state: snapshotFromCarStore({ cash, health, wantedStars, characterId }),
        };
        iframeRef.current?.contentWindow?.postMessage(init, "*");
        return;
      }
      if (msg.type === "pnagar:toast") {
        console.info("[gdevelop]", msg.message);
        return;
      }
      if (msg.type === "pnagar:exit") {
        applyResult(msg.result || {});
        closeSession(msg.result);
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.sessionId, cash, health, wantedStars, characterId]);

  useEffect(() => {
    if (!session) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeSession({ toast: "Exited (Esc)" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [session, closeSession]);

  if (!session) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 12000,
        background: "#0b0b0c",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          height: 40,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 12px",
          background: "linear-gradient(90deg,#1c1917,#292524)",
          color: "#fef3c7",
          fontFamily: "system-ui, sans-serif",
          fontSize: 13,
          borderBottom: "1px solid #44403c",
        }}
      >
        <span>
          GDevelop · <strong>{session.title}</strong>
        </span>
        <button
          type="button"
          onClick={() => closeSession({ toast: "Exited" })}
          style={{
            background: "#44403c",
            color: "#fafaf9",
            border: "none",
            borderRadius: 6,
            padding: "6px 10px",
            cursor: "pointer",
          }}
        >
          Exit (Esc)
        </button>
      </div>
      <iframe
        ref={iframeRef}
        title={session.title}
        src={`${session.entryUrl}${session.entryUrl.includes("?") ? "&" : "?"}sessionId=${encodeURIComponent(session.sessionId)}&sceneId=${encodeURIComponent(session.sceneId)}`}
        style={{ flex: 1, border: "none", width: "100%", background: "#111" }}
        allow="gamepad; autoplay"
      />
    </div>
  );
}
