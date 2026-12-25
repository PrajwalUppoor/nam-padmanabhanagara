import type { Mission } from "@/state/missionStore";
import { PNAGAR_LANDMARKS } from "@/game/pnagarLandmarks";

const getL = (id: string) => PNAGAR_LANDMARKS.find((l) => l.id === id) || { lat: 12.918, lng: 77.556 };

const bus = getL("bus_stand");
const devegowda = getL("devegowda_petrol");
const slv = getL("slv_hotel");
const brahmins = getL("brahmins_cafe");
const loki = getL("lokis_adda");
const carmel = getL("carmel_ground");
const mantap = getL("lakshmikanta_mantap");
const park = getL("lakshmikanta_park");
const hospital = getL("yogananda_hospital");
const banagiri = getL("banagiri_park");
const promont = getL("tata_promount");

/**
 * Story & side missions set in Padmanabhanagar.
 * Continues Chapter 1 (Koramangala) after the lake survey pegs scandal,
 * following Arjun across the southern corridor to Padmanabhanagar.
 * Features authentic Padmanabhanagar locations: SLV Hotel, Brahmins Cafe,
 * Loki's Corner, Carmel Ground cricket satta, Lakshmikanta Mantap flea market,
 * Lakshmikanta Park, and The Promont summit.
 */
export const STARTER_MISSIONS: Mission[] = [
  // --- CHAPTER 2 MAIN STORYLINE ---
  {
    id: "ch2_m1_flyover",
    title: "Chapter 2: South of the Flyover",
    type: "story",
    rewardCash: 10000,
    timeLimit: 360,
    currentObjectiveIndex: 0,
    objectives: [
      {
        id: "arr_1",
        text: "Arjun escapes south. Hop onto an Auto Rickshaw or Scooter (press Enter)",
        kind: "enter_vehicle",
        vehicleType: "auto",
        completed: false,
      },
      {
        id: "arr_2",
        text: "Cross Outer Ring Road into Padmanabhanagar Bus Stand",
        kind: "reach",
        targetLat: bus.lat,
        targetLng: bus.lng,
        completed: false,
      },
      {
        id: "arr_3",
        text: "Rendezvous with Appaji near Deve Gowda Petrol Bunk flyover",
        kind: "reach",
        targetLat: devegowda.lat,
        targetLng: devegowda.lng,
        completed: false,
      },
    ],
  },
  {
    id: "ch2_m2_slv_breakfast",
    title: "Benne Dosa at SLV",
    type: "story",
    rewardCash: 12000,
    timeLimit: 300,
    currentObjectiveIndex: 0,
    objectives: [
      {
        id: "slv_1",
        text: "Drive down to SLV Hotel Corner for hot thatte idli & benne masala dosa",
        kind: "reach",
        targetLat: slv.lat,
        targetLng: slv.lng,
        completed: false,
      },
      {
        id: "slv_2",
        text: "Shake off the spotters tailing your vehicle (Get wanted star & lose heat)",
        kind: "wanted_min",
        requireWanted: 1,
        completed: false,
      },
      {
        id: "slv_3",
        text: "Lose the police siren through the inner gullies",
        kind: "wanted_clear",
        completed: false,
      },
    ],
  },
  {
    id: "ch2_m3_brahmins_kaapi",
    title: "Two By Two at Brahmins",
    type: "story",
    rewardCash: 14000,
    timeLimit: 280,
    currentObjectiveIndex: 0,
    objectives: [
      {
        id: "brm_1",
        text: "Head to Brahmins Cafe for degree filter coffee and meet the retired surveyor",
        kind: "reach",
        targetLat: brahmins.lat,
        targetLng: brahmins.lng,
        completed: false,
      },
    ],
  },
  {
    id: "ch2_m4_lokis_smoke",
    title: "Loki's Corner",
    type: "story",
    rewardCash: 16000,
    timeLimit: 260,
    currentObjectiveIndex: 0,
    objectives: [
      {
        id: "loki_1",
        text: "Find Loki's shady smoke spot tucked in the road parallel to Agrasen Hospital",
        kind: "reach",
        targetLat: loki.lat,
        targetLng: loki.lng,
        completed: false,
      },
    ],
  },
  {
    id: "ch2_m5_carmel_cricket",
    title: "Carmel Ground Satta",
    type: "story",
    rewardCash: 20000,
    timeLimit: 300,
    currentObjectiveIndex: 0,
    objectives: [
      {
        id: "car_1",
        text: "Reach Carmel Ground where high-stakes tennis ball betting match is taking place",
        kind: "reach",
        targetLat: carmel.lat,
        targetLng: carmel.lng,
        completed: false,
      },
      {
        id: "car_2",
        text: "Grab a getaway vehicle to escape the betting brawl (press Enter)",
        kind: "enter_vehicle",
        completed: false,
      },
    ],
  },
  {
    id: "ch2_m6_santhe_flea_market",
    title: "Lakshmikanta Mantap Santhe",
    type: "story",
    rewardCash: 22000,
    timeLimit: 320,
    currentObjectiveIndex: 0,
    objectives: [
      {
        id: "san_1",
        text: "Weave through the flea market stalls at Lakshmikanta Mantap to meet Kavya",
        kind: "reach",
        targetLat: mantap.lat,
        targetLng: mantap.lng,
        completed: false,
      },
    ],
  },
  {
    id: "ch2_m7_park_laughing_club",
    title: "Lakshmikanta Park Walk",
    type: "story",
    rewardCash: 25000,
    timeLimit: 300,
    currentObjectiveIndex: 0,
    objectives: [
      {
        id: "prk_1",
        text: "Blend in with the evening Laughing Club uncles at Lakshmikanta Park",
        kind: "reach",
        targetLat: park.lat,
        targetLng: park.lng,
        completed: false,
      },
    ],
  },
  {
    id: "ch2_m8_yogananda_ambush",
    title: "The Tanker Syndicate",
    type: "story",
    rewardCash: 30000,
    timeLimit: 340,
    currentObjectiveIndex: 0,
    objectives: [
      {
        id: "yog_1",
        text: "Raid the unauthorized tanker intake behind Yogananda Hospital",
        kind: "reach",
        targetLat: hospital.lat,
        targetLng: hospital.lng,
        completed: false,
      },
      {
        id: "yog_2",
        text: "Pursue the escaping syndicate leader past Banagiri Park",
        kind: "reach",
        targetLat: banagiri.lat,
        targetLng: banagiri.lng,
        completed: false,
      },
    ],
  },
  {
    id: "ch2_m9_promont_summit",
    title: "Skyline Summit: The Promont",
    type: "story",
    rewardCash: 50000,
    timeLimit: 400,
    currentObjectiveIndex: 0,
    objectives: [
      {
        id: "ps_1",
        text: "Hop into a high-powered SUV or motorcycle to tackle Hanumagiri gradient (press Enter)",
        kind: "enter_vehicle",
        completed: false,
      },
      {
        id: "ps_2",
        text: "Race up the Hanumagiri ridge road to the highest summit at Tata The Promont",
        kind: "reach",
        targetLat: promont.lat,
        targetLng: promont.lng,
        completed: false,
      },
    ],
  },

  // --- SIDE MISSIONS ---
  {
    id: "chai_run",
    title: "Brahmins Filter Kaapi Run",
    type: "side",
    rewardCash: 8000,
    timeLimit: 240,
    currentObjectiveIndex: 0,
    objectives: [
      {
        id: "chai_1",
        text: "Pick up degree filter coffee from Brahmins Cafe",
        kind: "reach",
        targetLat: brahmins.lat,
        targetLng: brahmins.lng,
        completed: false,
      },
      {
        id: "chai_2",
        text: "Deliver hot coffee two-by-two to Deve Gowda Petrol Bunk",
        kind: "reach",
        targetLat: devegowda.lat,
        targetLng: devegowda.lng,
        completed: false,
      },
    ],
  },
  {
    id: "wanted_escape",
    title: "Padmanabhanagar Heat Check",
    type: "side",
    rewardCash: 15000,
    timeLimit: 180,
    currentObjectiveIndex: 0,
    objectives: [
      {
        id: "heat_1",
        text: "Get 1 wanted star (hit someone or crash near Deve Gowda flyover)",
        kind: "wanted_min",
        requireWanted: 1,
        completed: false,
      },
      {
        id: "heat_2",
        text: "Lose the cops through the steep gullies (wanted stars back to 0)",
        kind: "wanted_clear",
        completed: false,
      },
    ],
  },
];
