import { create } from "zustand";

export interface LiveWeatherData {
  condition: "Clear" | "Clouds" | "Rain" | "Drizzle" | "Thunderstorm" | "Mist" | "Haze" | "Smoke";
  description: string;
  tempC: number;
  feelsLikeC: number;
  humidity: number;
  windSpeedMs: number;
  windDeg: number;
  cloudiness: number;
  rainMm: number;
  visibilityKm: number;
  locationName: string;
  isRaining: boolean;
  rainIntensity: number; // 0.0 to 1.0
  lastUpdated: number;
}

interface WeatherStore {
  weather: LiveWeatherData;
  autoSync: boolean;
  apiKey: string;
  isLoading: boolean;
  error: string | null;
  setWeather: (data: Partial<LiveWeatherData>) => void;
  setAutoSync: (val: boolean) => void;
  fetchLiveWeather: () => Promise<void>;
}

/** Optional. Kept in map3d/.env.local, never in git; without it the weather stays calm and cloudy. */
const OPENWEATHER_API_KEY: string = import.meta.env.VITE_OPENWEATHER_KEY ?? "";
const PADMANABHANAGAR_COORDS = { lat: 12.918, lon: 77.558 };

export const useWeatherStore = create<WeatherStore>((set, get) => ({
  weather: {
    condition: "Clouds",
    description: "overcast clouds",
    tempC: 25.2,
    feelsLikeC: 25.8,
    humidity: 79,
    windSpeedMs: 1.0,
    windDeg: 250,
    cloudiness: 100,
    rainMm: 0,
    visibilityKm: 10,
    locationName: "Padmanabhanagar, Bengaluru",
    isRaining: false,
    rainIntensity: 0.0,
    lastUpdated: Date.now(),
  },
  autoSync: true,
  apiKey: OPENWEATHER_API_KEY,
  isLoading: false,
  error: null,

  setWeather: (data) =>
    set((state) => ({
      weather: { ...state.weather, ...data, lastUpdated: Date.now() },
    })),

  setAutoSync: (autoSync) => set({ autoSync }),

  fetchLiveWeather: async () => {
    const { apiKey } = get();
    if (!apiKey) return;

    set({ isLoading: true, error: null });
    try {
      const url = `https://api.openweathermap.org/data/2.5/weather?lat=${PADMANABHANAGAR_COORDS.lat}&lon=${PADMANABHANAGAR_COORDS.lon}&appid=${apiKey}&units=metric`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Weather fetch error: ${res.statusText}`);
      const data = await res.json();

      const mainCond = data.weather?.[0]?.main || "Clear";
      const desc = data.weather?.[0]?.description || "";
      const rainVol = data.rain ? (data.rain["1h"] || data.rain["3h"] || 0) : 0;
      const isRaining = mainCond === "Rain" || mainCond === "Drizzle" || mainCond === "Thunderstorm" || rainVol > 0;

      let rainIntensity = 0.0;
      if (isRaining) {
        if (rainVol > 5 || mainCond === "Thunderstorm") rainIntensity = 1.0;
        else if (rainVol > 1.5 || desc.includes("heavy") || desc.includes("moderate")) rainIntensity = 0.65;
        else rainIntensity = 0.35; // Light drizzle
      }

      set({
        isLoading: false,
        weather: {
          condition: mainCond,
          description: desc,
          tempC: Math.round(data.main?.temp ?? 25),
          feelsLikeC: Math.round(data.main?.feels_like ?? 25),
          humidity: data.main?.humidity ?? 70,
          windSpeedMs: data.wind?.speed ?? 1.5,
          windDeg: data.wind?.deg ?? 250,
          cloudiness: data.clouds?.all ?? 50,
          rainMm: rainVol,
          visibilityKm: Math.round((data.visibility ?? 10000) / 1000),
          locationName: "Padmanabhanagar, Bengaluru",
          isRaining,
          rainIntensity,
          lastUpdated: Date.now(),
        },
      });
    } catch (err: any) {
      console.warn("Weather fetch failed:", err);
      set({ isLoading: false, error: err.message });
    }
  },
}));
