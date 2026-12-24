import React, { useState } from "react";
import { Cloud, CloudRain, CloudLightning, Sun, Wind, Droplets, RefreshCw } from "lucide-react";
import { useWeatherStore } from "@/state/weatherStore";
import { useAdminStore } from "@/state/adminStore";

export function WeatherWidget() {
  const weather = useWeatherStore((s) => s.weather);
  const autoSync = useWeatherStore((s) => s.autoSync);
  const setAutoSync = useWeatherStore((s) => s.setAutoSync);
  const setWeather = useWeatherStore((s) => s.setWeather);
  const fetchLiveWeather = useWeatherStore((s) => s.fetchLiveWeather);
  const isLoading = useWeatherStore((s) => s.isLoading);
  const setRainEnabled = useAdminStore((s) => s.setRainEnabled);

  const [expanded, setExpanded] = useState(false);

  const toggleRainSim = () => {
    const nextRain = !weather.isRaining;
    setWeather({
      isRaining: nextRain,
      condition: nextRain ? "Rain" : "Clouds",
      description: nextRain ? "Bengaluru monsoon shower" : "overcast clouds",
      rainIntensity: nextRain ? 0.75 : 0.0,
    });
    setRainEnabled(nextRain);
  };

  const getWeatherIcon = () => {
    if (weather.condition === "Thunderstorm") return <CloudLightning size={18} color="#facc15" />;
    if (weather.isRaining || weather.condition === "Rain" || weather.condition === "Drizzle")
      return <CloudRain size={18} color="#38bdf8" />;
    if (weather.condition === "Clear") return <Sun size={18} color="#f59e0b" />;
    return <Cloud size={18} color="#cbd5e1" />;
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 64,
        right: 16,
        zIndex: 50,
        backgroundColor: "rgba(15, 23, 42, 0.85)",
        backdropFilter: "blur(8px)",
        border: "1px solid rgba(56, 189, 248, 0.3)",
        borderRadius: "8px",
        color: "#e2e8f0",
        fontFamily: "system-ui, -apple-system, sans-serif",
        boxShadow: "0 4px 16px rgba(0,0,0,0.4)",
        overflow: "hidden",
        transition: "all 0.25s ease",
      }}
    >
      {/* Compact Header Bar */}
      <div
        onClick={() => setExpanded(!expanded)}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "8px 12px",
          cursor: "pointer",
          userSelect: "none",
        }}
      >
        {getWeatherIcon()}
        <span style={{ fontWeight: 600, fontSize: 13, letterSpacing: "0.02em" }}>
          Padmanabhanagar: {weather.tempC}°C
        </span>
        <span style={{ fontSize: 11, color: "#94a3b8", textTransform: "capitalize" }}>
          {weather.isRaining ? "Monsoon Rain" : weather.description}
        </span>
        <button
          onClick={(e) => {
            e.stopPropagation();
            fetchLiveWeather();
          }}
          disabled={isLoading}
          style={{
            background: "transparent",
            border: "none",
            color: "#38bdf8",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            padding: 2,
            marginLeft: "auto",
          }}
          title="Refresh Live Weather"
        >
          <RefreshCw size={13} className={isLoading ? "animate-spin" : ""} />
        </button>
      </div>

      {/* Expanded Live Details & Controls */}
      {expanded && (
        <div
          style={{
            padding: "8px 12px 12px",
            borderTop: "1px solid rgba(255, 255, 255, 0.08)",
            fontSize: 12,
            color: "#cbd5e1",
          }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Droplets size={14} color="#38bdf8" />
              <span>Humidity: {weather.humidity}%</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Wind size={14} color="#94a3b8" />
              <span>Wind: {weather.windSpeedMs} m/s</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Cloud size={14} color="#94a3b8" />
              <span>Clouds: {weather.cloudiness}%</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <CloudRain size={14} color="#38bdf8" />
              <span>Rain: {weather.rainMm > 0 ? `${weather.rainMm} mm` : "None"}</span>
            </div>
          </div>

          {/* Quick Simulation Toggles */}
          <div style={{ display: "flex", gap: 6 }}>
            <button
              onClick={toggleRainSim}
              style={{
                flex: 1,
                padding: "5px 8px",
                borderRadius: "4px",
                border: "1px solid " + (weather.isRaining ? "#38bdf8" : "#475569"),
                backgroundColor: weather.isRaining ? "rgba(56, 189, 248, 0.2)" : "rgba(255,255,255,0.05)",
                color: weather.isRaining ? "#38bdf8" : "#94a3b8",
                fontWeight: 600,
                fontSize: 11,
                cursor: "pointer",
              }}
            >
              {weather.isRaining ? "🌧️ Stop Rain" : "🌧️ Test Rain"}
            </button>

            <button
              onClick={() => {
                const nextSync = !autoSync;
                setAutoSync(nextSync);
                if (nextSync) fetchLiveWeather();
              }}
              style={{
                padding: "5px 8px",
                borderRadius: "4px",
                border: "1px solid #475569",
                backgroundColor: autoSync ? "rgba(34, 197, 94, 0.15)" : "transparent",
                color: autoSync ? "#4ade80" : "#64748b",
                fontWeight: 500,
                fontSize: 11,
                cursor: "pointer",
              }}
            >
              {autoSync ? "API Sync: ON" : "API Sync: OFF"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
