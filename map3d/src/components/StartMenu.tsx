import { useSettingsStore, type FpsLimit } from "@/state/settingsStore";
import { useCarStore } from "@/state/carStore";
import type { GameMode } from "@/state/gameMode";
import { hasLocalSave } from "@/game/saveGame";

type Props = {
  onPlay: (mode: GameMode) => void;
};

/**
 * VC Web–style launcher shell: PLAY / SAVE / MOD + FPS LIMIT spinner.
 */
export function StartMenu({ onPlay }: Props) {
  const fpsLimit = useSettingsStore((s) => s.fpsLimit);
  const setFpsLimit = useSettingsStore((s) => s.setFpsLimit);
  const setSaveManagerOpen = useSettingsStore((s) => s.setSaveManagerOpen);
  const setIsCharacterSelectOpen = useCarStore((s) => s.setIsCharacterSelectOpen);

  const menuBtn = (label: string, onClick: () => void) => (
    <button
      type="button"
      onClick={onClick}
      style={{
        width: "100%",
        padding: "14px 18px",
        borderRadius: 8,
        border: "1px solid #4b5563",
        background: "linear-gradient(180deg, #2d3340 0%, #1f2430 100%)",
        color: "#f3f4f6",
        fontWeight: 800,
        fontSize: 15,
        fontFamily: "monospace",
        letterSpacing: 1,
        cursor: "pointer",
      }}
    >
      {label}
    </button>
  );

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 70,
        background: "radial-gradient(ellipse at 40% 20%, #1e293b 0%, #0b0f19 55%, #020617 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "auto",
        fontFamily: "monospace",
      }}
    >
      <div
        style={{
          width: "min(380px, 90vw)",
          border: "1px solid #6b7280",
          borderRadius: 10,
          background: "#15181f",
          padding: "28px 24px 22px",
          boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
        }}
      >
        <h1
          style={{
            margin: "0 0 6px",
            textAlign: "center",
            fontSize: 28,
            letterSpacing: 1,
            color: "#f8fafc",
          }}
        >
          GTA Padmanabhanagar
        </h1>
        <p style={{ margin: "0 0 20px", textAlign: "center", fontSize: 12, color: "#94a3b8" }}>
          Chapter 2: Padmanabhanagar · Continuing the Benglooru Storyline</p>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {menuBtn(hasLocalSave() ? "CONTINUE STORY" : "STORY MODE", () => onPlay("story"))}
          {menuBtn("FREE ROAM", () => onPlay("roam"))}
          {menuBtn("SAVE MANAGER", () => setSaveManagerOpen(true))}
          {menuBtn("CHARACTER / MODS", () => setIsCharacterSelectOpen(true))}
        </div>

        <label
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: 18,
            padding: "10px 12px",
            borderRadius: 8,
            border: "1px solid #374151",
            background: "#0f1218",
            color: "#cbd5e1",
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          <span>FPS LIMIT:</span>
          <input
            type="number"
            min={0}
            max={120}
            step={30}
            value={fpsLimit}
            onChange={(e) => {
              const n = Number(e.target.value);
              const allowed: FpsLimit[] = [0, 30, 60];
              const nearest = allowed.reduce((a, b) =>
                Math.abs(b - n) < Math.abs(a - n) ? b : a
              );
              setFpsLimit(nearest);
            }}
            style={{
              width: 72,
              padding: "6px 8px",
              borderRadius: 4,
              border: "1px solid #4b5563",
              background: "#1f2937",
              color: "#fbbf24",
              fontFamily: "monospace",
              fontWeight: 800,
              textAlign: "center",
            }}
          />
        </label>
        <p style={{ margin: "8px 0 0", fontSize: 10, color: "#64748b", textAlign: "center" }}>
          0 = unlocked · 30 = stable physics (VC tip)
        </p>
      </div>
    </div>
  );
}

export function ClickToStart({ onStart }: { onStart: () => void }) {
  return (
    <div
      onClick={onStart}
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 65,
        background: "rgba(0,0,0,0.55)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        pointerEvents: "auto",
        fontFamily: "monospace",
      }}
    >
      <h1
        style={{
          margin: 0,
          color: "#f8fafc",
          fontSize: 28,
          letterSpacing: 2,
          textShadow: "0 2px 16px rgba(0,0,0,0.8)",
        }}
      >
        CLICK ANYWHERE TO START
      </h1>
    </div>
  );
}
