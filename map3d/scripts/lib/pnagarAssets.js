/**
 * Padmanabhanagar (South Bangalore) procedural asset recipes.
 * Pure drawing functions — works in browser Canvas2D and Playwright.
 *
 * Visual targets: plaster houses, roll-up shutters, Darshini boards,
 * Mangalore tile cues, compound laterite, BBMP asphalt — NOT NYC glass.
 */

export const PNAGAR_COLORS = [
  "#F5E6D3", // cream plaster
  "#E8D5B7", // warm beige
  "#F0D9C0", // peach wash
  "#D4C4A8", // dusty sand
  "#EDE4D7", // off-white
  "#C4A882", // terracotta tint
  "#DFC9A8", // ochre plaster
  "#E8C4A0", // apricot house
  "#B8C9A8", // compound green
  "#D9C8B0", // laterite cream
  "#F2E8DC", // lime wash
  "#CBB89A", // monsoon stain base
  "#E5D0B8", // pinkish residential
];

export const SHOP_SIGNS = [
  { en: "DARSHINI", kn: "ದರ್ಶಿನಿ", bg: "#b91c1c" },
  { en: "PROVISIONS", kn: "ಪ್ರಾವಿಷನ್ಸ್", bg: "#1d4ed8" },
  { en: "MEDICALS", kn: "ಮೆಡಿಕಲ್ಸ್", bg: "#047857" },
  { en: "TEA STALL", kn: "ಚಹಾ", bg: "#b45309" },
  { en: "BARBER", kn: "ಕ್ಷೌರ", bg: "#7c3aed" },
  { en: "MOBILE", kn: "ಮೊಬೈಲ್", bg: "#0e7490" },
  { en: "BAKERY", kn: "ಬೇಕರಿ", bg: "#c2410c" },
  { en: "HARDWARE", kn: "ಹಾರ್ಡ್‌ವೇರ್", bg: "#374151" },
  { en: "TAILORS", kn: "ಟೈಲರ್ಸ್", bg: "#9f1239" },
  { en: "JUICE", kn: "ಜ್ಯೂಸ್", bg: "#15803d" },
];

export function hashStr(s) {
  let h = 0;
  for (let i = 0; i < String(s).length; i++) h = (h * 31 + String(s).charCodeAt(i)) | 0;
  return Math.abs(h) >>> 0;
}

export function pickColor(seed) {
  return PNAGAR_COLORS[hashStr(seed) % PNAGAR_COLORS.length];
}

export function classifyBuilding(tags = {}, buildingType = "") {
  const t = String(buildingType || "").toLowerCase();
  const amenity = (tags.amenity || "").toLowerCase();
  const shop = (tags.shop || tags.building || "").toLowerCase();
  if (amenity === "place_of_worship" || tags.religion || t.includes("temple")) return "temple";
  if (["school", "college", "university"].includes(amenity) || t.includes("school")) return "school";
  if (["hospital", "clinic", "doctors"].includes(amenity) || t.includes("hospital")) return "hospital";
  if (shop || t.includes("shop") || t.includes("commercial") || t.includes("retail") || t.includes("restaurant")) {
    return "commercial";
  }
  if (["apartments", "dormitory", "residential_block"].includes(shop) || t.includes("apartment")) {
    return "apartments";
  }
  if (["government", "public", "office"].includes(shop) || t.includes("government")) return "government";
  // Mixed streets: ~30% of residentials get shopfront ground floor
  if (hashStr(JSON.stringify(tags) + t) % 10 < 3) return "commercial";
  return "residential";
}

/** Draw monsoon weathering stain at base */
function drawBaseStain(ctx, w, h) {
  const g = ctx.createLinearGradient(0, h * 0.72, 0, h);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(60,40,25,0.28)");
  ctx.fillStyle = g;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
  // Water streaks
  ctx.strokeStyle = "rgba(80,60,40,0.12)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const x = 20 + i * (w / 8);
    ctx.beginPath();
    ctx.moveTo(x, h * 0.55);
    ctx.lineTo(x + (i % 2 ? 4 : -3), h);
    ctx.stroke();
  }
}

function drawGrilledWindow(ctx, x, y, ww, hh, lit) {
  ctx.fillStyle = "#e7e5e4";
  ctx.fillRect(x - 3, y - 3, ww + 6, hh + 6);
  ctx.fillStyle = lit ? "#fde68a" : "#0f172a";
  ctx.fillRect(x, y, ww, hh);
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, ww, hh);
  // Vertical grill bars (Bangalore style)
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1;
  for (let bx = x + 6; bx < x + ww - 4; bx += 7) {
    ctx.beginPath();
    ctx.moveTo(bx, y);
    ctx.lineTo(bx, y + hh);
    ctx.stroke();
  }
  // Horizontal bar
  ctx.beginPath();
  ctx.moveTo(x, y + hh * 0.5);
  ctx.lineTo(x + ww, y + hh * 0.5);
  ctx.stroke();
}

function drawShutter(ctx, x, y, ww, hh) {
  ctx.fillStyle = "#6b7280";
  ctx.fillRect(x, y, ww, hh);
  ctx.strokeStyle = "#4b5563";
  ctx.lineWidth = 1;
  for (let yy = y + 4; yy < y + hh; yy += 5) {
    ctx.beginPath();
    ctx.moveTo(x + 2, yy);
    ctx.lineTo(x + ww - 2, yy);
    ctx.stroke();
  }
  // Lock box
  ctx.fillStyle = "#374151";
  ctx.fillRect(x + ww / 2 - 8, y + hh - 22, 16, 14);
}

function drawSignboard(ctx, x, y, ww, hh, sign, seed) {
  ctx.fillStyle = sign.bg;
  ctx.fillRect(x, y, ww, hh);
  ctx.strokeStyle = "#fef08a";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, ww - 2, hh - 2);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // Kannada on top when space
  if (hh >= 28 && sign.kn) {
    ctx.font = `bold ${Math.max(10, Math.floor(hh * 0.32))}px "Noto Sans Kannada", system-ui, sans-serif`;
    ctx.fillStyle = "#fef08a";
    ctx.fillText(sign.kn, x + ww / 2, y + hh * 0.35, ww - 8);
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold ${Math.max(9, Math.floor(hh * 0.28))}px system-ui, sans-serif`;
    ctx.fillText(sign.en, x + ww / 2, y + hh * 0.72, ww - 8);
  } else {
    ctx.font = `bold ${Math.max(10, Math.floor(hh * 0.45))}px system-ui, sans-serif`;
    ctx.fillText(sign.en, x + ww / 2, y + hh / 2, ww - 8);
  }
  // Small hanging bulb dots
  if (seed % 2 === 0) {
    ctx.fillStyle = "#fde047";
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(x + 8 + i * ((ww - 16) / 4), y + hh - 3, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * Draw a Padmanabhanagar facade into ctx (size × size).
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ size?: number, color?: string, type?: string, seed?: string|number, signEn?: string, signKn?: string }} opts
 */
export function drawPnagarFacade(ctx, opts = {}) {
  const size = opts.size || 512;
  const type = opts.type || "residential";
  const seed = opts.seed ?? "default";
  const h = hashStr(String(seed));
  const color = opts.color || pickColor(seed);

  ctx.clearRect(0, 0, size, size);

  // Plaster wash base
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);

  // Slight plaster noise
  for (let i = 0; i < 120; i++) {
    const n = (h + i * 9973) >>> 0;
    ctx.fillStyle = `rgba(255,255,255,${0.02 + (n % 5) * 0.01})`;
    ctx.fillRect(n % size, (n >> 8) % size, 3 + (n % 4), 2);
  }

  drawBaseStain(ctx, size, size);

  if (type === "commercial") {
    const signs = opts.signEn
      ? [{ en: opts.signEn, kn: opts.signKn || "", bg: SHOP_SIGNS[h % SHOP_SIGNS.length].bg }]
      : [SHOP_SIGNS[h % SHOP_SIGNS.length], SHOP_SIGNS[(h >> 3) % SHOP_SIGNS.length]];

    // Two shop bays
    drawShutter(ctx, 16, size * 0.58, size * 0.38, size * 0.38);
    drawShutter(ctx, size * 0.54, size * 0.58, size * 0.38, size * 0.38);
    drawSignboard(ctx, 14, size * 0.48, size * 0.4, size * 0.09, signs[0], h);
    drawSignboard(ctx, size * 0.52, size * 0.48, size * 0.4, size * 0.09, signs[1] || signs[0], h + 1);

    // Upper floor grilled windows
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        drawGrilledWindow(ctx, 28 + c * 155, 28 + r * 90, 90, 60, (h + r + c) % 3 !== 0);
      }
    }
    // Awning stripe
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(10, size * 0.455, size - 20, 8);
    ctx.fillStyle = "#fef08a";
    for (let x = 14; x < size - 14; x += 16) ctx.fillRect(x, size * 0.455, 8, 8);
  } else if (type === "apartments") {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        const wx = 30 + c * 155;
        const wy = 24 + r * 115;
        drawGrilledWindow(ctx, wx + 15, wy, 90, 55, (h + r * c) % 4 !== 0);
        // Balcony slab
        ctx.fillStyle = "#d6d3d1";
        ctx.fillRect(wx, wy + 55, 120, 8);
        ctx.strokeStyle = "#57534e";
        for (let bx = wx + 6; bx < wx + 114; bx += 10) {
          ctx.beginPath();
          ctx.moveTo(bx, wy + 55);
          ctx.lineTo(bx, wy + 72);
          ctx.stroke();
        }
        // Clothes drying line cue
        if ((h + r + c) % 5 === 0) {
          ctx.strokeStyle = "#e11d48";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(wx + 20, wy + 50);
          ctx.lineTo(wx + 100, wy + 48);
          ctx.stroke();
        }
      }
    }
  } else if (type === "temple") {
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#b45309";
    ctx.fillRect(0, 0, size, 40);
    // Gopuram-ish triangles
    ctx.fillStyle = "#ea580c";
    ctx.beginPath();
    ctx.moveTo(size / 2, 50);
    ctx.lineTo(size * 0.2, 200);
    ctx.lineTo(size * 0.8, 200);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#7c2d12";
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(size * 0.35 + i * 18, 210, 12, 80);
    }
    ctx.fillStyle = "#fff7ed";
    ctx.font = "bold 28px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(opts.signEn || "ಶ್ರೀ / TEMPLE", size / 2, size * 0.75);
  } else if (type === "school") {
    ctx.fillStyle = "#dbeafe";
    ctx.fillRect(0, 0, size, size);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        drawGrilledWindow(ctx, 24 + c * 120, 40 + r * 130, 80, 70, true);
      }
    }
    ctx.fillStyle = "#1d4ed8";
    ctx.fillRect(40, size * 0.82, size - 80, 48);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 22px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(opts.signEn || "GOVT SCHOOL", size / 2, size * 0.82 + 28);
  } else if (type === "hospital") {
    ctx.fillStyle = "#ecfdf5";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(size / 2 - 20, 60, 40, 120);
    ctx.fillRect(size / 2 - 60, 100, 120, 40);
    ctx.fillStyle = "#065f46";
    ctx.font = "bold 26px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(opts.signEn || "CLINIC", size / 2, size * 0.7);
  } else if (type === "government") {
    ctx.fillStyle = "#d6d3d1";
    ctx.fillRect(0, 0, size, size);
    for (let c = 0; c < 5; c++) {
      drawGrilledWindow(ctx, 30 + c * 95, 80, 70, 100, false);
    }
    ctx.fillStyle = "#7f1d1d";
    ctx.fillRect(0, size * 0.7, size, 60);
    ctx.fillStyle = "#fef2f2";
    ctx.font = "bold 20px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(opts.signEn || "BBMP / OFFICE", size / 2, size * 0.7 + 35);
  } else {
    // Residential house
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        drawGrilledWindow(
          ctx,
          36 + c * 155,
          36 + r * 130,
          100,
          70,
          (h + r + c) % 3 !== 0
        );
      }
    }
    // Outdoor AC
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(size - 90, 50, 60, 40);
    ctx.strokeStyle = "#64748b";
    ctx.strokeRect(size - 90, 50, 60, 40);
    // Gate / door cue at ground
    ctx.fillStyle = "#78350f";
    ctx.fillRect(size / 2 - 35, size * 0.78, 70, size * 0.2);
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(size / 2 + 18, size * 0.88, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mangalore tile roof stripe (cue at top of texture)
  ctx.fillStyle = "#9a3412";
  ctx.fillRect(0, 0, size, 14);
  ctx.fillStyle = "#7f1d1d";
  for (let x = 0; x < size; x += 18) {
    ctx.fillRect(x, 0, 9, 14);
  }
}

export function drawAsphalt(ctx, size = 512) {
  ctx.fillStyle = "#1a1a1a";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 400; i++) {
    const n = (i * 7919) >>> 0;
    ctx.fillStyle = `rgba(${40 + (n % 30)},${40 + (n % 25)},${40 + (n % 20)},0.35)`;
    ctx.fillRect(n % size, (n >> 9) % size, 2 + (n % 3), 2);
  }
  // Pothole patches
  for (let i = 0; i < 6; i++) {
    const n = (i * 13331) >>> 0;
    ctx.fillStyle = "rgba(10,10,10,0.55)";
    ctx.beginPath();
    ctx.ellipse((n % size), (n >> 8) % size, 18 + (n % 12), 10 + (n % 8), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Faded yellow center dashes
  ctx.fillStyle = "#ca8a04";
  for (let y = 20; y < size; y += 48) {
    ctx.fillRect(size / 2 - 4, y, 8, 24);
  }
}

export function drawSidewalk(ctx, size = 512) {
  ctx.fillStyle = "#6b7280";
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "rgba(0,0,0,0.15)";
  ctx.lineWidth = 1;
  for (let x = 0; x < size; x += 64) {
    for (let y = 0; y < size; y += 64) {
      ctx.strokeRect(x, y, 64, 64);
    }
  }
  // Paver variation
  for (let i = 0; i < 80; i++) {
    const n = (i * 6151) >>> 0;
    ctx.fillStyle = `rgba(255,255,255,${0.03 + (n % 4) * 0.02})`;
    ctx.fillRect(n % size, (n >> 7) % size, 20, 20);
  }
}

export function drawLateriteGround(ctx, size = 512) {
  // South Bangalore red soil / laterite
  ctx.fillStyle = "#a67c52";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 500; i++) {
    const n = (i * 9973) >>> 0;
    const r = 140 + (n % 40);
    const g = 90 + (n % 35);
    const b = 50 + (n % 30);
    ctx.fillStyle = `rgba(${r},${g},${b},0.4)`;
    ctx.fillRect(n % size, (n >> 8) % size, 4 + (n % 6), 3);
  }
  // Sparse grass patches
  ctx.fillStyle = "rgba(74,120,60,0.25)";
  for (let i = 0; i < 30; i++) {
    const n = (i * 4127) >>> 0;
    ctx.beginPath();
    ctx.ellipse(n % size, (n >> 6) % size, 20, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawCompoundWall(ctx, size = 512) {
  ctx.fillStyle = "#d6d3d1";
  ctx.fillRect(0, 0, size, size);
  // Painted bands (common BBMP / compound look)
  ctx.fillStyle = "#e7e5e4";
  ctx.fillRect(0, 0, size, size * 0.55);
  ctx.fillStyle = "#a8a29e";
  ctx.fillRect(0, size * 0.55, size, size * 0.45);
  // Grill spikes on top
  ctx.fillStyle = "#44403c";
  for (let x = 8; x < size; x += 16) {
    ctx.fillRect(x, 0, 3, 28);
    ctx.beginPath();
    ctx.moveTo(x - 2, 0);
    ctx.lineTo(x + 1.5, -8);
    ctx.lineTo(x + 5, 0);
    ctx.fill();
  }
  // Laterite base course
  ctx.fillStyle = "#9a6b4a";
  ctx.fillRect(0, size * 0.85, size, size * 0.15);
}

export function drawMangaloreRoof(ctx, size = 512) {
  ctx.fillStyle = "#9a3412";
  ctx.fillRect(0, 0, size, size);
  for (let row = 0; row < size; row += 18) {
    for (let col = (row / 18) % 2 === 0 ? 0 : 9; col < size; col += 18) {
      ctx.fillStyle = row % 36 === 0 ? "#7f1d1d" : "#b45309";
      ctx.beginPath();
      ctx.moveTo(col, row);
      ctx.lineTo(col + 9, row + 18);
      ctx.lineTo(col - 9, row + 18);
      ctx.closePath();
      ctx.fill();
    }
  }
}

export const ASSET_RECIPES = [
  { id: "facade_residential_01", kind: "facade", type: "residential", color: "#F5E6D3", seed: "r1" },
  { id: "facade_residential_02", kind: "facade", type: "residential", color: "#E8C4A0", seed: "r2" },
  { id: "facade_residential_03", kind: "facade", type: "residential", color: "#B8C9A8", seed: "r3" },
  { id: "facade_commercial_01", kind: "facade", type: "commercial", color: "#EDE4D7", seed: "c1" },
  { id: "facade_commercial_02", kind: "facade", type: "commercial", color: "#F0D9C0", seed: "c2" },
  { id: "facade_commercial_03", kind: "facade", type: "commercial", color: "#DFC9A8", seed: "c3" },
  { id: "facade_apartments_01", kind: "facade", type: "apartments", color: "#E8D5B7", seed: "a1" },
  { id: "facade_apartments_02", kind: "facade", type: "apartments", color: "#D4C4A8", seed: "a2" },
  { id: "facade_temple_01", kind: "facade", type: "temple", color: "#fbbf24", seed: "t1" },
  { id: "facade_school_01", kind: "facade", type: "school", color: "#dbeafe", seed: "s1" },
  { id: "facade_hospital_01", kind: "facade", type: "hospital", color: "#ecfdf5", seed: "h1" },
  { id: "facade_government_01", kind: "facade", type: "government", color: "#d6d3d1", seed: "g1" },
  { id: "road_asphalt", kind: "asphalt" },
  { id: "road_sidewalk", kind: "sidewalk" },
  { id: "ground_laterite", kind: "laterite" },
  { id: "wall_compound", kind: "compound" },
  { id: "roof_mangalore", kind: "roof" },
];
