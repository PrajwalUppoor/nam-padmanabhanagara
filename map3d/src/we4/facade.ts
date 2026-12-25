import { pick, seeded } from "./random.ts";

export const FLOOR_M = 3.1;
export type FacadePiece = {
  kind: "wall" | "window" | "door" | "balcony" | "gate" | "stairs" | "shutter";
  /** Metres from the left and from the ground, seen from the street. */
  x: number; y: number; w: number; h: number; tex: string;
};
const WALLS = ["wall_cream", "wall_pink", "wall_peach", "wall_blue", "wall_yellow", "wall_ochre", "wall_white", "wall_stain",
  "wall_cream", "wall_peach", "wall_yellow", "wall_slate"] as const;
const WINDOWS: readonly (readonly [string, number, number])[] = [
  ["win_double", 1.7, 1.4], ["win_grid", 1.7, 1.5], ["win_wood", 1.3, 1.2], ["win_slide", 1.6, 1.3], ["win_white", 1.2, 1.2],
];
const BALCONIES = ["balc_scroll", "balc_purple", "balc_grill", "balc_baluster", "balc_plain"] as const;

export function layoutFacade({ id, widthM: W, levels, open }: { id: string; widthM: number; levels: number; /** The street floor is a doorway you can walk through. */ open?: boolean }): FacadePiece[] {
  const r = seeded(id), H = levels * FLOOR_M, out: FacadePiece[] = [];
  out.push({ kind: "wall", x: 0, y: 0, w: W, h: H, tex: pick(r, WALLS) });
  const win = pick(r, WINDOWS), balcony = pick(r, BALCONIES), caged = r() < 0.25;

  let firstFloor = 1;
  if (!open && levels >= 3 && W >= 8.5 && W <= 14 && r() < 0.16) {
    const w = Math.min(10.5, W - 0.3), h = (8.2 * w) / 10.5;
    out.push({ kind: "stairs", x: (W - w) / 2, y: 0, w, h, tex: "front_stairs" });
    firstFloor = Math.ceil(h / FLOOR_M);
  }
  const cols = Math.max(1, Math.floor((W - 0.4) / 2.7)), cw = W / cols;
  const placeWindow = (c: number, y: number, maxH: number) => {
    const wide = caged && cw >= 3.4;
    const [tex, ww, hh] = wide ? (["win_cage", 3.2, 1.6] as const) : win;
    const s = Math.min(1, (cw - 0.3) / ww, maxH / hh);
    if (s > 0.35) out.push({ kind: "window", x: c * cw + (cw - ww * s) / 2, y, w: ww * s, h: hh * s, tex });
  };
  if (firstFloor === 1 && !open) {
    const doorCol = Math.floor(r() * cols), porch = cw >= 2.4 && r() < 0.5;
    const dw = Math.min(porch ? 1.8 : 1.1, W - 0.3), dh = porch ? 2.3 : 2.1;
    for (let c = 0; c < cols; c++) {
      if (c === doorCol) out.push({ kind: "door", x: c * cw + (cw - dw) / 2, y: 0, w: dw, h: dh, tex: porch ? "door_porch" : "door_wood" });
      else placeWindow(c, 0.95, 1.6);
    }
  }
  const span = cols === 1 ? 1 : 1 + Math.floor(r() * Math.min(3, cols)), from = Math.floor(r() * (cols - span + 1));
  const hasBalcony = W >= 3.2 && r() < 0.85;
  for (let f = firstFloor; f < levels; f++) {
    const y = f * FLOOR_M;
    if (hasBalcony) out.push({ kind: "balcony", x: from * cw + 0.1, y, w: span * cw - 0.2, h: 1.05, tex: balcony });
    for (let c = 0; c < cols; c++) {
      const behind = hasBalcony && c >= from && c < from + span;
      placeWindow(c, y + (behind ? 1.12 : 0.95), 1.5);
    }
  }
  return out;
}
