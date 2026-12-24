/**
 * Sync Bengaluru vehicle GLBs from repo root → map3d/public
 * with short public URLs used by traffic + parked vehicles.
 *
 * Usage: node scripts/sync_vehicle_assets.js
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const publicDir = path.resolve(__dirname, "../public");

/** source (repo root) → public filename */
const MAP = [
  ["2021_tata_safari.glb", "safari.glb"],
  ["2022_hyundai_i20_n_line.glb", "i20.glb"],
  ["2022_maruti_suzuki_vitara_brezza.glb", "brezza.glb"],
  ["2023_hyundai_creta.glb", "creta.glb"],
  ["2024_maruti_suzuki_alto_k10_vxi.glb", "alto.glb"],
  ["auto_rickshaw_green.glb", "auto.glb"],
  ["bike_-_royal_enfield.glb", "bullet.glb"],
  ["maruti_800_ac.glb", "maruti800.glb"],
  ["hyundai_hl975a_wheel_loader.glb", "loader.glb"],
  ["rx115.glb", "rx115.glb"],
  ["tata_nano.glb", "nano.glb"],
  ["tata_punch.glb", "tatapunch.glb"],
  ["tata_tiago.glb", "tiago.glb"],
  ["wagon_r.glb", "wagonr.glb"],
  ["bmtc-bus-pnagar.glb", "bus.glb"],
  ["bmw_m3_need_for_speed_most_wanted.glb", "bmw.glb"],
  ["mens_bicycle.glb", "bicycle.glb"],
];

fs.mkdirSync(publicDir, { recursive: true });

let copied = 0;
let skipped = 0;
for (const [srcName, destName] of MAP) {
  const src = path.join(repoRoot, srcName);
  const dest = path.join(publicDir, destName);
  if (!fs.existsSync(src)) {
    console.warn(`  ✗ missing source: ${srcName}`);
    continue;
  }
  const srcStat = fs.statSync(src);
  if (fs.existsSync(dest) && fs.statSync(dest).size === srcStat.size) {
    console.log(`  · up-to-date ${destName} (${(srcStat.size / 1e6).toFixed(1)} MB)`);
    skipped++;
    continue;
  }
  fs.copyFileSync(src, dest);
  console.log(`  ✓ ${srcName} → public/${destName} (${(srcStat.size / 1e6).toFixed(1)} MB)`);
  copied++;
}

console.log(`\nDone. Copied ${copied}, already current ${skipped}.`);
console.log("Traffic fleet uses: /auto.glb /wagonr.glb /alto.glb /tiago.glb …");
