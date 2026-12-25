import React, { useEffect, useState, useRef } from "react";
import { useCarStore } from "@/state/carStore";
import { useSettingsStore } from "@/state/settingsStore";
import { useFrozen } from "@/ui/shell/shellStore";

const RADIO_STATIONS = [
  { id: "off", name: "Radio Off", tracks: [] as string[] },
  { id: "bengaluru_beats", name: "Bengaluru Beats", tracks: ["/audio/radio_kannada_1.wav", "/audio/radio_kannada_1.mp3"] },
  { id: "synthwave", name: "Synthwave", tracks: ["/audio/radio_synthwave_1.wav", "/audio/radio_synthwave_1.mp3"] },
  { id: "lofi", name: "Traffic Lofi", tracks: ["/audio/radio_lofi_1.wav", "/audio/radio_lofi_1.mp3"] },
];

/** Skip playback when files are missing / 0-byte (avoids HTTP 416 spam). */
async function canPlay(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: "HEAD", cache: "force-cache" });
    if (!res.ok) return false;
    const len = Number(res.headers.get("content-length") || "0");
    return len > 100;
  } catch {
    return false;
  }
}

export function AudioSystem() {
  const isInVehicle = useCarStore((s) => s.isInVehicle);
  const [stationIndex, setStationIndex] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [showUI, setShowUI] = useState(false);
  const uiTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioOk = useRef<Record<string, boolean>>({});

  const volume = useSettingsStore((s) => s.radioVolume), frozen = useFrozen();
  useEffect(() => { const a = audioRef.current; if (!a) return; a.volume = (volume / 100) * 0.6; if (frozen) a.pause(); else if (isInVehicle && RADIO_STATIONS[stationIndex].id !== "off" && a.src) a.play().catch(() => {}); }, [volume, frozen, isInVehicle, stationIndex]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isInVehicle || e.code !== "KeyR") return;
      const next = (stationIndex + 1) % RADIO_STATIONS.length;
      setStationIndex(next);
      setShowUI(true);
      if (uiTimeout.current) clearTimeout(uiTimeout.current);
      uiTimeout.current = setTimeout(() => setShowUI(false), 2500);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isInVehicle, stationIndex]);

  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.loop = true;
      audioRef.current.volume = (useSettingsStore.getState().radioVolume / 100) * 0.6;
    }
    const station = RADIO_STATIONS[stationIndex];
    if (station.id === "off" || !isInVehicle) {
      audioRef.current.pause();
      return;
    }
    const tracks = station.tracks;
    if (!tracks.length) return;

    (async () => {
      let playable: string | null = null;
      for (const t of tracks) {
        if (audioOk.current[t] === undefined) {
          audioOk.current[t] = await canPlay(t);
        }
        if (audioOk.current[t]) {
          playable = t;
          break;
        }
      }
      if (!playable || !audioRef.current) return;
      audioRef.current.src = playable;
      audioRef.current.play().catch(() => {});
    })();
  }, [stationIndex, isInVehicle]);

  return showUI ? (
    <div
      style={{
        position: "absolute",
        top: 72,
        left: "50%",
        transform: "translateX(-50%)",
        background: "#1f0d22d9",
        color: "#fff4e2",
        padding: "8px 16px",
        borderRadius: 6,
        fontFamily: "Bahnschrift, system-ui, sans-serif",
        fontSize: 18,
        zIndex: 50,
        pointerEvents: "none",
      }}
    >
      Radio: {RADIO_STATIONS[stationIndex].name}
    </div>
  ) : null;
}

export default AudioSystem;
