/**
 * Real places, matched by hand to the building each one occupies on the map.
 * Positions checked against the map pins and by looking at the street, December 2026.
 * `approximate` = known to be around here, but the exact building is a guess.
 */
export type RoomKind = "hotel" | "bakery" | "shop" | "temple" | "hall" | "school" | "clinic" | "office" | "home";
export type Place = {
  id: string; name: string; kn: string; buildingId: string; kind: RoomKind;
  railing?: true; /** A board across the whole front, with standing tables and a rail outside. */ long?: true; sign: { bg: string; fg: string; kn?: string }; awning?: [number, number, number][]; approximate?: true;
};
const b = (n: number) => `building_${n}`;
const MAROON = { bg: "#7a1420", fg: "#ffe9a8" }, RED = { bg: "#b3202a", fg: "#ffffff" }, BLUE = { bg: "#1f4f8f", fg: "#ffffff" };
const TEMPLE = { bg: "#8c2b16", fg: "#ffe08a" }, WHITE = { bg: "#f1efe6", fg: "#7a1420" };

export const PLACES: Place[] = [
  { id: "slv", name: "SLV", kn: "ಎಸ್.ಎಲ್.ವಿ", buildingId: b(348267712), kind: "hotel", sign: { bg: "#4e0a14", fg: "#ffffff", kn: "#f4c93a" }, awning: [[0.62, 0.13, 0.14], [0.95, 0.92, 0.86]], long: true },
  { id: "satvik", name: "SATVIK KITCHEN", kn: "ಸಾತ್ವಿಕ್ ಕಿಚನ್", buildingId: b(348268065), kind: "hotel", sign: { bg: "#efe6d2", fg: "#c2541a" } },
  { id: "choice", name: "CHOICE BAKERY", kn: "ಚಾಯ್ಸ್ ಬೇಕರಿ", buildingId: b(348267077), kind: "bakery", sign: RED, awning: [[0.62, 0.16, 0.18], [0.62, 0.16, 0.18]] },
  { id: "iyengar", name: "IYENGAR BAKERY", kn: "ಅಯ್ಯಂಗಾರ್ ಬೇಕರಿ", buildingId: b(348267136), kind: "bakery", sign: { bg: "#f2c230", fg: "#8c1a1a" }, awning: [[0.8, 0.62, 0.15], [0.7, 0.2, 0.15]] },
  { id: "brahmins", name: "BRAHMINS CAFE", kn: "ಬ್ರಾಹ್ಮಿನ್ಸ್ ಕೆಫೆ", buildingId: b(347139637), kind: "hotel", sign: { bg: "#3a1d14", fg: "#f7ecd0", kn: "#f4c93a" }, awning: [[0.75, 0.3, 0.12], [0.75, 0.3, 0.12]] },
  { id: "shoprite", name: "SHOP RITE", kn: "ಶಾಪ್ ರೈಟ್", buildingId: b(347139322), kind: "shop", sign: { bg: "#f0a81e", fg: "#1d3f8c" } },
  { id: "royal", name: "ROYAL MART", kn: "ರಾಯಲ್ ಮಾರ್ಟ್", buildingId: b(348267578), kind: "shop", sign: BLUE },
  { id: "ganapathi", name: "PRASANNA GANAPATHI TEMPLE", kn: "ಶ್ರೀ ಪ್ರಸನ್ನ ಗಣಪತಿ ದೇವಸ್ಥಾನ", buildingId: b(348101901), kind: "temple", sign: TEMPLE },
  { id: "lakshmikantha_temple", name: "LAKSHMIKANTHA SWAMY TEMPLE", kn: "ಶ್ರೀ ಲಕ್ಷ್ಮೀಕಾಂತ ಸ್ವಾಮಿ ದೇವಸ್ಥಾನ", buildingId: b(731648897), kind: "temple", sign: TEMPLE },
  { id: "choultry", name: "LAKSHMIKANTHA KALYANA MANTAPA", kn: "ಲಕ್ಷ್ಮೀಕಾಂತ ಕಲ್ಯಾಣ ಮಂಟಪ", buildingId: b(347553842), kind: "hall", sign: WHITE },
  { id: "jvvp", name: "JNANA VIJNANA VIDYAPEETHA", kn: "ಜ್ಞಾನ ವಿಜ್ಞಾನ ವಿದ್ಯಾಪೀಠ", buildingId: b(348122118), kind: "school", sign: { bg: "#e3b81c", fg: "#3a1a0a" } },
  { id: "prarthana", name: "PRARTHANA SCHOOL", kn: "ಪ್ರಾರ್ಥನಾ ಸ್ಕೂಲ್", buildingId: b(348124508), kind: "school", sign: { bg: "#e8d3bd", fg: "#2c5f8a", kn: "#7a2230" } },
  { id: "pavithra", name: "PAVITHRA FINANCE", kn: "ಪವಿತ್ರ ಫೈನಾನ್ಸ್", buildingId: b(348123998), kind: "office", sign: WHITE },
  { id: "yogananda", name: "YOGANANDA HOSPITAL", kn: "ಯೋಗಾನಂದ ಆಸ್ಪತ್ರೆ", buildingId: b(347138887), kind: "clinic", sign: { bg: "#f4f1ea", fg: "#d2491c", kn: "#8c1a1a" } },
  { id: "dg_hospital", name: "DG HOSPITAL", kn: "ಡಿ.ಜಿ ಆಸ್ಪತ್ರೆ", buildingId: b(347138900), kind: "clinic", sign: { bg: "#f4f1ea", fg: "#8a5a1c", kn: "#5b2f1a" } },
  { id: "agrasen", name: "AGRASEN HOSPITAL", kn: "ಅಗ್ರಸೇನ್ ಆಸ್ಪತ್ರೆ", buildingId: b(348124468), kind: "clinic", sign: BLUE },
  { id: "hillside", name: "HILLSIDE HOSPITAL", kn: "ಹಿಲ್ ಸೈಡ್ ಆಸ್ಪತ್ರೆ", buildingId: b(348102139), kind: "clinic", sign: { bg: "#e9e7e2", fg: "#b3202a", kn: "#2b2f7a" } },
  { id: "anjaneya", name: "ANJANEYA TEMPLE", kn: "ಶ್ರೀ ಆಂಜನೇಯ ದೇವಸ್ಥಾನ", buildingId: b(348267715), kind: "temple", sign: TEMPLE },
  { id: "holla", name: "HOLLA TUTORIALS", kn: "ಹೊಳ್ಳ ಟ್ಯುಟೋರಿಯಲ್ಸ್", buildingId: b(348267628), kind: "school", sign: { bg: "#f4f0e2", fg: "#1f4f8f" }, approximate: true },
];
export const placeForBuilding = (id: string) => PLACES.find((p) => p.buildingId === id);

/** What you can do at the counter. `hour` is the time of day in the game. */
export function counterOffer(id: string, hour: number): { prompt: string; price: number; heal: number; reply: string } | null {
  const early = hour < 10.5;
  switch (id) {
    case "slv": return { prompt: "[F] Idli-vade dip and masala dose · ₹90", price: 90, heal: 35, reply: early ? "Extra gatti chutney, just in time." : "Gatti chutney is over. Come early, guru." };
    case "satvik": return { prompt: "[F] Masala dose, no onion no garlic · ₹95", price: 95, heal: 35, reply: "This counter used to be cold water after cricket." };
    case "choice": return { prompt: "[F] Cold Horlicks and a cupcake · ₹70", price: 70, heal: 25, reply: "One rupee change? Here, a mango toffee." };
    case "iyengar": return { prompt: "[F] Honey cake and khara bun · ₹50", price: 50, heal: 20, reply: "Still warm." };
    case "brahmins": return { prompt: hour >= 20 ? "[F] Badam milk · ₹40" : "[F] Filter coffee · ₹25", price: hour >= 20 ? 40 : 25, heal: 15, reply: "Drink it standing in the corner, like always." };
    case "yogananda": case "agrasen": case "dg_hospital": return { prompt: "[F] See the doctor · ₹300", price: 300, heal: 100, reply: "Rest today. No cricket till Sunday." };
    case "shoprite": return { prompt: "[F] Fruit and a cold drink · ₹60", price: 60, heal: 20, reply: "This was Agarwal Bhavan. Free sweet samples, remember?" };
    default: return null;
  }
}
