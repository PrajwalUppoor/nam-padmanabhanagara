/**
 * Playwright gameplay diagnostic — plays GTA Padmanabhanagar and reports issues.
 */
import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, "../playwright-report");
fs.mkdirSync(outDir, { recursive: true });

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

const issues = [];
const notes = [];
const consoleErrors = [];
const consoleWarnings = [];
const pageErrors = [];
const failedRequests = [];

function issue(severity, area, title, detail) {
  issues.push({ severity, area, title, detail });
  console.log(`\n[${severity}] ${area}: ${title}`);
  if (detail) console.log(`   → ${detail}`);
}

async function main() {
  console.log("=== GTA Padmanabhanagar Playwright Diagnostic ===\n");

  const browser = await chromium.launch({
    headless: true,
    args: ["--use-gl=angle", "--ignore-gpu-blocklist", "--no-sandbox"],
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
  });
  const page = await context.newPage();

  page.on("console", (msg) => {
    const t = msg.type();
    const text = msg.text();
    if (t === "error") consoleErrors.push(text);
    else if (t === "warning") consoleWarnings.push(text);
  });
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("requestfailed", (req) => {
    failedRequests.push({ url: req.url(), error: req.failure()?.errorText });
  });

  const urls = ["http://localhost:5173/", "http://localhost:5174/", "http://127.0.0.1:5173/"];
  let loaded = false;
  let usedUrl = "";
  for (const url of urls) {
    try {
      console.log(`Connecting ${url}...`);
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
      loaded = true;
      usedUrl = url;
      break;
    } catch (e) {
      console.log(`  failed: ${e.message}`);
    }
  }
  if (!loaded) {
    issue("critical", "startup", "Dev server not reachable", "Could not connect to Vite on 5173/5174");
    await browser.close();
    writeReport();
    process.exit(1);
  }
  notes.push(`Loaded ${usedUrl}`);

  // --- Loading screen ---
  console.log("\n--- Loading ---");
  const loadStart = Date.now();
  try {
    await page.waitForSelector("h1", { timeout: 90000 });
  } catch {
    issue("critical", "startup", "Game HUD never appeared", "h1 title not found within 90s — map/API may be stuck");
  }
  const loadMs = Date.now() - loadStart;
  notes.push(`Time to HUD: ${loadMs}ms`);
  if (loadMs > 20000) {
    issue("high", "performance", "Slow initial load", `Took ${loadMs}ms to show game title (API/DB or assets)`);
  }

  // Wait for canvas
  let canvasReady = false;
  try {
    await page.waitForSelector("canvas", { timeout: 30000 });
    canvasReady = true;
    notes.push("WebGL canvas present");
  } catch {
    issue("critical", "rendering", "No WebGL canvas", "Three.js Canvas never mounted");
  }

  await delay(4000); // allow tiles/models
  await page.screenshot({ path: path.join(outDir, "01-loaded.png"), fullPage: true });

  // --- HUD checks ---
  console.log("\n--- HUD ---");
  const title = await page.locator("h1").first().textContent().catch(() => "");
  if (!/PADMANABHANAGAR/i.test(title || "")) {
    issue("medium", "ui", "Unexpected title", `Got: "${title}"`);
  } else notes.push(`Title OK: ${title.trim()}`);

  const bodyText = await page.locator("body").innerText();
  if (!bodyText.includes("₹")) {
    issue("high", "ui", "Cash HUD missing", "Rupee counter not found in page text");
  }
  if (!/WASD|MOVE/i.test(bodyText)) {
    issue("low", "ui", "Controls help missing", "Keyboard help panel text not found");
  }

  // Loading stuck?
  if (/Loading GTA/i.test(bodyText)) {
    issue("critical", "startup", "Stuck on loading screen", "Still showing loading overlay after HUD wait");
  }

  // --- Probe runtime game state ---
  console.log("\n--- Runtime probe ---");
  const probe = await page.evaluate(async () => {
    const result = {
      canvasCount: document.querySelectorAll("canvas").length,
      canvasSize: null,
      webglError: null,
      fpsEstimate: null,
      playerMoved: false,
      coordsBefore: null,
      coordsAfter: null,
      health: null,
      wanted: null,
      isInVehicle: null,
      nearbyVehicle: null,
      glb404: [],
      storeKeys: [],
    };

    const canvas = document.querySelector("canvas");
    if (canvas) {
      result.canvasSize = { w: canvas.width, h: canvas.height, cw: canvas.clientWidth, ch: canvas.clientHeight };
    }

    // Try to read zustand stores from window if exposed — otherwise sniff via React internals not possible.
    // Instrument: look for failed img/model by checking performance resources
    try {
      const entries = performance.getEntriesByType("resource");
      result.glb404 = entries
        .filter((e) => e.name.endsWith(".glb") && e.transferSize === 0 && e.decodedBodySize === 0)
        .map((e) => e.name)
        .slice(0, 20);
      result.glbLoaded = entries.filter((e) => e.name.endsWith(".glb")).map((e) => ({
        url: e.name.split("/").pop(),
        size: e.transferSize || e.decodedBodySize,
        duration: Math.round(e.duration),
      }));
    } catch (_) {}

    // FPS estimate via rAF
    let frames = 0;
    const t0 = performance.now();
    await new Promise((resolve) => {
      const tick = () => {
        frames++;
        if (performance.now() - t0 < 1000) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    result.fpsEstimate = frames;

    return result;
  });

  notes.push(`Canvas: ${JSON.stringify(probe.canvasSize)}`);
  notes.push(`FPS ~${probe.fpsEstimate} (headless estimate)`);
  if (probe.fpsEstimate != null && probe.fpsEstimate < 25) {
    issue("high", "performance", "Low FPS in browser", `Estimated ${probe.fpsEstimate} FPS over 1s sample (headless; real GPU may differ)`);
  }
  if (probe.canvasSize && (probe.canvasSize.w < 100 || probe.canvasSize.h < 100)) {
    issue("high", "rendering", "Canvas too small / not sized", JSON.stringify(probe.canvasSize));
  }
  if (probe.glbLoaded) {
    notes.push(`GLBs seen: ${probe.glbLoaded.map((g) => `${g.url}(${g.size})`).join(", ") || "none"}`);
    const missing = (probe.glbLoaded || []).filter((g) => !g.size);
    if (missing.length) {
      issue("high", "assets", "GLB assets failed to load", missing.map((m) => m.url).join(", "));
    }
  }

  // --- Click canvas + movement test ---
  console.log("\n--- Controls / movement ---");
  if (canvasReady) {
    const canvas = page.locator("canvas").first();
    const box = await canvas.boundingBox();
    if (!box) {
      issue("critical", "controls", "Canvas has no bounding box", "Cannot click to pointer-lock");
    } else {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await delay(500);

      // Try pointer lock status
      const lockState = await page.evaluate(() => !!document.pointerLockElement);
      notes.push(`Pointer lock after click: ${lockState}`);
      if (!lockState) {
        issue(
          "high",
          "controls",
          "Pointer lock did not engage",
          "Clicking canvas did not lock pointer — mouse look may not work (common in headless; verify headed)"
        );
      }

      // Hold W and measure if anything changes visually (screenshot diff) + key events
      await page.keyboard.down("KeyW");
      await delay(1500);
      await page.keyboard.up("KeyW");
      await page.screenshot({ path: path.join(outDir, "02-after-forward.png") });

      await page.keyboard.down("ArrowUp");
      await delay(800);
      await page.keyboard.up("ArrowUp");

      await page.keyboard.down("KeyA");
      await delay(600);
      await page.keyboard.up("KeyA");

      await page.keyboard.press("KeyF");
      await delay(400);

      // Arrow keys preventDefault check — page shouldn't scroll
      const scrollY = await page.evaluate(() => window.scrollY);
      if (scrollY > 0) {
        issue("medium", "controls", "Page scrolled during arrow keys", `scrollY=${scrollY}`);
      } else notes.push("Arrow keys did not scroll page");
    }
  }

  // --- API / map data ---
  console.log("\n--- Map API ---");
  try {
    const api = await page.evaluate(async () => {
      const res = await fetch("/api/map");
      const status = res.status;
      if (!res.ok) return { status, error: await res.text() };
      const data = await res.json();
      return {
        status,
        buildings: data.buildings?.length ?? 0,
        roads: data.roads?.length ?? 0,
        vegetation: data.vegetation?.length ?? 0,
        places: data.places?.length ?? 0,
        elevation: data.elevation?.length ?? 0,
        error: data.error || null,
      };
    });
    notes.push(`API /api/map → ${JSON.stringify(api)}`);
    if (api.status !== 200 || api.error) {
      issue("critical", "data", "Map API failed", `status=${api.status} error=${api.error}`);
    } else {
      if (api.buildings === 0) issue("critical", "data", "Zero buildings from API", "Map will look empty");
      if (api.roads === 0) issue("critical", "data", "Zero roads from API", "No road network");
      if (api.buildings > 0 && api.buildings < 100) {
        issue("medium", "data", "Very few buildings", `Only ${api.buildings} buildings — check bbox/DB`);
      }
      if (api.buildings > 8000) {
        issue("medium", "performance", "Huge building count", `${api.buildings} buildings — needs aggressive LOD (may cause lag)`);
      }
    }
  } catch (e) {
    issue("critical", "data", "Could not fetch /api/map", String(e));
  }

  // --- Mode toggle ---
  console.log("\n--- Mode toggle ---");
  try {
    await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll("button")).find((b) => b.textContent.includes("CREATOR MODE"));
      btn?.click();
    });
    await delay(400);
    const hasSpawner = await page.locator('h3:has-text("SPAWNER")').isVisible().catch(() => false);
    if (!hasSpawner) issue("medium", "ui", "Creator mode spawner missing", "CREATOR MODE click did not show SPAWNER");
    else notes.push("Creator mode OK");

    await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll("button")).find((b) => b.textContent.includes("PLAY MODE"));
      btn?.click();
    });
    await delay(300);
  } catch (e) {
    issue("medium", "ui", "Mode toggle failed", String(e));
  }

  // --- Mission UI ---
  await delay(3000); // intro mission delay is 2.5s
  const missionVisible = await page.locator("text=Welcome to Padmanabhanagar").isVisible().catch(() => false)
    || await page.locator("text=MISSION").first().isVisible().catch(() => false);
  notes.push(`Mission UI visible: ${missionVisible}`);
  if (!missionVisible) {
    issue("low", "gameplay", "Intro mission UI not visible", "Auto-start mission may have failed or completed already");
  }

  // --- Enter vehicle attempt near spawn ---
  console.log("\n--- Vehicle interact ---");
  await page.keyboard.press("KeyF");
  await delay(300);
  const vehicleHud = await page.locator("text=IN VEHICLE").isVisible().catch(() => false);
  notes.push(`Entered vehicle via F: ${vehicleHud}`);
  if (!vehicleHud) {
    issue(
      "medium",
      "gameplay",
      "Could not enter vehicle with F near spawn",
      "Starter vehicles may be too far, collision blocking, or F-key conflict with punch"
    );
  } else {
    await page.keyboard.down("KeyW");
    await delay(1000);
    await page.keyboard.up("KeyW");
    await page.screenshot({ path: path.join(outDir, "03-driving.png") });
    await page.keyboard.press("KeyF"); // exit
  }

  // --- Console / network summary ---
  console.log("\n--- Errors collected ---");
  const uniqueErr = [...new Set(consoleErrors)];
  const uniquePage = [...new Set(pageErrors)];
  const uniqueFail = failedRequests.filter((r) => !r.url.includes("favicon"));

  uniqueErr.forEach((e) => issue("high", "console", "Browser console error", e.slice(0, 300)));
  uniquePage.forEach((e) => issue("critical", "console", "Uncaught page exception", e.slice(0, 300)));
  uniqueFail.slice(0, 15).forEach((r) =>
    issue("high", "network", "Request failed", `${r.error}: ${r.url.slice(0, 120)}`)
  );

  // GLB 404 specifically
  const glbFails = uniqueFail.filter((r) => r.url.includes(".glb"));
  if (glbFails.length) {
    issue("critical", "assets", "Vehicle/character GLB 404s", glbFails.map((g) => g.url.split("/").pop()).join(", "));
  }

  // Warnings that matter
  const warnSample = [...new Set(consoleWarnings)].slice(0, 8);
  warnSample.forEach((w) => {
    if (/THREE|WebGL|deprecated|NaN|undefined/i.test(w)) {
      issue("low", "console", "Relevant warning", w.slice(0, 250));
    }
  });

  await page.screenshot({ path: path.join(outDir, "04-final.png"), fullPage: true });
  await browser.close();
  writeReport();
  console.log(`\n=== Done: ${issues.length} issues. Report → ${path.join(outDir, "ISSUES.md")} ===`);
}

function writeReport() {
  const bySev = { critical: [], high: [], medium: [], low: [] };
  for (const i of issues) (bySev[i.severity] || bySev.medium).push(i);

  let md = `# GTA Padmanabhanagar — Playwright Diagnostic Report\n\n`;
  md += `Generated: ${new Date().toISOString()}\n\n`;
  md += `## Summary\n\n`;
  md += `| Severity | Count |\n|----------|-------|\n`;
  md += `| Critical | ${bySev.critical.length} |\n`;
  md += `| High | ${bySev.high.length} |\n`;
  md += `| Medium | ${bySev.medium.length} |\n`;
  md += `| Low | ${bySev.low.length} |\n\n`;

  md += `## Notes\n\n`;
  notes.forEach((n) => (md += `- ${n}\n`));

  md += `\n## Issues Found\n\n`;
  for (const sev of ["critical", "high", "medium", "low"]) {
    if (!bySev[sev].length) continue;
    md += `### ${sev.toUpperCase()}\n\n`;
    bySev[sev].forEach((i, idx) => {
      md += `${idx + 1}. **[${i.area}] ${i.title}**\n`;
      if (i.detail) md += `   - ${i.detail}\n`;
    });
    md += `\n`;
  }

  md += `## Fix Plan\n\n`;
  md += planFromIssues(issues);

  md += `\n## Screenshots\n\n`;
  md += `- \`playwright-report/01-loaded.png\`\n`;
  md += `- \`playwright-report/02-after-forward.png\`\n`;
  md += `- \`playwright-report/03-driving.png\` (if vehicle entered)\n`;
  md += `- \`playwright-report/04-final.png\`\n`;

  fs.writeFileSync(path.join(outDir, "ISSUES.md"), md);
  fs.writeFileSync(path.join(outDir, "issues.json"), JSON.stringify({ notes, issues }, null, 2));
}

function planFromIssues(list) {
  const areas = new Set(list.map((i) => i.area));
  let p = "";
  p += `### Phase A — Unblock play (critical/high)\n`;
  p += `1. Ensure \`npm run dev\` + Supabase \`.env\` so \`/api/map\` returns buildings/roads.\n`;
  p += `2. Fix any \`.glb\` 404s — copy/rename assets into \`map3d/public/\`.\n`;
  p += `3. Verify pointer-lock + WASD in **headed** Chromium (headless often blocks pointer lock).\n`;
  p += `4. Fix uncaught exceptions from console list above.\n\n`;

  p += `### Phase B — Feel (camera / controls)\n`;
  p += `1. Headed playtest: confirm camera-relative move and chase cam.\n`;
  p += `2. If movement still wrong: sync \`camYaw\` on spawn; ensure human.glb faces -Z.\n`;
  p += `3. Vehicle enter radius / F-key: only nearest vehicle consumes interact.\n\n`;

  p += `### Phase C — Performance\n`;
  p += `1. Keep tile radius small; profile FPS with \`?debug\` overlay.\n`;
  p += `2. Cap traffic/NPC/GLB clones; defer distant vehicle model loads.\n`;
  p += `3. Avoid per-frame Zustand writes (coords already throttled).\n\n`;

  p += `### Phase D — Padmanabhanagar authenticity\n`;
  p += `1. Keep Bangalore facades; no \`Environment preset=\"city\"\`.\n`;
  p += `2. Landmark props + Kannada signage at real lat/lng.\n`;
  p += `3. Optional StreetLens facade ingest for real shopfronts.\n\n`;

  if (areas.has("data")) p += `- **Data area flagged** — prioritize API/DB.\n`;
  if (areas.has("assets")) p += `- **Assets area flagged** — prioritize public GLBs.\n`;
  if (areas.has("performance")) p += `- **Performance flagged** — prioritize LOD/culling.\n`;
  return p;
}

main().catch((e) => {
  console.error(e);
  issue("critical", "harness", "Diagnostic script crashed", String(e));
  writeReport();
  process.exit(1);
});
