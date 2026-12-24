/**
 * OSM + MapLibre-style realism ingest for Padmanabhanagar.
 * Fetches Overpass (OpenStreetMap) features, seeds Garden City canopy,
 * stores barriers/water/landuse, refreshes places from OSM tags.
 *
 * Usage: node scripts/ingest_osm_realism.js
 */
import pg from "pg";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const { Client } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../../.env") });

const rawConnUrl = (process.env.SUPABASE_CONNECTION_URL || process.env.SUPABSE_CONNECTION_URL || "");
const dbPass = process.env.SUPABASE_DB_PASS || "";
const connectionString = rawConnUrl.replace("[YOUR-PASSWORD]", dbPass);
if (!connectionString) {
  console.error("Missing SUPABSE_CONNECTION_URL / SUPABASE_DB_PASS in .env");
  process.exit(1);
}

const south = 12.9038;
const west = 77.5458;
const north = 12.9255;
const east = 77.5670;

const colorPalette = {
  residential: ["#FFF8DC", "#FFE5B4", "#FAEBD7", "#FFF5EE", "#F5F5DC", "#FFE4E1", "#E8F5E9", "#FFF0E6"],
  commercial: ["#E0F7FA", "#FCE4EC", "#FFF3E0", "#E8EAF6", "#F3E5F5", "#FFFDE7"],
  temple: ["#FFD54F", "#FF8F00", "#FFA726", "#FFB74D"],
  school: ["#E3F2FD", "#BBDEFB", "#90CAF9"],
  hospital: ["#E8F5E9", "#C8E6C9", "#FFFFFF"],
  government: ["#D7CCC8", "#BCAAA4", "#8D6E63"],
};

function getColorForType(tags) {
  if (tags["building:colour"]) return { color: tags["building:colour"], source: "osm_tag" };
  if (tags["building:color"]) return { color: tags["building:color"], source: "osm_tag" };
  const amenity = tags.amenity || "";
  const shop = tags.shop || "";
  const building = tags.building || "";
  if (["temple", "place_of_worship"].includes(amenity) || tags.religion) {
    const p = colorPalette.temple;
    return { color: p[Math.floor(Math.random() * p.length)], source: "type_inferred" };
  }
  if (["school", "college", "university"].includes(amenity)) {
    const p = colorPalette.school;
    return { color: p[Math.floor(Math.random() * p.length)], source: "type_inferred" };
  }
  if (["hospital", "clinic", "doctors"].includes(amenity)) {
    const p = colorPalette.hospital;
    return { color: p[Math.floor(Math.random() * p.length)], source: "type_inferred" };
  }
  if (shop || ["commercial", "retail", "office", "supermarket"].includes(building)) {
    const p = colorPalette.commercial;
    return { color: p[Math.floor(Math.random() * p.length)], source: "type_inferred" };
  }
  if (["government", "public"].includes(building)) {
    const p = colorPalette.government;
    return { color: p[Math.floor(Math.random() * p.length)], source: "type_inferred" };
  }
  const p = colorPalette.residential;
  return { color: p[Math.floor(Math.random() * p.length)], source: "procedural" };
}

function getCentroid(geometry) {
  let latSum = 0, lngSum = 0;
  geometry.forEach((pt) => { latSum += pt.lat; lngSum += pt.lng; });
  return { lat: latSum / geometry.length, lng: lngSum / geometry.length };
}

function getBounds(geometry) {
  let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
  geometry.forEach((pt) => {
    if (pt.lat < minLat) minLat = pt.lat;
    if (pt.lat > maxLat) maxLat = pt.lat;
    if (pt.lng < minLng) minLng = pt.lng;
    if (pt.lng > maxLng) maxLng = pt.lng;
  });
  return { minLat, maxLat, minLng, maxLng };
}

function toGeom(el) {
  if (!el.geometry) return null;
  return el.geometry.map((pt) => ({ lat: pt.lat, lng: pt.lon }));
}

/** Deterministic hash for procedural placement */
function hash2(a, b) {
  let h = (Math.floor(a * 1e5) * 73856093) ^ (Math.floor(b * 1e5) * 19349663);
  return Math.abs(h) >>> 0;
}

async function fetchOSMData() {
  console.log("📡 Fetching OSM (Overpass) for Padmanabhanagar bbox...");
  // Rich query mirroring MapLibre vector layers: buildings, transport, landuse, parks, water, barriers, POIs
  const query = `[out:json][timeout:180];
(
  way["building"](${south},${west},${north},${east});
  relation["building"](${south},${west},${north},${east});
  way["highway"](${south},${west},${north},${east});
  way["highway"="footway"](${south},${west},${north},${east});
  way["highway"="path"](${south},${west},${north},${east});
  way["highway"="steps"](${south},${west},${north},${east});
  way["highway"="cycleway"](${south},${west},${north},${east});
  node["natural"="tree"](${south},${west},${north},${east});
  way["natural"="tree_row"](${south},${west},${north},${east});
  way["natural"="wood"](${south},${west},${north},${east});
  way["natural"="scrub"](${south},${west},${north},${east});
  way["natural"="water"](${south},${west},${north},${east});
  way["waterway"](${south},${west},${north},${east});
  way["landuse"](${south},${west},${north},${east});
  way["leisure"](${south},${west},${north},${east});
  way["barrier"](${south},${west},${north},${east});
  node["amenity"](${south},${west},${north},${east});
  way["amenity"](${south},${west},${north},${east});
  node["shop"](${south},${west},${north},${east});
  way["shop"](${south},${west},${north},${east});
  node["tourism"](${south},${west},${north},${east});
  node["highway"="traffic_signals"](${south},${west},${north},${east});
  node["highway"="bus_stop"](${south},${west},${north},${east});
  node["traffic_calming"](${south},${west},${north},${east});
  node["highway"="street_lamp"](${south},${west},${north},${east});
  node["power"="tower"](${south},${west},${north},${east});
  node["amenity"="fuel"](${south},${west},${north},${east});
  node["amenity"="atm"](${south},${west},${north},${east});
  node["amenity"="parking"](${south},${west},${north},${east});
  way["amenity"="parking"](${south},${west},${north},${east});
);
out body geom;`;

  const response = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    body: query,
    headers: {
      "Content-Type": "text/plain",
      "User-Agent": "GTAPadmanabhnagarRealism/3.0 (local ingest; contact: map3d)",
    },
  });
  if (!response.ok) {
    throw new Error(`Overpass ${response.status}: ${await response.text()}`);
  }
  const data = await response.json();
  return data.elements || [];
}

/**
 * Sample MapLibre-compatible raster tiles (OSM) so the in-game radar
 * matches the same OpenStreetMap basemap MapLibre apps typically use.
 */
function latLngToTile(lat, lng, zoom) {
  const n = Math.pow(2, zoom);
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  );
  return { x, y };
}

async function refreshMapTiles(client) {
  console.log("🗺️  Refreshing OSM/MapLibre-style raster tiles for minimap...");
  const z = 16;
  const center = latLngToTile((south + north) / 2, (west + east) / 2, z);
  const grid = 2;
  let ok = 0;
  let fail = 0;
  for (let dx = -grid; dx <= grid; dx++) {
    for (let dy = -grid; dy <= grid; dy++) {
      const x = center.x + dx;
      const y = center.y + dy;
      try {
        const url = `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
        const res = await fetch(url, {
          headers: {
            "User-Agent": "GTAPadmanabhanagar/3.0 (local realism ingest)",
            Accept: "image/png",
          },
        });
        if (!res.ok) {
          fail++;
          continue;
        }
        const buf = Buffer.from(await res.arrayBuffer());
        const b64 = `data:image/png;base64,${buf.toString("base64")}`;
        await client.query(
          `INSERT INTO map_tiles (zoom, tile_x, tile_y, base64_data)
           VALUES ($1,$2,$3,$4)
           ON CONFLICT (zoom, tile_x, tile_y) DO UPDATE SET base64_data = EXCLUDED.base64_data`,
          [z, x, y, b64]
        );
        ok++;
        await new Promise((r) => setTimeout(r, 400));
      } catch {
        fail++;
      }
    }
  }
  console.log(`   Saved ${ok} OSM tiles (${fail} failed), center=${center.x},${center.y}`);
}

async function insertBatch(client, table, columns, rows, conflictId) {
  if (rows.length === 0) return;
  const batchSize = 40;
  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize);
    const colCount = columns.length;
    const queryParts = [];
    const values = [];
    chunk.forEach((row, index) => {
      const offset = index * colCount;
      const placeholders = columns.map((_, ci) => `$${offset + ci + 1}`).join(", ");
      queryParts.push(`(${placeholders})`);
      columns.forEach((_, ci) => values.push(row[ci]));
    });
    const updateCols = columns
      .filter((c) => c !== conflictId)
      .map((c) => `${c} = EXCLUDED.${c}`)
      .join(", ");
    const sql = `INSERT INTO ${table} (${columns.join(", ")}) VALUES ${queryParts.join(", ")} ON CONFLICT (${conflictId}) DO UPDATE SET ${updateCols}`;
    await client.query(sql, values);
  }
}

function seedTreesAlongRoads(roads, existingTrees, targetCount = 900) {
  const seeded = [];
  const seen = new Set(existingTrees.map((t) => `${(+t[1]).toFixed(5)}_${(+t[2]).toFixed(5)}`));
  let id = 0;
  for (const road of roads) {
    const geom = typeof road[2] === "string" ? JSON.parse(road[2]) : null;
    if (!geom || geom.length < 2) continue;
    const roadType = road[3];
    // Prefer residential / tertiary for canopy (Garden City feel)
    if (!["residential", "tertiary", "unclassified", "living_street", "service"].includes(roadType)) {
      continue;
    }
    const spacing = 0.00022; // ~24m in lat degrees
    for (let i = 0; i < geom.length - 1; i++) {
      const a = geom[i];
      const b = geom[i + 1];
      const dLat = b.lat - a.lat;
      const dLng = b.lng - a.lng;
      const segLen = Math.hypot(dLat, dLng);
      if (segLen < 1e-6) continue;
      const steps = Math.max(1, Math.floor(segLen / spacing));
      const nx = -dLng / segLen;
      const ny = dLat / segLen;
      const offset = 0.000045; // ~5m off centerline onto shoulder
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        for (const side of [-1, 1]) {
          const lat = a.lat + dLat * t + ny * offset * side;
          const lng = a.lng + dLng * t + nx * offset * side;
          if (lat < south || lat > north || lng < west || lng > east) continue;
          const key = `${lat.toFixed(5)}_${lng.toFixed(5)}`;
          if (seen.has(key)) continue;
          // Skip some for natural irregularity
          if (hash2(lat, lng) % 5 === 0) continue;
          seen.add(key);
          const h = 5 + (hash2(lat, lng) % 7);
          const species = hash2(lng, lat) % 8 === 0 ? "gulmohar" : hash2(lat, lng) % 3 === 0 ? "rain_tree" : "neem";
          seeded.push([`seed_tree_${id++}`, lat, lng, species, h, false]);
          if (existingTrees.length + seeded.length >= targetCount) return seeded;
        }
      }
    }
  }
  return seeded;
}

function sampleTreesInPolygon(geom, useType, startId) {
  const trees = [];
  if (!geom || geom.length < 3) return trees;
  const bounds = getBounds(geom);
  const area =
    Math.max(0.00001, bounds.maxLat - bounds.minLat) *
    Math.max(0.00001, bounds.maxLng - bounds.minLng);
  // Parks/wood denser; residential landuse lighter
  const density = useType === "wood" || useType === "park" || useType === "garden" ? 18000 : 6000;
  const count = Math.min(40, Math.max(2, Math.floor(area * density)));
  let id = startId;
  for (let i = 0; i < count; i++) {
    const h = hash2(bounds.minLat + i, bounds.minLng + i * 1.7);
    const lat = bounds.minLat + ((h % 1000) / 1000) * (bounds.maxLat - bounds.minLat);
    const lng = bounds.minLng + (((h >> 10) % 1000) / 1000) * (bounds.maxLng - bounds.minLng);
    // Rough point-in-bbox only (fast); good enough for canopy fill
    trees.push([
      `park_tree_${id++}`,
      lat,
      lng,
      useType === "park" ? "park_tree" : "woodland",
      4 + (h % 8),
      false,
    ]);
  }
  return trees;
}

async function main() {
  console.log("🔧 Connecting to Supabase Postgres...");
  const client = new Client({ connectionString });
  await client.connect();

  try {
    // Ensure unique constraint for map tiles upsert
    await client.query(`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'map_tiles_zoom_tile_x_tile_y_key'
        ) THEN
          ALTER TABLE map_tiles ADD CONSTRAINT map_tiles_zoom_tile_x_tile_y_key UNIQUE (zoom, tile_x, tile_y);
        END IF;
      EXCEPTION WHEN others THEN NULL;
      END $$;
    `).catch(() => {});

    const elements = await fetchOSMData();
    console.log(`✅ Fetched ${elements.length} OSM elements`);

    const buildings = [];
    const roads = [];
    const trees = [];
    const trafficInfra = [];
    const landUseZones = [];
    const places = [];

    for (const el of elements) {
      const tags = el.tags || {};

      if (tags.building && el.geometry && el.geometry.length >= 3) {
        const geom = toGeom(el);
        const bounds = getBounds(geom);
        let heightVal = parseFloat(tags.height || "");
        const levelsVal = parseInt(tags["building:levels"] || "", 10);
        if (isNaN(heightVal)) {
          heightVal = !isNaN(levelsVal) ? levelsVal * 3 : tags.building === "yes" ? 9 : 10;
        }
        const { color, source: colorSource } = getColorForType(tags);
        let buildingType = tags.building;
        if (tags.amenity) buildingType = tags.amenity;
        if (tags.shop) buildingType = `shop_${tags.shop}`;
        const facadeTexId = `procedural_facade_${color.replace("#", "")}`;
        buildings.push([
          `building_${el.id}`,
          tags.name || null,
          JSON.stringify(geom),
          heightVal,
          !isNaN(levelsVal) ? levelsVal : Math.ceil(heightVal / 3),
          buildingType,
          facadeTexId,
          color,
          JSON.stringify(bounds),
          JSON.stringify(tags),
          tags["name:kn"] || null,
          tags["roof:shape"] || "flat",
          tags["building:material"] || null,
          colorSource,
        ]);
        continue;
      }

      if (tags.highway && el.geometry && el.geometry.length >= 2) {
        if (["traffic_signals", "bus_stop", "street_lamp", "crossing"].includes(tags.highway)) continue;
        const geom = toGeom(el);
        const lanes =
          parseInt(tags.lanes) ||
          (["primary", "secondary", "trunk"].includes(tags.highway) ? 4 :
            ["tertiary", "residential"].includes(tags.highway) ? 2 : 2);
        roads.push([
          `road_${el.id}`,
          tags.name || null,
          JSON.stringify(geom),
          tags.highway,
          lanes,
          "procedural_asphalt",
          tags.surface || "asphalt",
          tags.lit === "yes",
          tags.sidewalk || (["footway", "path", "steps"].includes(tags.highway) ? "no" : "both"),
          tags["name:kn"] || null,
        ]);
        continue;
      }

      if (el.type === "node" && tags.natural === "tree") {
        trees.push([
          `tree_${el.id}`,
          el.lat,
          el.lon,
          tags.species || tags.genus || "generic",
          parseFloat(tags.height) || 6.0,
          false,
        ]);
        continue;
      }

      // Tree rows → sample points along the line
      if (tags.natural === "tree_row" && el.geometry && el.geometry.length >= 2) {
        const geom = toGeom(el);
        for (let i = 0; i < geom.length; i += Math.max(1, Math.floor(geom.length / 8))) {
          const pt = geom[i];
          trees.push([`tree_row_${el.id}_${i}`, pt.lat, pt.lng, "tree_row", 7, false]);
        }
        continue;
      }

      if (
        el.type === "node" &&
        (tags.highway === "traffic_signals" ||
          tags.highway === "bus_stop" ||
          tags.traffic_calming ||
          tags.highway === "street_lamp" ||
          tags.power === "tower" ||
          tags.amenity === "fuel" ||
          tags.amenity === "atm")
      ) {
        let infraType = "unknown";
        if (tags.highway === "traffic_signals") infraType = "traffic_signal";
        else if (tags.highway === "bus_stop") infraType = "bus_stop";
        else if (tags.traffic_calming) infraType = "speed_bump";
        else if (tags.highway === "street_lamp") infraType = "street_lamp";
        else if (tags.power === "tower") infraType = "power_tower";
        else if (tags.amenity === "fuel") infraType = "fuel_station";
        else if (tags.amenity === "atm") infraType = "atm";
        trafficInfra.push([`infra_${el.id}`, infraType, el.lat, el.lon, JSON.stringify(tags), null]);
        continue;
      }

      // Compound walls / fences
      if (tags.barrier && el.geometry && el.geometry.length >= 2) {
        const geom = toGeom(el);
        const c = getCentroid(geom);
        const height =
          tags.barrier === "wall" || tags.barrier === "city_wall" ? 2.2 :
          tags.barrier === "fence" ? 1.4 : 1.6;
        trafficInfra.push([
          `barrier_${el.id}`,
          "barrier",
          c.lat,
          c.lng,
          JSON.stringify({ ...tags, geometry: geom, height }),
          null,
        ]);
        continue;
      }

      // Water bodies
      if (
        (tags.natural === "water" || tags.waterway === "riverbank" || tags.water) &&
        el.geometry &&
        el.geometry.length >= 3
      ) {
        const geom = toGeom(el);
        landUseZones.push([
          `water_${el.id}`,
          "water",
          JSON.stringify(geom),
          tags.name || null,
          JSON.stringify(tags),
        ]);
        continue;
      }

      if (tags.landuse && el.geometry && el.geometry.length >= 3) {
        const geom = toGeom(el);
        landUseZones.push([
          `landuse_${el.id}`,
          tags.landuse,
          JSON.stringify(geom),
          tags.name || null,
          JSON.stringify(tags),
        ]);
        if (["forest", "wood", "orchard", "recreation_ground", "village_green"].includes(tags.landuse)) {
          trees.push(...sampleTreesInPolygon(geom, tags.landuse, trees.length + 10000));
        }
        continue;
      }

      if (tags.leisure && el.geometry && el.geometry.length >= 3) {
        const geom = toGeom(el);
        landUseZones.push([
          `leisure_${el.id}`,
          tags.leisure,
          JSON.stringify(geom),
          tags.name || null,
          JSON.stringify(tags),
        ]);
        if (["park", "garden", "playground", "pitch"].includes(tags.leisure)) {
          trees.push(...sampleTreesInPolygon(geom, tags.leisure, trees.length + 20000));
        }
        continue;
      }

      // Named POIs → places table (MapLibre "poi" layer equivalent)
      if (
        el.type === "node" &&
        tags.name &&
        (tags.amenity || tags.shop || tags.tourism || tags.leisure)
      ) {
        const primary =
          tags.amenity || tags.shop || tags.tourism || tags.leisure || "poi";
        places.push([
          `place_osm_${el.id}`,
          tags.name,
          tags["name:kn"] || null,
          primary,
          [primary],
          el.lat,
          el.lon,
          null,
          null,
          tags["addr:full"] || tags["addr:street"] || null,
          null,
          null,
        ]);
      }
    }

    // Seed roadside canopy — OSM trees in Bangalore are sparse
    console.log(`🌳 OSM trees so far: ${trees.length} — seeding roadside canopy...`);
    const seeded = seedTreesAlongRoads(roads, trees, 950);
    trees.push(...seeded);
    console.log(`   +${seeded.length} roadside trees (Garden City fill)`);

    // Texture library seed
    console.log("🎨 Seeding facade textures...");
    const allColors = new Set();
    Object.values(colorPalette).flat().forEach((c) => allColors.add(c));
    buildings.forEach((b) => allColors.add(b[7]));
    for (const color of allColors) {
      const facadeId = `procedural_facade_${color.replace("#", "")}`;
      await client.query(
        `INSERT INTO texture_library (id, texture_type, base64_data, width, height, file_size_bytes, source_api)
         VALUES ($1,'facade',$2,256,256,12000,'procedural') ON CONFLICT (id) DO NOTHING`,
        [facadeId, `PROCDATA_FACADE:${color}`]
      );
    }
    await client.query(
      `INSERT INTO texture_library (id, texture_type, base64_data, width, height, file_size_bytes, source_api)
       VALUES ('procedural_asphalt','road','PROCDATA_ASPHALT',256,256,12000,'procedural') ON CONFLICT (id) DO NOTHING`
    );

    // Clear old procedural seed trees so re-runs don't duplicate forever
    await client.query(`DELETE FROM vegetation WHERE id LIKE 'seed_tree_%' OR id LIKE 'park_tree_%'`);

    console.log(`🏢 Buildings: ${buildings.length}`);
    await insertBatch(
      client,
      "buildings",
      ["id", "name", "geometry", "height", "levels", "building_type", "facade_texture_id", "color", "bounds", "osm_tags", "name_kn", "roof_shape", "material", "color_source"],
      buildings,
      "id"
    );

    console.log(`🛣️  Roads: ${roads.length}`);
    await insertBatch(
      client,
      "roads",
      ["id", "name", "geometry", "road_type", "lanes", "texture_id", "surface", "lit", "sidewalk", "name_kn"],
      roads,
      "id"
    );

    console.log(`🌳 Vegetation: ${trees.length}`);
    await insertBatch(
      client,
      "vegetation",
      ["id", "lat", "lng", "tree_type", "height", "user_placed"],
      trees,
      "id"
    );

    console.log(`🚦 Traffic / barriers: ${trafficInfra.length}`);
    await insertBatch(
      client,
      "traffic_infrastructure",
      ["id", "infra_type", "lat", "lng", "properties", "nearest_road_id"],
      trafficInfra,
      "id"
    );

    console.log(`🗺️  Land use / water: ${landUseZones.length}`);
    await insertBatch(
      client,
      "land_use",
      ["id", "use_type", "geometry", "name", "properties"],
      landUseZones,
      "id"
    );

    if (places.length) {
      console.log(`📍 OSM places: ${places.length}`);
      await insertBatch(
        client,
        "places",
        [
          "id",
          "display_name",
          "display_name_kn",
          "primary_type",
          "types",
          "lat",
          "lng",
          "rating",
          "opening_hours",
          "formatted_address",
          "photo_references",
          "matched_building_id",
        ],
        places,
        "id"
      );
    }

    await refreshMapTiles(client);

    const counts = await client.query(`
      SELECT
        (SELECT COUNT(*)::int FROM buildings) AS buildings,
        (SELECT COUNT(*)::int FROM roads) AS roads,
        (SELECT COUNT(*)::int FROM vegetation) AS vegetation,
        (SELECT COUNT(*)::int FROM traffic_infrastructure) AS traffic,
        (SELECT COUNT(*)::int FROM land_use) AS land_use,
        (SELECT COUNT(*)::int FROM places) AS places,
        (SELECT COUNT(*)::int FROM map_tiles) AS map_tiles
    `);
    console.log("\n✅ Realism ingest complete. DB counts:");
    console.table(counts.rows[0]);
  } catch (err) {
    console.error("❌ Ingest failed:", err);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main();
