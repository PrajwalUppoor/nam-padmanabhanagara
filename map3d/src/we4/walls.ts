/** Collision against real wall lines, at any angle. Ground plane is x/z, in metres. */
export type P = { x: number; z: number };
export type Wall = { pts: P[]; closed: boolean; half: number; top: number };
const CELL = 16;

export function nearestOnSegment(x: number, z: number, a: P, b: P): { x: number; z: number; d: number; t: number } {
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)) : 0;
  const qx = a.x + dx * t, qz = a.z + dz * t;
  return { x: qx, z: qz, d: Math.hypot(x - qx, z - qz), t };
}
export function insidePolygon(x: number, z: number, pts: P[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

export class WallIndex {
  private cells = new Map<string, Wall[]>();
  /** Every thin wall, post and parked vehicle, in the order they were added. */
  segments: Wall[] = [];

  addPolygon(pts: P[], top = Infinity) { return this.add({ pts, closed: true, half: 0, top }); }
  addSegment(a: P, b: P, half: number, top = Infinity) { this.segments.push(this.add({ pts: [a, b], closed: false, half, top })); }

  private add(w: Wall): Wall {
    const xs = w.pts.map((p) => p.x), zs = w.pts.map((p) => p.z);
    // Padded so a single cell lookup finds everything within reach.
    const pad = 2 + w.half;
    for (let cx = Math.floor((Math.min(...xs) - pad) / CELL); cx <= Math.floor((Math.max(...xs) + pad) / CELL); cx++)
      for (let cz = Math.floor((Math.min(...zs) - pad) / CELL); cz <= Math.floor((Math.max(...zs) + pad) / CELL); cz++) {
        const k = `${cx}_${cz}`, list = this.cells.get(k);
        if (list) list.push(w); else this.cells.set(k, [w]);
      }
    return w;
  }

  /** True if a house or long wall (not a pole, tree or parked bike) is here. Used to keep the camera outside. */
  blocksView(x: number, z: number, radius: number, y = 0): boolean {
    for (const w of this.cells.get(`${Math.floor(x / CELL)}_${Math.floor(z / CELL)}`) ?? []) {
      if (y > w.top || (!w.closed && Math.hypot(w.pts[0].x - w.pts[1].x, w.pts[0].z - w.pts[1].z) < 2.5)) continue;
      if (w.closed && insidePolygon(x, z, w.pts)) return true;
      for (let i = 0; i < (w.closed ? w.pts.length : 1); i++) if (nearestOnSegment(x, z, w.pts[i], w.pts[(i + 1) % w.pts.length]).d < radius + w.half) return true;
    }
    return false;
  }

  /** Where a circle must move to stop touching walls, or null if it is already clear. Radius up to 2 m. */
  resolve(x: number, z: number, radius: number, y = 0): P | null {
    let moved = false;
    for (let pass = 0; pass < 6; pass++) {
      let hit = false;
      for (const w of this.cells.get(`${Math.floor(x / CELL)}_${Math.floor(z / CELL)}`) ?? []) {
        if (y > w.top) continue;
        const n = w.pts.length, reach = radius + w.half;
        let best = { x: 0, z: 0, d: Infinity, t: 0 }, edge = 0;
        for (let i = 0; i < (w.closed ? n : n - 1); i++) {
          const q = nearestOnSegment(x, z, w.pts[i], w.pts[(i + 1) % n]);
          if (q.d < best.d) { best = q; edge = i; }
        }
        const inside = w.closed && insidePolygon(x, z, w.pts);
        if (!inside && best.d >= reach) continue;
        let nx = x - best.x, nz = z - best.z;
        if (best.d < 1e-6) {
          const a = w.pts[edge], b = w.pts[(edge + 1) % n], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
          nx = (b.z - a.z) / l; nz = -(b.x - a.x) / l;
          if (w.closed && insidePolygon(best.x + nx * 0.01, best.z + nz * 0.01, w.pts)) { nx = -nx; nz = -nz; }
        } else { const s = (inside ? -1 : 1) / best.d; nx *= s; nz *= s; }
        x = best.x + nx * (reach + 1e-3); z = best.z + nz * (reach + 1e-3);
        hit = moved = true;
      }
      if (!hit) break;
    }
    return moved ? { x, z } : null;
  }
}
