/**
 * Authentic Padmanabhanagar / Banashankari South landmarks.
 * Tata The Promont on Hanumagiri ridge = skyline icon (GTA “Hollywood sign” role).
 *
 * Coords are WGS84; keep in sync with public/world/landmarks.json and GEO_BOUNDS.
 */

export type LandmarkKind =
  | "skyline"
  | "park"
  | "playground"
  | "hospital"
  | "petrol"
  | "flyover"
  | "temple"
  | "ground"
  | "market"
  | "junction"
  | "residential";

export type LandmarkKit =
  | "promount_towers"
  | "park_green"
  | "playground"
  | "hospital_block"
  | "petrol_bunk"
  | "flyover_span"
  | "marker_only"
  | "traditional_cluster";

export type PNagarLandmark = {
  id: string;
  name: string;
  nameKn?: string;
  kind: LandmarkKind;
  kit: LandmarkKit;
  lat: number;
  lng: number;
  /** Hill / deck height offset in meters for skyline kits */
  elevationM?: number;
  iconic?: boolean;
  blurb: string;
  /** Suggested roadside tree ring radius (m) */
  treeRingM?: number;
  tags: string[];
};

/** Expanded to include Hanumagiri / Promont ridge west of Padmanabhanagar core */
export const PNAGAR_LANDMARKS: PNagarLandmark[] = [
  {
    id: "tata_promount",
    name: "Tata The Promont",
    nameKn: "ಟಾಟಾ ಪ್ರೋಮಾಂಟ್",
    kind: "skyline",
    kit: "promount_towers",
    lat: 12.9206,
    lng: 77.5369,
    elevationM: 42,
    iconic: true,
    blurb:
      "Four white high-rises on Hanumagiri / Banashankari hills — the skyline icon (sunrise/sunset silhouette).",
    treeRingM: 0,
    tags: ["iconic", "skyline", "hanumagiri", "hollywood"],
  },
  {
    id: "hanumagiri_hill",
    name: "Hanumagiri Hills",
    nameKn: "ಹನುಮಗಿರಿ ಬೆಟ್ಟ",
    kind: "temple",
    kit: "marker_only",
    lat: 12.9212,
    lng: 77.5385,
    elevationM: 35,
    iconic: true,
    blurb: "Hill ridge west of Padmanabhanagar; temple crest + scrub slope below Promont.",
    tags: ["hill", "temple", "iconic"],
  },
  {
    id: "banagiri_park",
    name: "Banagiri Park",
    nameKn: "ಬನಗಿರಿ ಪಾರ್ಕ್",
    kind: "park",
    kit: "park_green",
    lat: 12.9229,
    lng: 77.5586,
    blurb: "Neighbourhood park — walking paths, trees, evening crowds.",
    treeRingM: 45,
    tags: ["park", "pleasant", "trees"],
  },
  {
    id: "devegowda_petrol",
    name: "Deve Gowda Petrol Bunk",
    nameKn: "ದೇವೇಗೌಡ ಪೆಟ್ರೋಲ್ ಬಂಕ್",
    kind: "petrol",
    kit: "petrol_bunk",
    lat: 12.92218,
    lng: 77.55995,
    blurb: "Landmark fuel station — repair + local meeting point.",
    treeRingM: 12,
    tags: ["petrol", "junction"],
  },
  {
    id: "devegowda_flyover",
    name: "Deve Gowda Flyover",
    nameKn: "ದೇವೇಗೌಡ ಫ್ಲೈಓವರ್",
    kind: "flyover",
    kit: "flyover_span",
    lat: 12.9221,
    lng: 77.5606,
    elevationM: 8,
    blurb: "Elevated road span near the petrol bunk corridor.",
    tags: ["flyover", "road"],
  },
  {
    id: "yogananda_hospital",
    name: "Yogananda Hospital",
    nameKn: "ಯೋಗಾನಂದ ಆಸ್ಪತ್ರೆ",
    kind: "hospital",
    kit: "hospital_block",
    lat: 12.91797,
    lng: 77.55953,
    blurb: "Local hospital block — queues, ambulances, heal interaction.",
    treeRingM: 18,
    tags: ["hospital", "heal"],
  },
  {
    id: "devegowda_hospital",
    name: "Devegowda Hospital",
    nameKn: "ದೇವೇಗೌಡ ಆಸ್ಪತ್ರೆ",
    kind: "hospital",
    kit: "hospital_block",
    lat: 12.9207,
    lng: 77.55983,
    blurb: "Second major hospital landmark in the neighbourhood.",
    treeRingM: 18,
    tags: ["hospital", "heal"],
  },
  {
    id: "bus_stand",
    name: "Padmanabhanagar Bus Stand",
    nameKn: "ಪದ್ಮನಾಭನಗರ ಬಸ್ ನಿಲ್ದಾಣ",
    kind: "junction",
    kit: "marker_only",
    lat: 12.91874,
    lng: 77.55966,
    blurb: "The bus stops beside Carmel ground on Puttalingaiah Road.",
    tags: ["transit", "mission"],
  },
  {
    id: "isro_layout",
    name: "ISRO Layout Junction",
    nameKn: "ಇಸ್ರೋ ಲೇಔಟ್",
    kind: "junction",
    kit: "marker_only",
    lat: 12.918,
    lng: 77.558,
    blurb: "ISRO Layout junction — arterial connection.",
    tags: ["junction", "mission"],
  },
  {
    id: "uttarahalli_main",
    name: "Uttarahalli Main Road",
    nameKn: "ಉತ್ತರಹಳ್ಳಿ ಮುಖ್ಯ ರಸ್ತೆ",
    kind: "junction",
    kit: "marker_only",
    lat: 12.912,
    lng: 77.553,
    blurb: "Uttarahalli main road approach.",
    tags: ["road", "mission"],
  },
  {
    id: "big_bazaar",
    name: "Big Bazaar Area",
    nameKn: "ಬಿಗ್ ಬಜಾರ್",
    kind: "market",
    kit: "traditional_cluster",
    lat: 12.92,
    lng: 77.56,
    blurb: "Market / commercial cluster with mixed low-rise shops.",
    treeRingM: 20,
    tags: ["market", "mission"],
  },
  {
    id: "banashankari_temple_rd",
    name: "Banashankari Temple Road",
    nameKn: "ಬನಶಂಕರಿ",
    kind: "temple",
    kit: "marker_only",
    lat: 12.925,
    lng: 77.561,
    blurb: "Temple road corridor toward Banashankari.",
    tags: ["temple", "mission"],
  },
  {
    id: "pnagar_core_houses",
    name: "Padmanabhanagar Residential Core",
    nameKn: "ಪದ್ಮನಾಭನಗರ ಮನೆಗಳು",
    kind: "residential",
    kit: "traditional_cluster",
    lat: 12.9185,
    lng: 77.5578,
    blurb: "Dense 2–4 storey traditional / individual houses — pastel walls, terrace tanks, neem trees.",
    treeRingM: 55,
    tags: ["houses", "pleasant", "trees"],
  },
  {
    id: "slv_hotel",
    name: "SLV Hotel Corner",
    nameKn: "ಎಸ್.ಎಲ್.ವಿ ಹೋಟೆಲ್",
    kind: "market",
    kit: "traditional_cluster",
    lat: 12.9181,
    lng: 77.55726,
    blurb: "Iconic Padmanabhanagar breakfast spot — hot thatte idli, crispy benne masala dosa, and red chutney.",
    treeRingM: 15,
    tags: ["eatery", "dosa", "idli", "mission"],
  },
  {
    id: "brahmins_cafe",
    name: "Brahmins Cafe",
    nameKn: "ಬ್ರಾಹ್ಮಿನ್ಸ್ ಕೆಫೆ",
    kind: "market",
    kit: "traditional_cluster",
    lat: 12.91838,
    lng: 77.55905,
    blurb: "Legendary degree filter coffee in brass dabarah-tumbler — retired engineers and morning politics.",
    treeRingM: 12,
    tags: ["cafe", "coffee", "mission"],
  },
  {
    id: "lokis_adda",
    name: "Loki's Corner (Adda)",
    nameKn: "ಲೋಕಿ ಅಡ್ಡಾ",
    kind: "junction",
    kit: "marker_only",
    lat: 12.9166,
    lng: 77.5549,
    blurb: "Shady smoke spot tucked in the road parallel to Agrasen Hospital — gold flake smoke and local gossip.",
    treeRingM: 8,
    tags: ["shady", "smoke", "adda", "mission"],
  },
  {
    id: "carmel_ground",
    name: "Carmel Ground",
    nameKn: "ಕಾರ್ಮೆಲ್ ಗ್ರೌಂಡ್",
    kind: "ground",
    kit: "playground",
    lat: 12.91868,
    lng: 77.5592,
    blurb: "Officially Puttalingaiah Play Ground, beside Carmel School: cricket, cracker stalls, jatre and melas.",
    treeRingM: 25,
    tags: ["ground", "cricket", "satta", "mission"],
  },
  {
    id: "lakshmikanta_mantap",
    name: "Lakshmikanta Mantap",
    nameKn: "ಲಕ್ಷ್ಮೀಕಾಂತ ಮಂಟಪ",
    kind: "market",
    kit: "traditional_cluster",
    lat: 12.91569,
    lng: 77.5569,
    blurb: "Padmanabhanagar flea market (Santhe) venue — push carts, jasmine flowers, vegetables, and gadgets.",
    treeRingM: 20,
    tags: ["market", "flea_market", "santhe", "mission"],
  },
  {
    id: "lakshmikanta_park",
    name: "Lakshmikanta Park",
    nameKn: "ಲಕ್ಷ್ಮೀಕಾಂತ ಪಾರ್ಕ್",
    kind: "park",
    kit: "park_green",
    lat: 12.91825,
    lng: 77.55765,
    blurb: "Pleasant community park — stone walking paths, gazebo, and morning Laughing Club uncles.",
    treeRingM: 40,
    tags: ["park", "walking", "laughing_club", "mission"],
  },
];

export function getLandmark(id: string) {
  return PNAGAR_LANDMARKS.find((l) => l.id === id);
}

export function iconicLandmarks() {
  return PNAGAR_LANDMARKS.filter((l) => l.iconic);
}

export function landmarksByKind(kind: LandmarkKind) {
  return PNAGAR_LANDMARKS.filter((l) => l.kind === kind);
}
