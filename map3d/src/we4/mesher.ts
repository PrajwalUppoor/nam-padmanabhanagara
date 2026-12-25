import type { P } from "./walls.ts";

export type TextureInfo = { layers: { name: string; layer: number; m: number[]; color: string }[] };
export type Chunk = { key: string; position: number[]; normal: number[]; uv: number[]; layer: number[]; color: number[]; index: number[] };
/** Side of one drawing block, and how far blocks of houses / street things are drawn. */
export const CHUNK_M = 130, HOUSES_M = 270, THINGS_M = 190;

export class Mesher {
  chunks = new Map<string, Chunk>(); private c!: Chunk;
  private info = new Map<string, { layer: number; m: number[] }>();
  constructor(tex: TextureInfo) { for (const l of tex.layers) this.info.set(l.name, l); }
  at(x: number, z: number) {
    const key = `${Math.floor(x / CHUNK_M)}_${Math.floor(z / CHUNK_M)}`;
    let c = this.chunks.get(key);
    if (!c) this.chunks.set(key, (c = { key, position: [], normal: [], uv: [], layer: [], color: [], index: [] }));
    this.c = c;
  }
  size(tex: string) { return this.info.get(tex)!.m; }
  /** Corners go bottom-left, bottom-right, top-right, top-left as seen from the front. */
  quad(p: number[][], uv: number[], tex: string, lo: number, hi: number, tint: number[]) {
    const c = this.c, i = c.position.length / 3, [a, b, , d] = p;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map((q) => q / l);
    const layer = this.info.get(tex)!.layer, us = [uv[0], uv[2], uv[2], uv[0]], vs = [uv[1], uv[1], uv[3], uv[3]];
    for (let k = 0; k < 4; k++) {
      c.position.push(...p[k]); c.normal.push(...n); c.uv.push(us[k], vs[k]); c.layer.push(layer);
      const s = k < 2 ? lo : hi; c.color.push(tint[0] * s, tint[1] * s, tint[2] * s);
    }
    c.index.push(i, i + 1, i + 2); if (p[2] !== p[3]) c.index.push(i, i + 2, i + 3);
  }
  triangles(points: number[][], faces: number[][], tex: string, tint: number[]) {
    const c = this.c, i = c.position.length / 3, { layer, m } = this.info.get(tex)!;
    for (const p of points) { c.position.push(...p); c.normal.push(0, 1, 0); c.uv.push(p[0] / m[0], p[2] / m[1]); c.layer.push(layer); c.color.push(...tint); }
    for (const f of faces) {
      const [a, b, d] = f.map((k) => points[k]);
      const up = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]) > 0;
      c.index.push(i + f[0], i + (up ? f[1] : f[2]), i + (up ? f[2] : f[1]));
    }
  }
}

export const WHITE = [1, 1, 1];
export const FIT = [0.006, 0.994, 0.994, 0.006];

/** A flat drawing surface standing on the street: x runs right, y up, `out` towards the viewer. */
export class Face {
  m: Mesher; o: P; r: P; n: P; base: number;
  constructor(m: Mesher, o: P, r: P, n: P, base = 0) { this.m = m; this.o = o; this.r = r; this.n = n; this.base = base; }
  p(x: number, y: number, out: number) { return [this.o.x + this.r.x * x + this.n.x * out, this.base + y, this.o.z + this.r.z * x + this.n.z * out]; }
  rect(x: number, y: number, w: number, h: number, out: number, tex: string, uv: number[], lo: number, hi: number, tint = WHITE) {
    this.m.quad([this.p(x, y, out), this.p(x + w, y, out), this.p(x + w, y + h, out), this.p(x, y + h, out)], uv, tex, lo, hi, tint);
  }
  photo(x: number, y: number, w: number, h: number, out: number, tex: string, light = 1, tint = WHITE) { this.rect(x, y, w, h, out, tex, FIT, light * 0.9, light, tint); }
  /** Repeating wall paint, dirtier near the ground and under the roof line. */
  paint(w: number, h: number, tex: string, tint: number[]) {
    const [mw, mh] = this.m.size(tex), bands = [[0, 0.8, 0.5, 0.9], [0.8, Math.max(0.9, h - 0.6), 0.9, 1], [Math.max(0.9, h - 0.6), h, 1, 0.78]];
    for (const [y0, y1, lo, hi] of bands) if (y1 - y0 > 0.01) this.rect(0, y0, w, y1 - y0, 0, tex, [0, -y0 / mh, w / mw, -y1 / mh], lo, hi, tint);
  }
  /** Part of a painted wall, lined up with the paint around it. */
  part(x: number, y: number, w: number, h: number, tex: string, tint: number[], lo = 0.9, hi = 1) {
    const [mw, mh] = this.m.size(tex); if (w > 0.01 && h > 0.01) this.rect(x, y, w, h, 0, tex, [x / mw, -y / mh, (x + w) / mw, -(y + h) / mh], lo, hi, tint);
  }
  /** Box sticking out of the surface; `front` overrides the front face picture. */
  box(x: number, y: number, w: number, h: number, from: number, to: number, tex: string, tint: number[], light = 1, front?: string, back = false) {
    const d = to - from, [mw, mh] = this.m.size(tex), q = (a: number[][], ww: number, hh: number, lo: number, hi: number, t = tex, uv?: number[]) =>
      this.m.quad(a, uv ?? [0, 0, ww / mw, -hh / mh], t, lo * light, hi * light, t === tex ? tint : WHITE);
    const P = (a: number, b: number, c: number) => this.p(x + a, y + b, c);
    const [fw] = front ? this.m.size(front) : [1], fuv = front ? [0, 0.994, Math.max(1, Math.round(w / fw)), 0.006] : undefined;
    q([P(0, 0, to), P(w, 0, to), P(w, h, to), P(0, h, to)], w, h, 0.82, 1, front ?? tex, fuv);
    q([P(0, 0, from), P(0, 0, to), P(0, h, to), P(0, h, from)], d, h, 0.62, 0.82);
    q([P(w, 0, to), P(w, 0, from), P(w, h, from), P(w, h, to)], d, h, 0.62, 0.82);
    q([P(0, h, to), P(w, h, to), P(w, h, from), P(0, h, from)], w, d, 1, 0.9);
    if (y > 0.05) q([P(0, 0, from), P(w, 0, from), P(w, 0, to), P(0, 0, to)], w, d, 0.4, 0.5);
    if (back) q([P(w, 0, from), P(0, 0, from), P(0, h, from), P(w, h, from)], w, h, 0.6, 0.85);
  }
}
