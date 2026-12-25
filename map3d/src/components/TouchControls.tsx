import { useEffect, useRef } from "react";
import { setVirtualAxis, setVirtualButton } from "@/game/input";

/**
 * On-screen GTA VC–style touch pad: left stick + action buttons.
 */
export function TouchControls() {
  const stickRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const activeTouch = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      setVirtualAxis(0, 0);
      setVirtualButton("sprint", false);
      setVirtualButton("jump", false);
      setVirtualButton("interact", false);
      setVirtualButton("punch", false);
      setVirtualButton("brake", false);
    };
  }, []);

  const onStickStart = (e: React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const t = e.changedTouches[0];
    activeTouch.current = t.identifier;
    moveStick(t.clientX, t.clientY);
  };

  const onStickMove = (e: React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === activeTouch.current) {
        moveStick(t.clientX, t.clientY);
        break;
      }
    }
  };

  const onStickEnd = (e: React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === activeTouch.current) {
        activeTouch.current = null;
        setVirtualAxis(0, 0);
        if (knobRef.current) {
          knobRef.current.style.transform = "translate(-50%, -50%)";
        }
        break;
      }
    }
  };

  const moveStick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    const knob = knobRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = (clientX - cx) / (rect.width / 2);
    let dy = (clientY - cy) / (rect.height / 2);
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      dx /= mag;
      dy /= mag;
    }
    setVirtualAxis(dx, -dy); // forward = up on stick
    if (knob) {
      knob.style.transform = `translate(calc(-50% + ${dx * 36}px), calc(-50% + ${dy * 36}px))`;
    }
  };

  const btn = (
    label: string,
    key: "sprint" | "jump" | "interact" | "more" | "punch" | "brake",
    color: string
  ) => (
    <button
      type="button"
      aria-label={label}
      onTouchStart={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setVirtualButton(key, true);
      }}
      onTouchEnd={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setVirtualButton(key, false);
      }}
      onTouchCancel={() => setVirtualButton(key, false)}
      style={{
        width: 56,
        height: 56,
        borderRadius: "50%",
        border: `2px solid ${color}`,
        background: "rgba(15,23,42,0.75)",
        color,
        fontWeight: 800,
        fontSize: 11,
        fontFamily: "monospace",
        touchAction: "none",
        userSelect: "none",
        WebkitUserSelect: "none",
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
        zIndex: 25,
        pointerEvents: "none",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-end",
        padding: "0 28px 64px",
      }}
    >
      <div
        ref={stickRef}
        onTouchStart={onStickStart}
        onTouchMove={onStickMove}
        onTouchEnd={onStickEnd}
        onTouchCancel={onStickEnd}
        style={{
          width: 120,
          height: 120,
          borderRadius: "50%",
          border: "2px solid rgba(148,163,184,0.7)",
          background: "rgba(15,23,42,0.55)",
          position: "relative",
          pointerEvents: "auto",
          touchAction: "none",
        }}
      >
        <div
          ref={knobRef}
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: 48,
            height: 48,
            borderRadius: "50%",
            background: "rgba(56,189,248,0.85)",
            transform: "translate(-50%, -50%)",
            pointerEvents: "none",
          }}
        />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 12,
          pointerEvents: "auto",
        }}
      >
        {btn("SPRINT", "sprint", "#38bdf8")}
        {btn("JUMP", "jump", "#fbbf24")}
        {btn("USE", "interact", "#f59e0b")}
        {btn("HIT", "punch", "#f43f5e")}
        {btn("MORE", "more", "#a3e635")}
      </div>
    </div>
  );
}
