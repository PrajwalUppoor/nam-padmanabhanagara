/**
 * Deep Playwright playtest using window.__GTA_DEBUG__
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
const failedRequests = [];

function issue(severity, area, title, detail) {
  issues.push({ severity, area, title, detail });
  console.log(`[${severity}] ${area}: ${title}${detail ? " — " + detail : ""}`);
}

async function getState(page) {
  return page.evaluate(() => window.__GTA_DEBUG__?.getState?.() ?? null);
}

async function main() {
  console.log("=== Deep Playtest ===\n");
  const browser = await chromium.launch({
    headless: true,
    args: ["--use-gl=angle", "--ignore-gpu-blocklist", "--no-sandbox"],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("requestfailed", (req) => {
    failedRequests.push({ url: req.url(), error: req.failure()?.errorText });
  });
  page.on("response", async (res) => {
    if (res.status() === 416) {
      issue("high", "network", "HTTP 416 Range Not Satisfiable", res.url().slice(0, 160));
    }
  });

  // Prefer newest vite (5174) then 5173
  let url = "";
  for (const u of ["http://localhost:5174/", "http://localhost:5173/"]) {
    try {
      await page.goto(u, { waitUntil: "domcontentloaded", timeout: 20000 });
      url = u;
      break;
    } catch (_) {}
  }
  if (!url) {
    issue("critical", "startup", "No dev server", "");
    await browser.close();
    return finish();
  }
  notes.push(`URL ${url}`);

  await page.waitForSelector("h1", { timeout: 90000 });
  await page.waitForFunction(() => !!window.__GTA_DEBUG__, { timeout: 30000 }).catch(() => {
    issue("high", "harness", "__GTA_DEBUG__ not found", "Hot reload may need refresh — using older bundle?");
  });
  await delay(5000);

  let state = await getState(page);
  notes.push(`Initial state: ${JSON.stringify(state)}`);
  if (!state) {
    issue("critical", "harness", "Debug bridge missing", "Cannot verify movement/vehicle state");
  }

  // Click canvas
  const canvas = page.locator("canvas").first();
  const box = await canvas.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await delay(600);

  // --- Enter vehicle FIRST (spawn is beside starter auto) ---
  state = await getState(page);
  notes.push(`Pre-F nearby: ${state?.nearbyVehicleId}`);
  for (let i = 0; i < 8 && !state?.isInVehicle; i++) {
    await page.keyboard.press("KeyF");
    await delay(250);
    state = await getState(page);
  }
  notes.push(`Immediate F: inVehicle=${state?.isInVehicle} type=${state?.vehicleType} nearby=${state?.nearbyVehicleId}`);
  if (!state?.isInVehicle) {
    issue("high", "gameplay", "Could not enter vehicle at spawn", `nearby=${state?.nearbyVehicleId}`);
  } else {
    notes.push("Vehicle enter SUCCESS at spawn");
    const d0 = await getState(page);
    await page.keyboard.down("KeyW");
    await delay(2000);
    await page.keyboard.up("KeyW");
    await delay(300);
    const d1 = await getState(page);
    const drove =
      d0 &&
      d1 &&
      Math.abs(d1.playerCoords.lat - d0.playerCoords.lat) + Math.abs(d1.playerCoords.lng - d0.playerCoords.lng) >
        0.00001;
    notes.push(`Driving moved: ${drove}; speed=${d1?.vehicleSpeed}`);
    if (!drove) issue("critical", "controls", "Vehicle does not move with W", "");
    await page.keyboard.press("KeyF");
    await delay(400);
    state = await getState(page);
    if (state?.isInVehicle) issue("medium", "gameplay", "F did not exit vehicle", "");
    else notes.push("Vehicle exit OK");
  }

  // --- Movement test (on foot) ---
  const before = await getState(page);
  await page.keyboard.down("KeyW");
  await delay(2000);
  await page.keyboard.up("KeyW");
  await delay(300); // allow throttled coords flush
  const after = await getState(page);
  notes.push(`Coords before W: ${JSON.stringify(before?.playerCoords)}`);
  notes.push(`Coords after W: ${JSON.stringify(after?.playerCoords)}`);

  if (before && after) {
    const dLat = Math.abs(after.playerCoords.lat - before.playerCoords.lat);
    const dLng = Math.abs(after.playerCoords.lng - before.playerCoords.lng);
    const moved = dLat + dLng > 0.00001;
    notes.push(`Moved after holding W 2s: ${moved} (Δlat=${dLat}, Δlng=${dLng})`);
    if (!moved) {
      issue(
        "critical",
        "controls",
        "Player did not move when holding W",
        "Coords unchanged after 2s — input not reaching physics or player stuck in collision"
      );
    }
  }

  // Jump
  const yBefore = await page.evaluate(() => {
    // coords don't include Y — just fire jump for smoke
    return true;
  });
  await page.keyboard.press("Space");
  await delay(400);
  notes.push(`Jump Space pressed: ${yBefore}`);

  // Strafe
  const b2 = await getState(page);
  await page.keyboard.down("KeyD");
  await delay(1200);
  await page.keyboard.up("KeyD");
  await delay(300);
  const a2 = await getState(page);
  if (b2 && a2) {
    const moved =
      Math.abs(a2.playerCoords.lat - b2.playerCoords.lat) +
        Math.abs(a2.playerCoords.lng - b2.playerCoords.lng) >
      0.000005;
    notes.push(`Strafe D moved: ${moved}`);
    if (!moved) issue("high", "controls", "Strafe (D) did not change position", "");
  }

  await page.screenshot({ path: path.join(outDir, "05-after-move.png") });
  await page.screenshot({ path: path.join(outDir, "06-vehicle.png") });

  // Skip old late vehicle attempt block — already tested at spawn
  if (false) {
  // --- Nearby vehicle / F ---
  state = await getState(page);
  notes.push(`Nearby vehicle: ${state?.nearbyVehicleId}; inVehicle=${state?.isInVehicle}`);

  // Walk a bit more to find vehicle, spam F
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("KeyF");
    await delay(200);
    state = await getState(page);
    if (state?.isInVehicle) break;
    await page.keyboard.down("KeyW");
    await delay(400);
    await page.keyboard.up("KeyW");
  }

  state = await getState(page);
  notes.push(`After F attempts: inVehicle=${state?.isInVehicle} type=${state?.vehicleType} nearby=${state?.nearbyVehicleId}`);

  const promptVisible = await page.locator("text=Press").filter({ hasText: "enter" }).first().isVisible().catch(() => false);
  notes.push(`Enter prompt visible: ${promptVisible}`);

  if (promptVisible && !state?.isInVehicle) {
    issue(
      "critical",
      "gameplay",
      "F prompt visible but vehicle enter failed",
      `Prompt shown but isInVehicle=false (nearby=${state?.nearbyVehicleId}). Likely F consumed by punch or multi-vehicle race.`
    );
  } else if (!state?.isInVehicle) {
    issue("high", "gameplay", "Could not enter any vehicle near spawn", `nearby=${state?.nearbyVehicleId}`);
  } else {
    notes.push("Vehicle enter SUCCESS");
    // Drive
    const d0 = await getState(page);
    await page.keyboard.down("KeyW");
    await delay(2000);
    await page.keyboard.up("KeyW");
    await delay(300);
    const d1 = await getState(page);
    const drove =
      d0 &&
      d1 &&
      Math.abs(d1.playerCoords.lat - d0.playerCoords.lat) + Math.abs(d1.playerCoords.lng - d0.playerCoords.lng) >
        0.00001;
    notes.push(`Driving moved: ${drove}; speed=${d1?.vehicleSpeed}`);
    if (!drove) issue("critical", "controls", "Vehicle does not move with W", "");
    if ((d1?.vehicleSpeed ?? 0) <= 0 && drove === false) {
      issue("high", "controls", "vehicleSpeed stayed 0 while trying to drive", "");
    }

    // Exit
    await page.keyboard.press("KeyF");
    await delay(400);
    state = await getState(page);
    if (state?.isInVehicle) issue("medium", "gameplay", "F did not exit vehicle", "");
    else notes.push("Vehicle exit OK");
  }

  await page.screenshot({ path: path.join(outDir, "06-vehicle.png") });
  }
  // --- Wanted / punch ---
  const w0 = (await getState(page))?.wantedStars ?? 0;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await delay(200);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); // punch while locked
  await delay(300);
  await page.keyboard.press("KeyF"); // may punch if no vehicle
  await delay(300);
  const w1 = (await getState(page))?.wantedStars ?? 0;
  notes.push(`Wanted before/after punch: ${w0} → ${w1}`);
  if (w1 <= w0) {
    issue("medium", "gameplay", "Punch did not raise wanted stars", "Offensive action / wanted system may be broken");
  }

  // --- Mission ---
  state = await getState(page);
  notes.push(`Mission: ${state?.activeMission} / ${state?.missionObjective}`);
  if (!state?.activeMission) {
    issue("low", "gameplay", "No active mission after load", "Intro mission auto-start may have failed");
  }

  // --- Vegetation almost empty ---
  const api = await page.evaluate(async () => {
    const r = await fetch("/api/map");
    const d = await r.json();
    return {
      buildings: d.buildings?.length,
      roads: d.roads?.length,
      vegetation: d.vegetation?.length,
      places: d.places?.length,
    };
  });
  notes.push(`Map counts: ${JSON.stringify(api)}`);
  if (api.vegetation < 50) {
    issue(
      "medium",
      "data",
      "Almost no vegetation in DB",
      `Only ${api.vegetation} trees — Padmanabhanagar should feel greener (Garden City)`
    );
  }
  if (api.buildings > 10000) {
    issue("high", "performance", "17k+ buildings stress rendering", `${api.buildings} buildings — merge/LOD must stay aggressive`);
  }

  // FPS
  const fps = await page.evaluate(async () => {
    let frames = 0;
    const t0 = performance.now();
    await new Promise((resolve) => {
      const tick = () => {
        frames++;
        if (performance.now() - t0 < 1500) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    return Math.round((frames / 1.5) * 10) / 10;
  });
  notes.push(`FPS estimate: ${fps}`);
  if (fps < 20) issue("high", "performance", "FPS below 20 in headless", `${fps} FPS`);

  // Console errors unique
  [...new Set(consoleErrors)].forEach((e) => {
    if (/416/.test(e)) issue("high", "assets", "GLB range request 416", e.slice(0, 200));
    else issue("high", "console", "Console error", e.slice(0, 250));
  });

  // Failed requests for glb
  failedRequests
    .filter((r) => r.url.includes(".glb"))
    .forEach((r) => issue("critical", "assets", "GLB request failed", `${r.error} ${r.url.split("/").pop()}`));

  // Visual authenticity note from known screenshot
  issue(
    "medium",
    "authenticity",
    "Buildings still look generic/procedural",
    "Screenshot shows repeating beige tiled facades — need stronger Indian shopfront/compound-wall identity at spawn"
  );
  issue(
    "low",
    "ui",
    "HUD control text says STREAMING ENGINE",
    "Controls help may be truncated/wrong label — check App.tsx help panel copy"
  );

  await page.screenshot({ path: path.join(outDir, "07-final-deep.png"), fullPage: true });
  await browser.close();
  finish();
}

function finish() {
  const by = { critical: [], high: [], medium: [], low: [] };
  issues.forEach((i) => (by[i.severity] || by.medium).push(i));

  let md = `# Playwright Deep Playtest — Issues & Fix Plan\n\n`;
  md += `Generated: ${new Date().toISOString()}\n\n`;
  md += `## Summary\n\n| Sev | Count |\n|-----|-------|\n`;
  md += `| Critical | ${by.critical.length} |\n| High | ${by.high.length} |\n| Medium | ${by.medium.length} |\n| Low | ${by.low.length} |\n\n`;
  md += `## Session notes\n\n`;
  notes.forEach((n) => (md += `- ${n}\n`));
  md += `\n## Issues\n\n`;
  for (const sev of ["critical", "high", "medium", "low"]) {
    if (!by[sev].length) continue;
    md += `### ${sev.toUpperCase()}\n\n`;
    by[sev].forEach((i, n) => {
      md += `${n + 1}. **[${i.area}] ${i.title}**\n`;
      if (i.detail) md += `   - ${i.detail}\n`;
    });
    md += `\n`;
  }

  md += `## Fix Plan (prioritized)\n\n`;
  md += fixPlan(by);
  fs.writeFileSync(path.join(outDir, "DEEP_ISSUES.md"), md);
  fs.writeFileSync(path.join(outDir, "deep_issues.json"), JSON.stringify({ notes, issues }, null, 2));
  console.log(`\nWrote ${path.join(outDir, "DEEP_ISSUES.md")} (${issues.length} issues)`);
}

function fixPlan(by) {
  return `
### P0 — Must fix before calling it playable
1. **Vehicle enter (F)** — Prompt shows "Press F to enter Bicycle" but enter fails.
   - Root: multiple \`VehicleModel\` instances all see \`interact\`; punch in \`Car.tsx\` may fire same frame; \`nearbyVehicleId\` races.
   - Fix: single global interact handler; prefer enter over punch when \`nearbyVehicleId\` set; only nearest vehicle handles F.
2. **Player stuck / no movement (if coords don't change)** — check spawn inside building AABB; shrink collision padding; teleport to clear road if blocked.
3. **HTTP 416 on GLB** — Vite/static range requests failing for large models.
   - Fix: configure static middleware or load GLBs without Range; shrink/compress GLBs (bicycle 41MB!).

### P1 — Performance (7–20 FPS)
1. Lazy-load vehicles: only load GLBs within 80m (don't preload all 14 models at start).
2. Compress/re-export huge GLBs (\`bicycle.glb\` 41MB, \`alto\` 41MB, \`bullet\` 25MB).
3. Keep 3×3 tiles; merge roads per tile; fewer Html overlays.
4. Add on-screen FPS counter for headed profiling.

### P2 — Camera / controls feel
1. Headed playtest pointer-lock orbit vs character facing.
2. On vehicle enter, snap \`camYaw\` to vehicle heading.
3. Fix HUD copy if truncated ("STREAMING ENGINE").

### P3 — Padmanabhanagar look
1. Stronger shopfront textures at spawn tile; compound walls; tin roofs.
2. Ingest more OSM vegetation (only 4 trees in DB!).
3. Landmark props (bus stand, Darshini boards) at real coords.

### P4 — Gameplay loop
1. Mission objective 1 should complete on vehicle enter, not only proximity.
2. Wanted stars on punch — verify click-while-locked path.
3. Police chase only after stars > 0 (already gated).

### Verification
\`\`\`bash
cd map3d
npm run dev
node scripts/playwright_diagnose.js
node scripts/playwright_deep.js
\`\`\`
Re-run until: move Δcoords > 0, \`isInVehicle\` true after F, FPS > 30 headed, no 416s.
`;
}

main().catch((e) => {
  console.error(e);
  issue("critical", "harness", "Script crashed", String(e));
  finish();
  process.exit(1);
});
