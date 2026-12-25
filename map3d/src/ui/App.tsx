import FilmLook from "@/we4/FilmLook";
import { useEffect, useState, useRef } from "react";
import { Space } from "../three/Space";
import { loadMapData } from "../game/loadMap";
import { NeighborhoodInfo } from "../components/NeighborhoodInfo";
import { GamePhone } from "../components/GamePhone";
import { Loader2, Play, Hammer, Download, Save, Plus, Heart, DollarSign, Star, Car, Gauge, Crosshair, Package, Navigation, AlertTriangle, Layers, Car as CarIcon, Moon, Loader, Maximize2, Minimize2, FolderOpen, Smartphone } from "lucide-react";
import { useActionStore } from "@/state/exportStore";
import { useCarStore } from "@/state/carStore";
import { ensurePnagarManifest } from "@/game/pnagarTextures";
import { CheatConsole } from "../components/CheatConsole";
import { AssetStreamingDashboard } from "@/components/AssetStreamingDashboard";
import MissionUI from "@/components/MissionUI";
import AudioSystem from "@/components/AudioSystem";
import { AdminGameEngine } from "@/components/AdminGameEngine";
import { WeatherWidget } from "@/components/WeatherWidget";
import { CharacterSelect } from "@/components/CharacterSelect";
import { SaveManager } from "@/components/SaveManager";
import { TouchControls } from "@/components/TouchControls";
import { StartMenu, ClickToStart } from "@/components/StartMenu";
import { GDevelopHost } from "@/gdevelop/GDevelopHost";
import { InteractPrompt } from "@/gdevelop/InteractPrompt";
import { useAdminStore } from "@/state/adminStore";
import { useMissionStore } from "@/state/missionStore";
import { useSettingsStore, type FpsLimit } from "@/state/settingsStore";
import { STARTER_MISSIONS } from "@/game/missions";
import { isDevMode } from "@/state/devMode";

const DEV_TOOLS = isDevMode();
import { useGameMode, type GameMode } from "@/state/gameMode";
import { applySave, hasLocalSave, loadFromLocalStorage, saveToLocalStorage } from "@/game/saveGame";

// Circular mini-map rendering OSM tiles + road overlay + mission blip
function MiniMap({ roads = [], playerPos, mapTiles = [], missionTarget = null }: any) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tileImagesRef = useRef<Record<string, HTMLImageElement>>({});
  const [pulse, setPulse] = useState(0);

  // Pre-load tile images once
  useEffect(() => {
    if (!mapTiles || mapTiles.length === 0) return;
    mapTiles.forEach((tile: any) => {
      const key = `${tile.tile_x}_${tile.tile_y}`;
      if (!tileImagesRef.current[key]) {
        const img = new Image();
        img.src = tile.base64_data;
        tileImagesRef.current[key] = img;
      }
    });
  }, [mapTiles]);

  useEffect(() => {
    if (!missionTarget) return;
    const id = window.setInterval(() => setPulse((p) => (p + 1) % 1000), 120);
    return () => clearInterval(id);
  }, [missionTarget]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const size = 180;

    // Background
    ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
    ctx.fillRect(0, 0, size, size);

    // Clip to circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(size/2, size/2, size/2 - 4, 0, Math.PI * 2);
    ctx.clip();

    // Try rendering real tiles first
    const hasTiles = mapTiles && mapTiles.length > 0;
    if (hasTiles) {
      const zoom = 16;
      const n = Math.pow(2, zoom);
      const latRad = (playerPos.lat * Math.PI) / 180;
      const tileXf = ((playerPos.lng + 180) / 360) * n;
      const tileYf = (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n;
      const tileXi = Math.floor(tileXf);
      const tileYi = Math.floor(tileYf);
      const fracX = tileXf - tileXi;
      const fracY = tileYf - tileYi;
      const tilePixel = 256;
      // Draw 3×3 grid of tiles around player
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const key = `${tileXi + dx}_${tileYi + dy}`;
          const img = tileImagesRef.current[key];
          if (img && img.complete && img.naturalWidth > 0) {
            const destX = size/2 + (dx - fracX) * tilePixel * 0.7;
            const destY = size/2 + (dy - fracY) * tilePixel * 0.7;
            ctx.drawImage(img, destX, destY, tilePixel * 0.7, tilePixel * 0.7);
          }
        }
      }
    }

    // Draw road network on top (thinner if tiles are present)
    ctx.strokeStyle = hasTiles ? "rgba(255, 80, 80, 0.6)" : "#cbd5e1";
    ctx.lineWidth = hasTiles ? 1.5 : 2.5;
    const radarScale = 9000;
    const viewDist = 0.009;

    roads.forEach((road: any) => {
      let geom = road.geometry;
      if (typeof geom === "string") {
        try { geom = JSON.parse(geom); } catch(e) { return; }
      }
      if (!geom || geom.length < 2) return;
      const isNear = geom.some((pt: any) =>
        Math.abs(pt.lat - playerPos.lat) < viewDist &&
        Math.abs(pt.lng - playerPos.lng) < viewDist
      );
      if (!isNear) return;
      ctx.beginPath();
      geom.forEach((pt: any, idx: number) => {
        const dx = (pt.lng - playerPos.lng) * radarScale;
        const dy = -(pt.lat - playerPos.lat) * radarScale;
        if (idx === 0) ctx.moveTo(size/2 + dx, size/2 + dy);
        else ctx.lineTo(size/2 + dx, size/2 + dy);
      });
      ctx.stroke();
    });

    // Mission objective blip (VC-style radar marker)
    if (missionTarget?.lat != null && missionTarget?.lng != null) {
      const bx = (missionTarget.lng - playerPos.lng) * radarScale;
      const by = -(missionTarget.lat - playerPos.lat) * radarScale;
      const clampedX = Math.max(-size / 2 + 16, Math.min(size / 2 - 16, bx));
      const clampedY = Math.max(-size / 2 + 16, Math.min(size / 2 - 16, by));
      const pulseAlpha = 0.55 + 0.45 * Math.sin(pulse / 2);
      ctx.fillStyle = `rgba(56, 189, 248, ${pulseAlpha})`;
      ctx.beginPath();
      ctx.arc(size / 2 + clampedX, size / 2 + clampedY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.restore();

    // Border ring
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(size/2, size/2, size/2 - 3, 0, Math.PI * 2);
    ctx.stroke();

    // Player arrow (always centered)
    ctx.fillStyle = "#f43f5e";
    ctx.beginPath();
    ctx.moveTo(size/2, size/2 - 9);
    ctx.lineTo(size/2 - 6, size/2 + 5);
    ctx.lineTo(size/2, size/2 + 2);
    ctx.lineTo(size/2 + 6, size/2 + 5);
    ctx.closePath();
    ctx.fill();

    // N compass indicator
    ctx.fillStyle = "#fbbf24";
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "center";
    ctx.fillText("N", size/2, 14);
  }, [roads, playerPos, mapTiles, missionTarget, pulse]);

  return (
    <canvas
      className="game-minimap"
      ref={canvasRef}
      width={180}
      height={180}
      style={{
        borderRadius: "50%",
        border: "3px solid #1e293b",
        boxShadow: "0 6px 20px rgba(0,0,0,0.6)"
      }}
    />
  );
}

function App() {
  const [mapData, setMapData] = useState<any>({ buildings: [], roads: [], vegetation: [], gameObjects: [], places: [], elevation: [], trafficInfra: [], landUse: [], mapTiles: [], npcSpawns: [] });
  const [loading, setLoading] = useState(true);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mode, setMode] = useState<"play" | "creator">("play");
  const [selectedElement, setSelectedElement] = useState<any>(null);
  const [spawnPalette, setSpawnPalette] = useState<string | null>(null);
  /** VC-style shell: menu → click-to-start → playing */
  const [shellPhase, setShellPhase] = useState<"menu" | "clickstart" | "playing">("menu");

  // Dynamic game stats from Zustand store
  const playerPos = useCarStore((state) => state.playerCoords);
  const health = useCarStore((state) => state.health);
  const wantedStars = useCarStore((state) => state.wantedStars);
  const cash = useCarStore((state) => state.cash);
  const isInVehicle = useCarStore((state) => state.isInVehicle);
  const vehicleType = useCarStore((state) => state.vehicleType);
  const vehicleSpeed = useCarStore((state) => state.vehicleSpeed);
  const pointerLocked = useCarStore((state) => state.pointerLocked);

  const nearbyVehicleId = useCarStore((state) => state.nearbyVehicleId);

  const setAction = useActionStore((state) => state.setAction);

  const setIsCharacterSelectOpen = useCarStore((state) => state.setIsCharacterSelectOpen);
  const setIsAdminOpen = useAdminStore((state) => state.setIsAdminOpen);
  const fetchAdminConfig = useAdminStore((state) => state.fetchAdminConfig);
  const startMission = useMissionStore((state) => state.startMission);
  const activeMission = useMissionStore((state) => state.activeMission);
  const fpsLimit = useSettingsStore((s) => s.fpsLimit);
  const setFpsLimit = useSettingsStore((s) => s.setFpsLimit);
  const immersiveHud = useSettingsStore((s) => s.immersiveHud);
  const showTouchControls = useSettingsStore((s) => s.showTouchControls);
  const setShowTouchControls = useSettingsStore((s) => s.setShowTouchControls);
  const setSaveManagerOpen = useSettingsStore((s) => s.setSaveManagerOpen);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [hwWarnDismissed, setHwWarnDismissed] = useState(() => {
    try { return localStorage.getItem("gta_pnagar_hw_warn") === "1"; } catch { return false; }
  });

  const missionTarget = (() => {
    if (!activeMission) return null;
    const obj = activeMission.objectives[activeMission.currentObjectiveIndex];
    if (!obj || obj.completed || obj.targetLat == null || obj.targetLng == null) return null;
    return { lat: obj.targetLat, lng: obj.targetLng };
  })();

  const cycleFps = () => {
    const order: FpsLimit[] = [0, 30, 60];
    const i = order.indexOf(fpsLimit);
    setFpsLimit(order[(i + 1) % order.length]);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      /* ignore */
    }
  };

  const fetchMapData = async () => {
    setLoading(true);
    setMapError(null);
    try {
      const data = await loadMapData();
      setMapData(data);
    } catch (error) {
      console.error("Error loading map data:", error);
      setMapError(error instanceof Error ? error.message : "Map data could not be loaded");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMapData();
    fetchAdminConfig();
    // Preload Padmanabhanagar baked textures before first frame
    ensurePnagarManifest();

    // Autosave every 45s while playing (active slot)
    const autosave = setInterval(() => {
      try {
        if (document.visibilityState === "visible") saveToLocalStorage();
      } catch { /* ignore */ }
    }, 45000);

    const onFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (DEV_TOOLS && e.shiftKey && (e.key === "A" || e.key === "a")) {
        setIsAdminOpen(true);
      }
      // M = cycle next mission when idle
      if ((e.key === "m" || e.key === "M") && useGameMode.getState().mode === "story" && !useMissionStore.getState().activeMission) {
        const next = STARTER_MISSIONS[Math.floor(Math.random() * STARTER_MISSIONS.length)];
        startMission({ ...next, objectives: next.objectives.map((o) => ({ ...o, completed: false })), currentObjectiveIndex: 0 });
      }
      // F11 / F10 helpers
      if (e.key === "F11") {
        e.preventDefault();
        toggleFullscreen();
      }
      if (e.key === "F6") {
        e.preventDefault();
        useSettingsStore.getState().setSaveManagerOpen(true);
      }
      if (e.key === "F7") {
        e.preventDefault();
        const order: FpsLimit[] = [0, 30, 60];
        const cur = useSettingsStore.getState().fpsLimit;
        const i = order.indexOf(cur);
        useSettingsStore.getState().setFpsLimit(order[(i + 1) % order.length]);
      }
    };
    if (import.meta.env.DEV) (window as any).__GTA_SAVE_NOW__ = () => void saveToLocalStorage();
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      clearInterval(autosave);
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("fullscreenchange", onFs);
    };
  }, []);

  // Controls are a reminder for the first ten seconds, not furniture.
  useEffect(() => {
    if (shellPhase !== "playing" || DEV_TOOLS) return;
    const timer = setTimeout(() => setShowControls(false), 10000);
    return () => clearTimeout(timer);
  }, [shellPhase]);

  // Story mode always has something to do; free roam never does.
  const ensureStoryMission = () => {
    if (useGameMode.getState().mode === "story" && !useMissionStore.getState().activeMission) {
      startMission({ ...STARTER_MISSIONS[0], objectives: STARTER_MISSIONS[0].objectives.map((o) => ({ ...o })) });
    }
  };
  const changeMode = (mode: GameMode) => { useGameMode.getState().setMode(mode); ensureStoryMission(); };

  const beginPlayFromMenu = (mode: GameMode) => {
    const existing = loadFromLocalStorage();
    if (existing) applySave(existing);
    useGameMode.getState().setMode(mode);
    // Free roam opens outside SLV, in the middle of the neighbourhood, unless a save already put you somewhere.
    const at = useCarStore.getState().playerCoords;
    if (mode === "roam" && Math.hypot(at.lat - 12.92148, at.lng - 77.56005) < 0.0002) useCarStore.getState().teleportTo({ lat: 12.9181, lng: 77.55738 });
    setShellPhase("clickstart");
  };

  const confirmClickStart = () => {
    setShellPhase("playing");
    ensureStoryMission();
  };

  const handleSelect = (id: string, type: string) => {
    if (mode !== "creator") return;
    
    if (type === "building") {
      const bld = mapData.buildings.find((b: any) => b.id === id);
      if (bld) {
        setSelectedElement({ ...bld, type: "building" });
      }
    }
  };

  const handleSaveBuilding = async () => {
    if (!selectedElement) return;
    try {
      const response = await fetch("/api/buildings/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedElement.id,
          name: selectedElement.name,
          height: parseFloat(selectedElement.height) || 10,
          color: selectedElement.color
        })
      });
      if (response.ok) {
        setMapData((prev: any) => ({
          ...prev,
          buildings: prev.buildings.map((b: any) =>
            b.id === selectedElement.id
              ? { ...b, name: selectedElement.name, height: selectedElement.height, color: selectedElement.color }
              : b
          )
        }));
        alert("Building updated successfully!");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSpawnAtCoords = async (lat: number, lng: number) => {
    if (!spawnPalette) return;
    const newId = `${spawnPalette}_${Date.now()}`;
    const newObj = {
      id: newId,
      object_type: spawnPalette === "player" ? "player_spawn" : "vehicle_spawn",
      lat,
      lng,
      rotation: 0,
      model_name: spawnPalette,
      properties: {}
    };

    try {
      const response = await fetch("/api/objects/spawn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newObj)
      });
      if (response.ok) {
        setMapData((prev: any) => ({
          ...prev,
          gameObjects: [...prev.gameObjects, newObj]
        }));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const triggerExport = () => {
    setAction(true);
  };

  if (loading) {
    return (
      <div style={{
        height: "100vh",
        width: "100vw",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "radial-gradient(ellipse at 30% 20%, #1e293b 0%, #0b0f19 55%, #020617 100%)",
        color: "#ffffff",
        fontFamily: "monospace"
      }}>
        <Loader2 style={{ width: 48, height: 48, animation: "spin 1.5s linear infinite", marginBottom: 16, color: "#38bdf8" }} />
        <h2 style={{ fontWeight: 800, fontSize: 22, letterSpacing: 1, margin: 0 }}>GTA PADMANABHANAGAR</h2>
        <p style={{ color: "#94a3b8", fontSize: 13, marginTop: 10 }}>Streaming city cache · no large install</p>
        <p style={{ color: "#64748b", fontSize: 11, marginTop: 6 }}>
          {hasLocalSave() ? "Local save detected — progress will restore" : "Tip: F6 Save · F7 FPS · Fullscreen for mobile"}
        </p>
        <style>{`
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  if (mapError) return (
    <main style={{ padding: 32, background: "#0b0f19", color: "white", minHeight: "100vh" }}>
      <h1>City data could not be loaded</h1>
      <p>{mapError}</p>
      <button onClick={fetchMapData}>Retry loading city</button>
    </main>
  );

  return (
    <div style={{
      height: "100vh",
      width: "100vw",
      position: "relative",
      fontFamily: "monospace",
      overflow: "hidden",
      backgroundColor: "#000"
    }}>
      {/* 3D Map Viewport */}
      <div style={{ width: "100%", height: "100%", position: "absolute", zIndex: 1 }}>
        <Space
          mapData={mapData}
          mode={mode}
          selectedId={selectedElement?.id}
          onSelect={handleSelect}
          spawnPalette={spawnPalette}
          onSpawnAtCoords={handleSpawnAtCoords}
        />
      </div>

      {/* WASTED Overlay */}
      {health === 0 && (
        <div style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100vw",
          height: "100vh",
          backgroundColor: "rgba(10, 10, 10, 0.85)",
          color: "#b91c1c",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 9999,
          pointerEvents: "auto",
          fontFamily: "'Times New Roman', Times, serif, sans-serif",
        }}>
          <h1 style={{
            fontSize: "96px",
            fontWeight: "bold",
            letterSpacing: "12px",
            textShadow: "0px 0px 30px rgba(185, 28, 28, 0.6)",
            margin: 0,
            fontStyle: "italic",
          }}>
            WASTED
          </h1>
          <p style={{
            color: "#e2e8f0",
            fontSize: "20px",
            fontFamily: "monospace",
            marginTop: 16,
            letterSpacing: "2px",
          }}>
            Hospitalized. Fee: ₹5,000 deducted.
          </p>
        </div>
      )}

      {/* GUI HUD Layer — hidden during VC-style launcher */}
      {shellPhase === "playing" && (
      <div style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        zIndex: 2,
        pointerEvents: "none",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between"
      }}>
        {/* Top Header / Mode Switch bar */}
        {DEV_TOOLS && <div className="game-toolbar" style={{
          pointerEvents: "auto",
          background: "linear-gradient(to bottom, rgba(15, 23, 42, 0.95), rgba(15, 23, 42, 0.8))",
          backdropFilter: "blur(8px)",
          borderBottom: "2px solid #1e293b",
          padding: "10px 24px",
          display: immersiveHud && pointerLocked && mode === "play" ? "none" : "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}>
          <div>
            <h1 style={{ color: "#f8fafc", fontSize: 22, fontWeight: 900, margin: 0, letterSpacing: 1 }}>
              GTA: PADMANABHANAGAR
            </h1>
          </div>

          <div style={{ display: "flex", gap: 12 }}>
            <button
              onClick={() => { setMode("play"); setSelectedElement(null); setSpawnPalette(null); }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 16px",
                borderRadius: "4px",
                border: "none",
                cursor: "pointer",
                fontWeight: "bold",
                fontSize: 14,
                fontFamily: "monospace",
                backgroundColor: mode === "play" ? "#38bdf8" : "rgba(255, 255, 255, 0.05)",
                color: mode === "play" ? "#0f172a" : "#cbd5e1"
              }}
            >
              <Play size={16} /> PLAY MODE
            </button>
            <button
              onClick={() => setMode("creator")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 16px",
                borderRadius: "4px",
                border: "none",
                cursor: "pointer",
                fontWeight: "bold",
                fontSize: 14,
                fontFamily: "monospace",
                backgroundColor: mode === "creator" ? "#38bdf8" : "rgba(255, 255, 255, 0.05)",
                color: mode === "creator" ? "#0f172a" : "#cbd5e1"
              }}
            >
              <Hammer size={16} /> CREATOR MODE
            </button>

            <button
              onClick={() => setIsCharacterSelectOpen(true)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 16px",
                borderRadius: "4px",
                border: "1px solid #a855f7",
                cursor: "pointer",
                fontWeight: "bold",
                fontSize: 14,
                fontFamily: "monospace",
                backgroundColor: "rgba(168, 85, 247, 0.15)",
                color: "#c084fc"
              }}
            >
              👤 CHARACTER
            </button>

            <button
              onClick={() => setIsAdminOpen(true)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 16px",
                borderRadius: "4px",
                border: "1px solid #38bdf8",
                cursor: "pointer",
                fontWeight: "bold",
                fontSize: 14,
                fontFamily: "monospace",
                backgroundColor: "rgba(56, 189, 248, 0.15)",
                color: "#38bdf8"
              }}
            >
              ⚙️ ADMIN GAME ENGINE
            </button>

            <button
              onClick={() => setSaveManagerOpen(true)}
              title="Save Manager (F6)"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 14px",
                borderRadius: "4px",
                border: "1px solid #22c55e",
                cursor: "pointer",
                fontWeight: "bold",
                fontSize: 13,
                fontFamily: "monospace",
                backgroundColor: "rgba(34, 197, 94, 0.15)",
                color: "#4ade80"
              }}
            >
              <FolderOpen size={16} /> SAVE
            </button>

            <button
              onClick={cycleFps}
              title="FPS limit (F7) — 30 fixes physics like VC Web"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 14px",
                borderRadius: "4px",
                border: "1px solid #f59e0b",
                cursor: "pointer",
                fontWeight: "bold",
                fontSize: 13,
                fontFamily: "monospace",
                backgroundColor: "rgba(245, 158, 11, 0.12)",
                color: "#fbbf24"
              }}
            >
              FPS {fpsLimit === 0 ? "∞" : fpsLimit}
            </button>

            <button
              onClick={() => setShowTouchControls(!showTouchControls)}
              title="Toggle on-screen touch controls"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 14px",
                borderRadius: "4px",
                border: showTouchControls ? "1px solid #38bdf8" : "1px solid #475569",
                cursor: "pointer",
                fontWeight: "bold",
                fontSize: 13,
                fontFamily: "monospace",
                backgroundColor: showTouchControls ? "rgba(56,189,248,0.15)" : "rgba(255,255,255,0.05)",
                color: showTouchControls ? "#38bdf8" : "#94a3b8"
              }}
            >
              <Smartphone size={16} /> TOUCH
            </button>

            <button
              onClick={toggleFullscreen}
              title="Fullscreen"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 14px",
                borderRadius: "4px",
                border: "1px solid #64748b",
                cursor: "pointer",
                fontWeight: "bold",
                fontSize: 13,
                fontFamily: "monospace",
                backgroundColor: "rgba(255,255,255,0.05)",
                color: "#e2e8f0"
              }}
            >
              {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              {isFullscreen ? "EXIT" : "FULL"}
            </button>
          </div>
        </div>}

        {/* Live Weather Widget */}
        {DEV_TOOLS && <WeatherWidget />}

        {/* Middle HUD components */}
        <div style={{ display: "flex", justifyContent: "space-between", flexGrow: 1, padding: "20px" }}>
          
          {/* Top Left Keyboard Info Panel */}
          {showControls ? <div className="game-keyboard-help" style={{
            backgroundColor: "rgba(15, 23, 42, 0.85)",
            border: "2px solid #1e293b",
            padding: "12px",
            borderRadius: "6px",
            color: "#e2e8f0",
            height: "fit-content",
            display: immersiveHud && pointerLocked && mode === "play" ? "none" : "flex",
            flexDirection: "column",
            gap: 6,
            fontSize: "12px"
          }}>
            {isInVehicle ? (
              <>
                <div style={{ color: "#94a3b8", fontWeight: 700, marginBottom: 2, letterSpacing: 0.5 }}>CONTROLS</div>
                <div><span style={{ color: "#22c55e", fontWeight: "bold" }}>🚗 IN VEHICLE ({vehicleType?.toUpperCase()})</span></div>
                <div><span style={{ color: "#38bdf8", fontWeight: "bold" }}>[W/S]</span> ACCELERATE / BRAKE</div>
                <div><span style={{ color: "#38bdf8", fontWeight: "bold" }}>[A/D]</span> STEER LEFT / RIGHT</div>
                <div><span style={{ color: "#38bdf8", fontWeight: "bold" }}>[SPACE]</span> HANDBRAKE</div>
                <div><span style={{ color: "#f59e0b", fontWeight: "bold" }}>[F]</span> EXIT VEHICLE</div>
              </>
            ) : (
              <>
                <div style={{ color: "#94a3b8", fontWeight: 700, marginBottom: 2, letterSpacing: 0.5 }}>CONTROLS</div>
                <div><span style={{ color: "#38bdf8", fontWeight: "bold" }}>[WASD / ARROWS]</span> MOVE</div>
                <div><span style={{ color: "#38bdf8", fontWeight: "bold" }}>[MOUSE]</span> LOOK</div>
                <div><span style={{ color: "#38bdf8", fontWeight: "bold" }}>[SHIFT]</span> RUN</div>
                <div><span style={{ color: "#38bdf8", fontWeight: "bold" }}>[C]</span> STROLL</div>
                <div><span style={{ color: "#38bdf8", fontWeight: "bold" }}>[SPACE]</span> JUMP</div>
                <div><span style={{ color: "#38bdf8", fontWeight: "bold" }}>[CLICK]</span> LOCK / PUNCH</div>
                <div><span style={{ color: "#f59e0b", fontWeight: "bold" }}>[F]</span> ENTER / EXIT VEHICLE</div>
                <div><span style={{ color: "#a855f7", fontWeight: "bold" }}>[P]</span> PHONE</div>
              </>
            )}
          </div> : <div />}

          {/* Top Right Retro GTA Stats HUD */}
          <div className="game-stats" style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            gap: 8
          }}>
            {/* Cash Counter */}
            {DEV_TOOLS && <div style={{
              display: "flex",
              alignItems: "center",
              color: "#22c55e",
              fontSize: "36px",
              fontWeight: 900,
              textShadow: "2px 2px 0px #000"
            }}>
              <span style={{ marginRight: "6px", fontSize: "32px" }}>₹</span>
              <span>{cash.toLocaleString()}</span>
            </div>}

            {/* Health Bar (Heart) */}
            <div aria-label="Health" style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              backgroundColor: "rgba(0,0,0,0.5)",
              padding: "4px 12px",
              borderRadius: "4px"
            }}>
              <Heart size={20} fill="#f43f5e" color="#f43f5e" />
              <div style={{
                width: "120px",
                height: "12px",
                backgroundColor: "#4c0519",
                border: "1px solid #f43f5e",
                borderRadius: "2px"
              }}>
                <div style={{
                  width: `${health}%`,
                  height: "100%",
                  backgroundColor: "#f43f5e",
                  transition: "width 0.15s ease-out"
                }} />
              </div>
              <span style={{ color: "#f43f5e", fontWeight: "bold", fontSize: "14px" }}>{health}</span>
            </div>

            {/* Wanted Level Stars */}
            {(wantedStars > 0 || DEV_TOOLS) && <div style={{ display: "flex", gap: 4 }}>
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  size={20}
                  fill={s <= wantedStars ? "#eab308" : "transparent"}
                  color={s <= wantedStars ? "#eab308" : "#475569"}
                  strokeWidth={3}
                />
              ))}
            </div>}

            {/* Vehicle Speed */}
            {isInVehicle && (
              <div style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                backgroundColor: "rgba(0,0,0,0.5)",
                padding: "4px 12px",
                borderRadius: "4px",
              }}>
                <Gauge size={16} color="#38bdf8" />
                <span style={{ color: "#38bdf8", fontWeight: "bold", fontSize: "18px" }}>
                  {Math.round(vehicleSpeed * 3.6)} km/h
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom panel: Radar Minimap & Spawner Panel */}
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          padding: 24,
          pointerEvents: "auto"
        }}>
          {/* Radar Vector mini-map */}
          <MiniMap roads={mapData.roads} playerPos={playerPos} mapTiles={mapData.mapTiles} missionTarget={missionTarget} />

          {/* Spawner sidebar visible only in Creator Mode */}
          {mode === "creator" && (
            <div style={{
              width: 260,
              backgroundColor: "rgba(15, 23, 42, 0.95)",
              border: "2px solid #1e293b",
              borderRadius: 8,
              padding: 16,
              display: "flex",
              flexDirection: "column",
              gap: 12,
              boxShadow: "0 10px 25px rgba(0, 0, 0, 0.6)"
            }}>
              <h3 style={{ color: "#f8fafc", margin: 0, fontSize: 14, fontWeight: 900 }}>SPAWNER</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {[
                  { key: "player", label: "Player Spawn" },
                  { key: "sedan", label: "Car (Sedan)" },
                  { key: "bike", label: "Motorbike" }
                ].map((item) => (
                  <button
                    key={item.key}
                    onClick={() => setSpawnPalette(spawnPalette === item.key ? null : item.key)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "8px 12px",
                      borderRadius: 4,
                      border: spawnPalette === item.key ? "1px solid #38bdf8" : "1px solid rgba(255, 255, 255, 0.1)",
                      backgroundColor: spawnPalette === item.key ? "rgba(56, 189, 248, 0.1)" : "rgba(255, 255, 255, 0.02)",
                      color: spawnPalette === item.key ? "#38bdf8" : "#cbd5e1",
                      cursor: "pointer",
                      fontFamily: "monospace",
                      fontWeight: "bold",
                      fontSize: 12
                    }}
                  >
                    <span>{item.label}</span>
                    <Plus size={12} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Selected building property panel (only in Creator Mode) */}
          {mode === "creator" && selectedElement && selectedElement.type === "building" && (
            <div style={{
              width: 280,
              backgroundColor: "rgba(15, 23, 42, 0.95)",
              border: "2px solid #1e293b",
              borderRadius: 8,
              padding: 16,
              display: "flex",
              flexDirection: "column",
              gap: 12,
              boxShadow: "0 10px 25px rgba(0, 0, 0, 0.6)"
            }}>
              <h3 style={{ color: "#f8fafc", margin: 0, fontSize: 14, fontWeight: 900 }}>EDIT BUILDING</h3>
              
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div>
                  <label style={{ color: "#94a3b8", fontSize: 10, display: "block", marginBottom: 2 }}>Name</label>
                  <input
                    type="text"
                    value={selectedElement.name || ""}
                    onChange={(e) => setSelectedElement({ ...selectedElement, name: e.target.value })}
                    style={{
                      width: "100%",
                      padding: "6px",
                      borderRadius: 4,
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      backgroundColor: "rgba(0, 0, 0, 0.3)",
                      color: "#ffffff",
                      fontFamily: "monospace",
                      boxSizing: "border-box"
                    }}
                  />
                </div>

                <div>
                  <label style={{ color: "#94a3b8", fontSize: 10, display: "block", marginBottom: 2 }}>Height (m)</label>
                  <input
                    type="number"
                    value={selectedElement.height}
                    onChange={(e) => setSelectedElement({ ...selectedElement, height: e.target.value })}
                    style={{
                      width: "100%",
                      padding: "6px",
                      borderRadius: 4,
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      backgroundColor: "rgba(0, 0, 0, 0.3)",
                      color: "#ffffff",
                      fontFamily: "monospace",
                      boxSizing: "border-box"
                    }}
                  />
                </div>

                <div>
                  <label style={{ color: "#94a3b8", fontSize: 10, display: "block", marginBottom: 2 }}>Color</label>
                  <div style={{ display: "flex", gap: 4 }}>
                    <input
                      type="color"
                      value={selectedElement.color || "#cccccc"}
                      onChange={(e) => setSelectedElement({ ...selectedElement, color: e.target.value })}
                      style={{
                        width: 32,
                        height: 28,
                        padding: 0,
                        border: "none",
                        borderRadius: 4,
                        cursor: "pointer",
                        backgroundColor: "transparent"
                      }}
                    />
                    <input
                      type="text"
                      value={selectedElement.color || ""}
                      onChange={(e) => setSelectedElement({ ...selectedElement, color: e.target.value })}
                      style={{
                        flexGrow: 1,
                        padding: "6px",
                        borderRadius: 4,
                        border: "1px solid rgba(255, 255, 255, 0.1)",
                        backgroundColor: "rgba(0, 0, 0, 0.3)",
                        color: "#ffffff",
                        fontFamily: "monospace",
                        boxSizing: "border-box"
                      }}
                    />
                  </div>
                </div>
              </div>

              <button
                onClick={handleSaveBuilding}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  padding: "8px",
                  borderRadius: 4,
                  border: "none",
                  cursor: "pointer",
                  fontWeight: "bold",
                  fontSize: 12,
                  fontFamily: "monospace",
                  backgroundColor: "#38bdf8",
                  color: "#0f172a"
                }}
              >
                <Save size={14} /> SAVE TO SUPABASE
              </button>
            </div>
          )}
        </div>
      </div>
      )}

      {/* Big GTA-style enter prompt */}
      {shellPhase === "playing" && nearbyVehicleId && !isInVehicle && health > 0 && (
        <div style={{
          position: "absolute",
          bottom: 210,
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 15,
          pointerEvents: "none",
          background: "rgba(0,0,0,0.7)",
          border: "2px solid #f59e0b",
          borderRadius: 8,
          padding: "10px 18px",
          color: "#fbbf24",
          fontFamily: "monospace",
          fontWeight: 900,
          fontSize: 16,
          letterSpacing: 1,
          textShadow: "0 2px 0 #000",
        }}>
          [F] ENTER VEHICLE
        </div>
      )}

      {/* Crosshair when pointer locked */}
      {DEV_TOOLS && shellPhase === "playing" && pointerLocked && health > 0 && mode === "play" && (
        <div style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          zIndex: 3,
          pointerEvents: "none",
        }}>
          <div style={{
            width: 20,
            height: 20,
            position: "relative",
          }}>
            <div style={{ position: "absolute", top: 9, left: 0, width: 20, height: 2, background: "rgba(255,255,255,0.7)" }} />
            <div style={{ position: "absolute", top: 0, left: 9, width: 2, height: 20, background: "rgba(255,255,255,0.7)" }} />
            <div style={{ position: "absolute", top: 8, left: 8, width: 4, height: 4, borderRadius: "50%", background: "rgba(248,113,113,0.8)" }} />
          </div>
        </div>
      )}

      {DEV_TOOLS && <CheatConsole />}
      {DEV_TOOLS && <div className="game-debug-panel"><AssetStreamingDashboard /></div>}
      {shellPhase === "playing" && <MissionUI />}
      {shellPhase === "playing" && <NeighborhoodInfo places={mapData.places} />}
      {shellPhase === "playing" && <FilmLook />}
      {shellPhase === "playing" && <GamePhone onChangeMode={changeMode} />}
      {shellPhase === "playing" && <InteractPrompt />}
      {shellPhase === "playing" && <GDevelopHost />}
      <AudioSystem />
      {DEV_TOOLS && <AdminGameEngine />}
      <CharacterSelect />
      <SaveManager />
      {shellPhase === "menu" && <StartMenu onPlay={beginPlayFromMenu} />}
      {shellPhase === "clickstart" && <ClickToStart onStart={confirmClickStart} />}
      {showTouchControls && mode === "play" && shellPhase === "playing" && <TouchControls />}

      {DEV_TOOLS && !hwWarnDismissed && shellPhase === "playing" && (
        <div className="game-hardware-tip"
          style={{
            position: "absolute",
            bottom: 12,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 40,
            maxWidth: 520,
            width: "90%",
            background: "rgba(15,23,42,0.92)",
            border: "1px solid #475569",
            borderRadius: 8,
            padding: "10px 14px",
            color: "#cbd5e1",
            fontSize: 12,
            fontFamily: "monospace",
            display: "flex",
            gap: 12,
            alignItems: "center",
            pointerEvents: "auto",
          }}
        >
          <AlertTriangle size={16} color="#fbbf24" />
          <span style={{ flex: 1 }}>
            Black screen / lag? Enable <b style={{ color: "#fbbf24" }}>Hardware Acceleration</b> in your browser.
            Weird physics? Set FPS to 30.
          </span>
          <button
            type="button"
            onClick={() => {
              setHwWarnDismissed(true);
              try { localStorage.setItem("gta_pnagar_hw_warn", "1"); } catch { /* ignore */ }
            }}
            style={{
              border: "1px solid #64748b",
              background: "transparent",
              color: "#e2e8f0",
              padding: "4px 10px",
              borderRadius: 4,
              cursor: "pointer",
              fontFamily: "monospace",
              fontWeight: 700,
              fontSize: 11,
            }}
          >
            OK
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
