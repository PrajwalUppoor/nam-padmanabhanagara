/**
 * Optional: pull Google/OSM Street View-style reference crops for spawn area
 * and generate matching procedural facades (no NYC glass HDRI).
 *
 * This does NOT require Street View API — it bakes place-named shopfronts
 * from the places table. For real photos, use ingest_streetview.js separately.
 *
 * Usage: node scripts/generate_pnagar_from_places.js
 */
import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(__dirname, "generate_padmanabhanagar_assets.js");

const child = spawn(process.execPath, [script, "--with-places", "--seed-db"], {
  stdio: "inherit",
  cwd: path.join(__dirname, ".."),
});

child.on("exit", (code) => process.exit(code ?? 0));
