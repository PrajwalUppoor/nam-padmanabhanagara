/**
 * Padmanabhanagar living-world NPC recipes & helpers.
 */

export type NpcActivity =
  | "laughing_club"
  | "park_walker"
  | "yoga_group"
  | "hospital_queue"
  | "visitor"
  | "hotel_entrance"
  | "temple_devotees"
  | "school_gate"
  | "eatery_crowd"
  | "shop_browse"
  | "atm_queue"
  | "bus_stop_wait"
  | "bus_stand_crowd"
  | "junction_crowd"
  | "market_crowd"
  | "petrol_bunk"
  | "chai_stall"
  | "street_vendor"
  | "sidewalk_pedestrian";

export type NpcSpawnAnchor = {
  id: string;
  activity: NpcActivity | string;
  lat: number;
  lng: number;
  radius?: number;
  crowd_count?: number;
  label?: string;
  schedule?: string;
  properties?: Record<string, any>;
};

export type IndianAttire = 
  | "male_kurta" 
  | "male_formal_shirt" 
  | "male_dhoti_shirt" 
  | "male_casual_polo"
  | "female_saree" 
  | "female_salwar" 
  | "female_kurti";

export interface IndianCitizenProfile {
  gender: "male" | "female";
  attire: IndianAttire;
  primaryColor: string;
  secondaryColor: string;
  borderGold: string;
  skinTone: string;
  hasBindi: boolean;
  hairColor: string;
}

export const INDIAN_SKIN_TONES = [
  "#d4a373", // Warm wheatish
  "#b07d56", // Dusky south Indian
  "#8c5836", // Deep bronze
  "#e0b896", // Fair wheatish
  "#7a4928", // Rich brown
  "#96603d", // Medium caramel
];

export const SAREE_COLORS = [
  { primary: "#991b1b", secondary: "#f59e0b", gold: "#fbbf24" }, // Deep Maroon & Gold
  { primary: "#047857", secondary: "#f59e0b", gold: "#fde047" }, // Temple Green & Zari
  { primary: "#1d4ed8", secondary: "#ec4899", gold: "#fbbf24" }, // Royal Blue & Pink
  { primary: "#b45309", secondary: "#7c2d12", gold: "#fef08a" }, // Mysore Mustard & Rust
  { primary: "#be185d", secondary: "#fbbf24", gold: "#fef08a" }, // Rani Pink & Gold
  { primary: "#7c3aed", secondary: "#f43f5e", gold: "#fbbf24" }, // Violet & Gold border
];

export const KURTA_COLORS = [
  { primary: "#f8fafc", secondary: "#f8fafc" }, // Traditional Khadi White
  { primary: "#fef3c7", secondary: "#fef08a" }, // Silk Cream / Sandal
  { primary: "#ea580c", secondary: "#f97316" }, // Saffron / Kesari
  { primary: "#0284c7", secondary: "#38bdf8" }, // Indigo / Sky Blue
  { primary: "#4d7c0f", secondary: "#65a30d" }, // Olive / Khadi green
  { primary: "#475569", secondary: "#334155" }, // Charcoal / Slate
];

export function getIndianCitizenProfile(seed: string): IndianCitizenProfile {
  const h = hashStr(seed);
  const isFemale = (h % 10) < 5; // 50% male, 50% female citizens
  const skin = INDIAN_SKIN_TONES[(h >> 2) % INDIAN_SKIN_TONES.length];
  
  if (isFemale) {
    const isSaree = (h % 3) === 0;
    const sareePalette = SAREE_COLORS[(h >> 4) % SAREE_COLORS.length];
    return {
      gender: "female",
      attire: isSaree ? "female_saree" : ((h % 2 === 0) ? "female_salwar" : "female_kurti"),
      primaryColor: sareePalette.primary,
      secondaryColor: sareePalette.secondary,
      borderGold: sareePalette.gold,
      skinTone: skin,
      hasBindi: true,
      hairColor: "#171412"
    };
  } else {
    const maleType = (h % 4);
    const attire: IndianAttire = 
      maleType === 0 ? "male_kurta" : 
      maleType === 1 ? "male_dhoti_shirt" : 
      maleType === 2 ? "male_formal_shirt" : "male_casual_polo";
    const kurtaPalette = KURTA_COLORS[(h >> 4) % KURTA_COLORS.length];
    return {
      gender: "male",
      attire,
      primaryColor: kurtaPalette.primary,
      secondaryColor: maleType === 1 ? "#fafaf9" : kurtaPalette.secondary, // White/cream panche
      borderGold: "#d97706",
      skinTone: skin,
      hasBindi: (h % 5) === 0, // Tilak/Vibhuti
      hairColor: (h % 8 === 0) ? "#94a3b8" : "#171412" // Occasional elderly citizen with salt-pepper hair
    };
  }
}

export function hashStr(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h) >>> 0;
}

export function skinTone(seed: string) {
  return INDIAN_SKIN_TONES[hashStr(seed) % INDIAN_SKIN_TONES.length];
}

export function shirtColor(seed: string) {
  return getIndianCitizenProfile(seed).primaryColor;
}

/** Bangalore day-part from in-game clock hours 0-24-ish via Date or day factor */
export function isScheduleActive(schedule: string | undefined, hour: number) {
  const s = schedule || "day";
  if (s === "always") return true;
  if (s === "morning") return hour >= 5 && hour < 11;
  if (s === "evening") return hour >= 16 && hour < 22;
  if (s === "night") return hour >= 20 || hour < 5;
  // day
  return hour >= 6 && hour < 21;
}

export function activityLabel(activity: string) {
  const map: Record<string, string> = {
    laughing_club: "Laughing Club",
    park_walker: "Park walk",
    yoga_group: "Yoga",
    hospital_queue: "Hospital queue",
    hotel_entrance: "Hotel",
    temple_devotees: "Temple",
    school_gate: "School gate",
    eatery_crowd: "Darshini",
    chai_stall: "Chai stall",
    street_vendor: "Vendor",
    bus_stop_wait: "Bus stop",
    bus_stand_crowd: "Bus stand",
  };
  return map[activity] || activity;
}
