/**
 * Generate living-world NPC spawn anchors for Padmanabhanagar.
 * Pulls parks / hotels / hospitals / temples / schools / bus stops from DB
 * and seeds laughing clubs, queues, vendors, and sidewalk life.
 *
 * Usage:
 *   node scripts/generate_npc_life.js
 *   npm run generate:npcs
 */
import pg from "pg";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import fs from "fs";

const { Client } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../../.env") });

const rawConnUrl = (process.env.SUPABASE_CONNECTION_URL || process.env.SUPABSE_CONNECTION_URL || "");
const dbPass = process.env.SUPABASE_DB_PASS || "";
const connectionString = rawConnUrl.replace("[YOUR-PASSWORD]", dbPass);
if (!connectionString) {
  console.error("Missing DB connection in .env");
  process.exit(1);
}

const south = 12.9038;
const west = 77.5458;
const north = 12.9255;
const east = 77.5670;

function hash(s) {
  let h = 0;
  for (let i = 0; i < String(s).length; i++) h = (h * 31 + String(s).charCodeAt(i)) | 0;
  return Math.abs(h) >>> 0;
}

function centroid(geom) {
  if (!geom?.length) return null;
  let lat = 0, lng = 0;
  geom.forEach((p) => { lat += p.lat; lng += p.lng; });
  return { lat: lat / geom.length, lng: lng / geom.length };
}

function parseGeom(g) {
  if (!g) return null;
  if (typeof g === "string") {
    try { return JSON.parse(g); } catch { return null; }
  }
  return g;
}

function inBbox(lat, lng) {
  return lat >= south && lat <= north && lng >= west && lng <= east;
}

function matchPlaceType(row) {
  const t = `${row.primary_type || ""} ${(row.types || []).join(" ")} ${row.display_name || ""}`.toLowerCase();
  if (/hospital|clinic|doctor|pharma|medical|dental/.test(t)) return "hospital";
  if (/hotel|lodge|guest|residency|pg\b|homestay/.test(t)) return "hotel";
  if (/temple|mandir|mosque|church|worship|mutt|ashram/.test(t)) return "temple";
  if (/school|college|tuition|academy|vidyalaya/.test(t)) return "school";
  if (/restaurant|darshini|hotel\b|cafe|juice|bakery|bar/.test(t)) return "eatery";
  if (/bank|atm|finance/.test(t)) return "bank";
  if (/fuel|petrol|bunk/.test(t)) return "fuel";
  if (/market|provision|kirana|supermarket|mall/.test(t)) return "shop";
  return "poi";
}

async function main() {
  const client = new Client({ connectionString });
  await client.connect();
  console.log("🧍 Generating Padmanabhanagar NPC life anchors...");

  await client.query(`
    CREATE TABLE IF NOT EXISTS npc_spawns (
      id TEXT PRIMARY KEY,
      activity TEXT NOT NULL,
      lat NUMERIC NOT NULL,
      lng NUMERIC NOT NULL,
      radius NUMERIC DEFAULT 4,
      crowd_count INTEGER DEFAULT 4,
      label TEXT,
      schedule TEXT DEFAULT 'day',
      properties JSONB DEFAULT '{}',
      created_at TIMESTAMP DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_npc_spawns_activity ON npc_spawns(activity);
    CREATE INDEX IF NOT EXISTS idx_npc_spawns_loc ON npc_spawns(lat, lng);
  `);

  const spawns = [];

  // ---- Parks / gardens → laughing clubs + walkers ----
  let parks = [];
  try {
    const r = await client.query(`
      SELECT id, use_type, name, geometry FROM land_use
      WHERE use_type IN ('park','garden','recreation_ground','village_green','playground','pitch')
    `);
    parks = r.rows;
  } catch (e) {
    console.warn("land_use missing:", e.message);
  }

  for (const park of parks) {
    const geom = parseGeom(park.geometry);
    const c = centroid(geom);
    if (!c || !inBbox(c.lat, c.lng)) continue;
    const h = hash(park.id);
    // Famous Bangalore vibe: laughing club circle in parks
    spawns.push({
      id: `laugh_${park.id}`,
      activity: "laughing_club",
      lat: c.lat + ((h % 7) - 3) * 0.00002,
      lng: c.lng + ((h % 5) - 2) * 0.00002,
      radius: 3.5,
      crowd_count: 6 + (h % 5),
      label: park.name ? `${park.name} Laughing Club` : "Park Laughing Club",
      schedule: "morning",
      properties: { gesture: "laugh", circle: true, parkId: park.id },
    });
    spawns.push({
      id: `parkwalk_${park.id}`,
      activity: "park_walker",
      lat: c.lat,
      lng: c.lng,
      radius: 12,
      crowd_count: 4 + (h % 4),
      label: park.name || "Park walkers",
      schedule: "day",
      properties: { roam: true },
    });
    if (h % 2 === 0) {
      spawns.push({
        id: `yoga_${park.id}`,
        activity: "yoga_group",
        lat: c.lat - 0.00005,
        lng: c.lng + 0.00004,
        radius: 4,
        crowd_count: 4 + (h % 3),
        label: "Morning yoga",
        schedule: "morning",
        properties: { gesture: "stretch" },
      });
    }
  }

  // ---- Places → hotels, hospitals, temples, schools, eateries ----
  let places = [];
  try {
    const r = await client.query(`SELECT id, display_name, display_name_kn, primary_type, types, lat, lng FROM places`);
    places = r.rows;
  } catch (e) {
    console.warn("places missing:", e.message);
  }

  const byType = { hospital: 0, hotel: 0, temple: 0, school: 0, eatery: 0, bank: 0, fuel: 0, shop: 0, poi: 0 };

  for (const p of places) {
    const lat = parseFloat(p.lat);
    const lng = parseFloat(p.lng);
    if (!inBbox(lat, lng)) continue;
    const kind = matchPlaceType(p);
    byType[kind] = (byType[kind] || 0) + 1;
    const h = hash(p.id);

    if (kind === "hospital") {
      spawns.push({
        id: `hosp_q_${p.id}`,
        activity: "hospital_queue",
        lat, lng,
        radius: 3,
        crowd_count: 5 + (h % 4),
        label: `${p.display_name || "Hospital"} queue`,
        schedule: "day",
        properties: { gesture: "wait", line: true },
      });
      spawns.push({
        id: `hosp_vis_${p.id}`,
        activity: "visitor",
        lat: lat + 0.00003,
        lng: lng - 0.00002,
        radius: 5,
        crowd_count: 3,
        label: "Visitors",
        schedule: "day",
        properties: { roam: true },
      });
    } else if (kind === "hotel") {
      spawns.push({
        id: `hotel_${p.id}`,
        activity: "hotel_entrance",
        lat, lng,
        radius: 3.5,
        crowd_count: 4 + (h % 3),
        label: `${p.display_name || "Hotel"} entrance`,
        schedule: "day",
        properties: { gesture: "talk", luggage: h % 2 === 0 },
      });
    } else if (kind === "temple") {
      spawns.push({
        id: `temple_${p.id}`,
        activity: "temple_devotees",
        lat, lng,
        radius: 4,
        crowd_count: 6 + (h % 5),
        label: p.display_name || "Temple",
        schedule: "day",
        properties: { gesture: "pray", circle: h % 3 === 0 },
      });
    } else if (kind === "school") {
      spawns.push({
        id: `school_${p.id}`,
        activity: "school_gate",
        lat, lng,
        radius: 5,
        crowd_count: 8 + (h % 6),
        label: `${p.display_name || "School"} gate`,
        schedule: "morning",
        properties: { gesture: "talk", kids: true },
      });
    } else if (kind === "eatery") {
      spawns.push({
        id: `eatery_${p.id}`,
        activity: "eatery_crowd",
        lat, lng,
        radius: 2.8,
        crowd_count: 3 + (h % 4),
        label: p.display_name || "Darshini",
        schedule: "day",
        properties: { gesture: "eat", talk: true },
      });
    } else if (kind === "shop" && h % 3 === 0) {
      spawns.push({
        id: `shop_${p.id}`,
        activity: "shop_browse",
        lat, lng,
        radius: 2.5,
        crowd_count: 2 + (h % 3),
        label: p.display_name || "Shop",
        schedule: "day",
        properties: { gesture: "browse" },
      });
    } else if (kind === "bank" && h % 2 === 0) {
      spawns.push({
        id: `atm_${p.id}`,
        activity: "atm_queue",
        lat, lng,
        radius: 2,
        crowd_count: 2 + (h % 3),
        label: "ATM queue",
        schedule: "day",
        properties: { gesture: "wait", line: true },
      });
    }
  }

  // ---- Traffic infra → bus stops ----
  let infra = [];
  try {
    const r = await client.query(`SELECT id, infra_type, lat, lng, properties FROM traffic_infrastructure WHERE infra_type = 'bus_stop'`);
    infra = r.rows;
  } catch { /* optional */ }

  for (const b of infra) {
    const lat = parseFloat(b.lat);
    const lng = parseFloat(b.lng);
    if (!inBbox(lat, lng)) continue;
    const h = hash(b.id);
    spawns.push({
      id: `bus_${b.id}`,
      activity: "bus_stop_wait",
      lat, lng,
      radius: 3,
      crowd_count: 3 + (h % 4),
      label: "BMTC bus stop",
      schedule: "day",
      properties: { gesture: "wait", line: true },
    });
  }

  // ---- Landmark hardcoded life (Padmanabhanagar) ----
  const landmarks = [
    { id: "lm_bus_stand", activity: "bus_stand_crowd", lat: 12.9150, lng: 77.5560, count: 10, label: "Padmanabhanagar Bus Stand", props: { gesture: "wait", line: true } },
    { id: "lm_isro", activity: "junction_crowd", lat: 12.9180, lng: 77.5580, count: 6, label: "ISRO Layout junction", props: { gesture: "talk" } },
    { id: "lm_bigbazaar", activity: "market_crowd", lat: 12.9200, lng: 77.5600, count: 8, label: "Big Bazaar area", props: { gesture: "browse", vendors: true } },
    { id: "lm_devegowda", activity: "petrol_bunk", lat: 12.9175, lng: 77.5555, count: 4, label: "Devegowda Petrol Bunk", props: { gesture: "wait" } },
    { id: "lm_chai_80ft", activity: "chai_stall", lat: 12.9215, lng: 77.5601, count: 5, label: "80 Feet Road chai", props: { gesture: "drink", talk: true } },
    { id: "lm_vendor_spawn", activity: "street_vendor", lat: 12.9214, lng: 77.5600, count: 3, label: "Pushcart vendor", props: { gesture: "vendor" } },
  ];
  for (const lm of landmarks) {
    spawns.push({
      id: lm.id,
      activity: lm.activity,
      lat: lm.lat,
      lng: lm.lng,
      radius: 4,
      crowd_count: lm.count,
      label: lm.label,
      schedule: "day",
      properties: lm.props,
    });
  }

  // ---- Sidewalk seed corridors along residential roads ----
  let roads = [];
  try {
    const r = await client.query(`
      SELECT id, name, geometry, road_type FROM roads
      WHERE road_type IN ('residential','tertiary','secondary','primary','living_street')
      LIMIT 400
    `);
    roads = r.rows;
  } catch { /* optional */ }

  let sidewalkIdx = 0;
  for (const road of roads) {
    if (hash(road.id) % 4 !== 0) continue;
    const geom = parseGeom(road.geometry);
    if (!geom || geom.length < 2) continue;
    const mid = geom[Math.floor(geom.length / 2)];
    if (!inBbox(mid.lat, mid.lng)) continue;
    spawns.push({
      id: `sidewalk_${sidewalkIdx++}`,
      activity: "sidewalk_pedestrian",
      lat: mid.lat,
      lng: mid.lng,
      radius: 8,
      crowd_count: 2 + (hash(road.id) % 3),
      label: road.name || "Sidewalk",
      schedule: "day",
      properties: { roam: true, roadside: true },
    });
    if (sidewalkIdx >= 60) break;
  }

  // Replace all generated rows
  await client.query(`DELETE FROM npc_spawns WHERE id LIKE 'laugh_%' OR id LIKE 'parkwalk_%' OR id LIKE 'yoga_%'
    OR id LIKE 'hosp_%' OR id LIKE 'hotel_%' OR id LIKE 'temple_%' OR id LIKE 'school_%'
    OR id LIKE 'eatery_%' OR id LIKE 'shop_%' OR id LIKE 'atm_%' OR id LIKE 'bus_%'
    OR id LIKE 'lm_%' OR id LIKE 'sidewalk_%'`);

  for (const s of spawns) {
    await client.query(
      `INSERT INTO npc_spawns (id, activity, lat, lng, radius, crowd_count, label, schedule, properties)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (id) DO UPDATE SET
         activity = EXCLUDED.activity,
         lat = EXCLUDED.lat,
         lng = EXCLUDED.lng,
         radius = EXCLUDED.radius,
         crowd_count = EXCLUDED.crowd_count,
         label = EXCLUDED.label,
         schedule = EXCLUDED.schedule,
         properties = EXCLUDED.properties`,
      [
        s.id,
        s.activity,
        s.lat,
        s.lng,
        s.radius,
        s.crowd_count,
        s.label,
        s.schedule,
        JSON.stringify(s.properties || {}),
      ]
    );
  }

  const countRes = await client.query(`
    SELECT activity, COUNT(*)::int AS n, SUM(crowd_count)::int AS people
    FROM npc_spawns GROUP BY activity ORDER BY people DESC
  `);
  console.log("\n✅ NPC spawn anchors written:");
  console.table(countRes.rows);
  console.log(`Total anchors: ${spawns.length}`);
  console.log("Place type hits:", byType);

  // Also write a JSON snapshot for offline / git
  const outDir = path.join(__dirname, "../public/data");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, "npc_spawns.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), spawns }, null, 2)
  );
  console.log("📄 Snapshot → public/data/npc_spawns.json");

  await client.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
