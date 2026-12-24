import { useEffect, useRef, useState, type ReactNode } from "react";
import { Download, Upload, X, RefreshCw, Trash2 } from "lucide-react";
import {
  SAVE_SLOT_COUNT,
  applySave,
  deleteSlot,
  downloadSaveFile,
  loadSlots,
  makeHundredPercentSave,
  parseUploadedSave,
  saveToSlot,
  setActiveSlot,
  wipeAllSlots,
  type GameSave,
  type SlotMap,
} from "@/game/saveGame";
import { useSettingsStore } from "@/state/settingsStore";

export function SaveManager() {
  const open = useSettingsStore((s) => s.saveManagerOpen);
  const setOpen = useSettingsStore((s) => s.setSaveManagerOpen);
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadSlotRef = useRef<number>(1);
  const [msg, setMsg] = useState<string | null>(null);
  const [slots, setSlots] = useState<SlotMap>(() => loadSlots());
  useEffect(()=>{setMsg(null);if(open && document.pointerLockElement)document.exitPointerLock();},[open]);

  if (!open) return null;

  const flash = (text: string) => {
    setMsg(text);
    // Keep the result readable until the next action or reopening the dialog.
  };

  const refresh = () => {
    setSlots(loadSlots());
    flash("Slots refreshed");
  };

  const onWipe = () => {
    if (!confirm("Wipe all save slots? This cannot be undone.")) return;
    wipeAllSlots();
    setSlots(loadSlots());
    flash("Database wiped");
  };

  const onSaveSlot = (slot: number) => {
    const save = saveToSlot(slot);
    setSlots(loadSlots());
    flash(`Saved to SLOT ${slot}`);
    void save;
  };

  const onLoadSlot = (slot: number) => {
    const save = loadSlots()[slot];
    if (!save) {
      flash(`SLOT ${slot} is empty`);
      return;
    }
    setActiveSlot(slot);
    const result = applySave(save);
    if (result.ok === false) flash(result.error);
    else flash(`Loaded SLOT ${slot}`);
  };

  const onDownload = (slot: number) => {
    const save = loadSlots()[slot];
    if (!save) {
      flash(`SLOT ${slot} is empty`);
      return;
    }
    downloadSaveFile(save, slot);
    flash("Download started");
  };

  const onDelete = (slot: number) => {
    deleteSlot(slot);
    setSlots(loadSlots());
    flash(`Deleted SLOT ${slot}`);
  };

  const onSet100 = (slot: number) => {
    const save = makeHundredPercentSave();
    saveToSlot(slot, save);
    applySave(save);
    setSlots(loadSlots());
    flash(`SLOT ${slot} → 100%`);
  };

  const onUpload = async (file: File) => {
    try {
      const save = await parseUploadedSave(file);
      const slot = uploadSlotRef.current;
      saveToSlot(slot, save);
      applySave(save);
      setSlots(loadSlots());
      flash(`Uploaded into SLOT ${slot}`);
    } catch {
      flash("Could not read save file");
    }
  };

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 80,
        background: "rgba(0,0,0,0.72)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "auto",
      }}
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-label="Save Manager"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(560px, 94vw)",
          maxHeight: "88vh",
          overflow: "auto",
          background: "#1a1d24",
          border: "1px solid #4b5563",
          borderRadius: 8,
          padding: 20,
          color: "#e5e7eb",
          fontFamily: "monospace",
          boxShadow: "0 20px 50px rgba(0,0,0,0.6)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <h2 style={{ margin: 0, fontSize: 18, letterSpacing: 1 }}>Save Manager</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            style={{ background: "transparent", border: "none", color: "#9ca3af", cursor: "pointer" }}
          >
            <X size={18} />
          </button>
        </div>

        <p style={{ margin: "0 0 14px", fontSize: 12, color: "#9ca3af", lineHeight: 1.5 }}>
          Manage {SAVE_SLOT_COUNT} save slots. Download backups, upload JSON saves, or use{" "}
          <b style={{ color: "#fbbf24" }}>SET 100%</b> to unlock max cash / completed story feel — same idea as VC Web.
        </p>

        <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
          <TopBtn label="BACK" onClick={() => setOpen(false)} />
          <TopBtn label="REFRESH" onClick={refresh} icon={<RefreshCw size={14} />} />
          <TopBtn label="WIPE DATABASE" onClick={onWipe} danger icon={<Trash2 size={14} />} />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {Array.from({ length: SAVE_SLOT_COUNT }, (_, i) => i + 1).map((slot) => {
            const save = slots[slot];
            return (
              <div
                key={slot}
                style={{
                  border: "1px solid #374151",
                  borderRadius: 6,
                  padding: "10px 12px",
                  background: "#111827",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, gap: 8 }}>
                  <div style={{ fontWeight: 800, fontSize: 13 }}>SLOT {slot}</div>
                  <div style={{ fontSize: 11, color: "#6b7280", textAlign: "right" }}>
                    {save
                      ? `${new Date(save.savedAt).toLocaleString()} · ₹${save.player.cash.toLocaleString()} · HP ${save.player.health}`
                      : "Empty"}
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <SlotBtn
                    label="SAVE"
                    color="#22c55e"
                    onClick={() => onSaveSlot(slot)}
                  />
                  <SlotBtn
                    label="LOAD"
                    color="#38bdf8"
                    onClick={() => onLoadSlot(slot)}
                    disabled={!save}
                  />
                  <SlotBtn
                    label="UPLOAD"
                    color="#a855f7"
                    onClick={() => {
                      uploadSlotRef.current = slot;
                      fileRef.current?.click();
                    }}
                    icon={<Upload size={12} />}
                  />
                  <SlotBtn label="SET 100%" color="#fbbf24" onClick={() => onSet100(slot)} />
                  <SlotBtn
                    label="DOWNLOAD"
                    color="#94a3b8"
                    onClick={() => onDownload(slot)}
                    disabled={!save}
                    icon={<Download size={12} />}
                  />
                  <SlotBtn
                    label="DELETE"
                    color="#ef4444"
                    onClick={() => onDelete(slot)}
                    disabled={!save}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          style={{ display: "none" }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUpload(f);
            e.target.value = "";
          }}
        />

        {msg && (
          <div style={{ marginTop: 12, fontSize: 12, color: "#fbbf24", textAlign: "center" }}>{msg}</div>
        )}
      </div>
    </div>
  );
}

function TopBtn({
  label,
  onClick,
  danger,
  icon,
}: {
  label: string;
  onClick: () => void;
  danger?: boolean;
  icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "8px 12px",
        borderRadius: 6,
        border: danger ? "1px solid #ef4444" : "1px solid #4b5563",
        background: danger ? "rgba(239,68,68,0.15)" : "#2a2f3a",
        color: danger ? "#fca5a5" : "#e5e7eb",
        fontWeight: 800,
        fontSize: 12,
        fontFamily: "monospace",
        cursor: "pointer",
      }}
    >
      {icon}
      {label}
    </button>
  );
}

function SlotBtn({
  label,
  onClick,
  color,
  disabled,
  icon,
}: {
  label: string;
  onClick: () => void;
  color: string;
  disabled?: boolean;
  icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        padding: "6px 10px",
        borderRadius: 4,
        border: `1px solid ${disabled ? "#374151" : color}`,
        background: disabled ? "#1f2937" : `${color}22`,
        color: disabled ? "#4b5563" : color,
        fontWeight: 800,
        fontSize: 11,
        fontFamily: "monospace",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.55 : 1,
      }}
    >
      {icon}
      {label}
    </button>
  );
}
