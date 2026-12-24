/**
 * Bake Padmanabhanagar-realistic textures to public/textures/pnagar/
 * Uses Playwright Chromium canvas (supports Kannada fonts).
 *
 * Usage:
 *   node scripts/generate_padmanabhanagar_assets.js
 *   node scripts/generate_padmanabhanagar_assets.js --with-places
 *   node scripts/generate_padmanabhanagar_assets.js --seed-db
 */
import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import dotenv from "dotenv";
import pg from "pg";
import {
  ASSET_RECIPES,
  drawPnagarFacade,
  drawAsphalt,
  drawSidewalk,
  drawLateriteGround,
  drawCompoundWall,
  drawMangaloreRoof,
  SHOP_SIGNS,
  pickColor,
  classifyBuilding,
  hashStr,
} from "./lib/pnagarAssets.js";

const { Client } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../../.env") });

const OUT_DIR = path.join(__dirname, "../public/textures/pnagar");
const SIZE = 512;
const args = new Set(process.argv.slice(2));

async function loadPlaces(limit = 40) {
  const raw = (process.env.SUPABASE_CONNECTION_URL || process.env.SUPABSE_CONNECTION_URL || "");
  const pass = process.env.SUPABASE_DB_PASS || "";
  const connectionString = raw.replace("[YOUR-PASSWORD]", pass);
  if (!connectionString) return [];
  const client = new Client({ connectionString });
  try {
    await client.connect();
    const res = await client.query(
      `SELECT id, display_name, display_name_kn, primary_type
       FROM places
       WHERE display_name IS NOT NULL
       ORDER BY rating DESC NULLS LAST
       LIMIT $1`,
      [limit]
    );
    return res.rows;
  } catch (e) {
    console.warn("⚠️  Could not load places:", e.message);
    return [];
  } finally {
    await client.end().catch(() => {});
  }
}

async function seedTextureLibrary(manifest) {
  const raw = (process.env.SUPABASE_CONNECTION_URL || process.env.SUPABSE_CONNECTION_URL || "");
  const pass = process.env.SUPABASE_DB_PASS || "";
  const connectionString = raw.replace("[YOUR-PASSWORD]", pass);
  if (!connectionString) {
    console.warn("⚠️  No DB — skip texture_library seed");
    return;
  }
  const client = new Client({ connectionString });
  await client.connect();
  try {
    for (const item of manifest.assets) {
      const filePath = path.join(OUT_DIR, item.file);
      if (!fs.existsSync(filePath)) continue;
      const b64 = fs.readFileSync(filePath).toString("base64");
      const dataUri = `data:image/png;base64,${b64}`;
      await client.query(
        `INSERT INTO texture_library (id, texture_type, base64_data, width, height, file_size_bytes, source_api)
         VALUES ($1, $2, $3, $4, $4, $5, 'pnagar_generator')
         ON CONFLICT (id) DO UPDATE SET
           base64_data = EXCLUDED.base64_data,
           width = EXCLUDED.width,
           height = EXCLUDED.height,
           file_size_bytes = EXCLUDED.file_size_bytes,
           source_api = EXCLUDED.source_api`,
        [item.id, item.kind === "facade" ? "facade" : item.kind, dataUri, SIZE, Buffer.byteLength(b64)]
      );
    }
    console.log(`📦 Seeded ${manifest.assets.length} rows into texture_library`);
  } finally {
    await client.end();
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  console.log("🎨 Generating Padmanabhanagar assets →", OUT_DIR);

  let places = [];
  if (args.has("--with-places")) {
    places = await loadPlaces(48);
    console.log(`📍 Loaded ${places.length} place names for shopfronts`);
  }

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });

  // Inject drawing library + Noto Kannada
  await page.addStyleTag({
    content: `
      @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Kannada:wght@700&display=swap');
      html, body { margin: 0; background: #000; }
      canvas { display: block; }
    `,
  });

  // Expose draw functions by evaluating the module source in-page
  const libPath = path.join(__dirname, "lib/pnagarAssets.js");
  const libUrl = pathToFileURL(libPath).href;
  await page.goto("about:blank");
  await page.addScriptTag({
    content: `
      window.__PN = {};
      window.__drawReady = (async () => {
        const mod = await import(${JSON.stringify(libUrl)});
        window.__PN = mod;
        return true;
      })();
    `,
  });

  // file:// import may be blocked — inline the functions instead
  const libSrc = fs.readFileSync(libPath, "utf8")
    .replace(/^export /gm, "")
    .replace(/export \{[^}]+\};?/g, "");
  await page.setContent(`<!DOCTYPE html><html><head>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Kannada:wght@700&display=swap" rel="stylesheet">
    <style>body{margin:0}canvas{display:block}</style>
  </head><body>
    <canvas id="c" width="${SIZE}" height="${SIZE}"></canvas>
    <script>
      ${libSrc}
      window.drawPnagarFacade = drawPnagarFacade;
      window.drawAsphalt = drawAsphalt;
      window.drawSidewalk = drawSidewalk;
      window.drawLateriteGround = drawLateriteGround;
      window.drawCompoundWall = drawCompoundWall;
      window.drawMangaloreRoof = drawMangaloreRoof;
      window.SHOP_SIGNS = SHOP_SIGNS;
      window.pickColor = pickColor;
    </script>
  </body></html>`);

  await page.waitForTimeout(800); // font load

  const baked = [];

  async function bake(id, drawCall) {
    await page.evaluate(
      ({ size, call }) => {
        const canvas = document.getElementById("c");
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, size, size);
        // eslint-disable-next-line no-new-func
        const fn = new Function("ctx", "size", call);
        fn(ctx, size);
      },
      { size: SIZE, call: drawCall }
    );
    const buf = await page.locator("#c").screenshot({ type: "png" });
    const file = `${id}.png`;
    fs.writeFileSync(path.join(OUT_DIR, file), buf);
    baked.push({ id, file, kind: id.split("_")[0] === "facade" ? "facade" : id.split("_")[0] });
    console.log("  ✓", file);
  }

  // Core recipe set
  for (const r of ASSET_RECIPES) {
    if (r.kind === "facade") {
      await bake(
        r.id,
        `drawPnagarFacade(ctx, { size, type: ${JSON.stringify(r.type)}, color: ${JSON.stringify(r.color)}, seed: ${JSON.stringify(r.seed)} });`
      );
    } else if (r.kind === "asphalt") {
      await bake(r.id, `drawAsphalt(ctx, size);`);
    } else if (r.kind === "sidewalk") {
      await bake(r.id, `drawSidewalk(ctx, size);`);
    } else if (r.kind === "laterite") {
      await bake(r.id, `drawLateriteGround(ctx, size);`);
    } else if (r.kind === "compound") {
      await bake(r.id, `drawCompoundWall(ctx, size);`);
    } else if (r.kind === "roof") {
      await bake(r.id, `drawMangaloreRoof(ctx, size);`);
    }
  }

  // Extra commercial variants from real place names
  for (let i = 0; i < Math.min(places.length, 24); i++) {
    const p = places[i];
    const id = `facade_place_${String(i).padStart(2, "0")}`;
    const type = classifyBuilding({}, p.primary_type || "shop");
    const facadeType = ["temple", "school", "hospital", "commercial"].includes(type) ? type : "commercial";
    const color = pickColor(p.id || p.display_name);
    const en = String(p.display_name || "SHOP").slice(0, 18).toUpperCase();
    const kn = String(p.display_name_kn || "").slice(0, 16);
    await bake(
      id,
      `drawPnagarFacade(ctx, { size, type: ${JSON.stringify(facadeType)}, color: ${JSON.stringify(color)}, seed: ${JSON.stringify(p.id)}, signEn: ${JSON.stringify(en)}, signKn: ${JSON.stringify(kn)} });`
    );
    baked[baked.length - 1].placeId = p.id;
    baked[baked.length - 1].placeName = p.display_name;
  }

  // Color atlas — one residential per palette color for variety
  for (let i = 0; i < 8; i++) {
    const id = `facade_palette_${i}`;
    const color = pickColor(`palette_${i}`);
    await bake(
      id,
      `drawPnagarFacade(ctx, { size, type: "residential", color: ${JSON.stringify(color)}, seed: "pal${i}" });`
    );
  }

  await browser.close();

  const manifest = {
    generatedAt: new Date().toISOString(),
    neighborhood: "Padmanabhanagar, Bengaluru",
    size: SIZE,
    notes:
      "South Bangalore plaster facades, Kannada+English shop boards, laterite ground, Mangalore roof — not NYC glass.",
    assets: baked.map((b) => ({
      id: b.id,
      file: b.file,
      url: `/textures/pnagar/${b.file}`,
      kind: b.kind || "facade",
      placeId: b.placeId,
      placeName: b.placeName,
    })),
    mapping: {
      residential: baked.filter((b) => b.id.includes("residential") || b.id.includes("palette")).map((b) => `/textures/pnagar/${b.file}`),
      commercial: baked.filter((b) => b.id.includes("commercial") || b.id.includes("place_")).map((b) => `/textures/pnagar/${b.file}`),
      apartments: baked.filter((b) => b.id.includes("apartments")).map((b) => `/textures/pnagar/${b.file}`),
      temple: ["/textures/pnagar/facade_temple_01.png"],
      school: ["/textures/pnagar/facade_school_01.png"],
      hospital: ["/textures/pnagar/facade_hospital_01.png"],
      government: ["/textures/pnagar/facade_government_01.png"],
      asphalt: "/textures/pnagar/road_asphalt.png",
      sidewalk: "/textures/pnagar/road_sidewalk.png",
      laterite: "/textures/pnagar/ground_laterite.png",
      compound: "/textures/pnagar/wall_compound.png",
      roof: "/textures/pnagar/roof_mangalore.png",
    },
  };

  fs.writeFileSync(path.join(OUT_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));
  console.log(`\n✅ Wrote ${baked.length} textures + manifest.json`);

  if (args.has("--seed-db")) {
    await seedTextureLibrary(manifest);
  }

  console.log(`
Next:
  1. Restart Vite / hard-refresh the game
  2. Buildings will load /textures/pnagar/*.png (Padmanabhanagar look)
  3. Optional: node scripts/generate_padmanabhanagar_assets.js --with-places --seed-db
`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
