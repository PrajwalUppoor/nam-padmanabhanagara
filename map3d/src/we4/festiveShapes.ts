import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { pick, seeded } from "./random";

type G = THREE.BufferGeometry;
/** One shape in one flat colour, ready to be baked together with others. */
export function dab(g: G, colour: string, at: number[] = [0, 0, 0], turn: number[] = [0, 0, 0], size: number | number[] = 1): G {
  const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, c = new THREE.Color(colour), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  for (const k of Object.keys(q.attributes)) if (!["position", "normal"].includes(k)) q.deleteAttribute(k);
  q.setAttribute("color", new THREE.BufferAttribute(a, 3)); const s = Array.isArray(size) ? size : [size, size, size];
  return q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(turn as [number, number, number]))), new THREE.Vector3(...s)));
}
export const bake = (parts: G[]) => mergeGeometries(parts, false)!;
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), ball = (r: number, n = 10) => new THREE.SphereGeometry(r, n, Math.max(6, n - 3)), tube = (a: number, b: number, h: number, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const lathe = (p: number[][], n = 12) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), n);
const move = (parts: G[], x: number, y: number, z: number, k: number, yaw = 0) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(k, k, k)); for (const p of parts) p.applyMatrix4(m); return parts; };

const SILK = ["#c2185b", "#d32f2f", "#f39c12", "#1b8f4d", "#1565a8", "#7b1fa2", "#e8662a", "#0f8b8d"], SKIN = ["#c98a5e", "#b9774c", "#d9a273", "#7fa7d8"], GOLD = "#e0a526", HAIR = "#15100e";
/** Painted clay figures, about 1 unit tall: standing, seated, drummers, elephants with a howdah, cows. */
function standing(r: () => number): G[] {
  const silk = pick(r, SILK), top = pick(r, SILK), skin = pick(r, SKIN), out = [dab(lathe([[0.0, 0], [0.2, 0], [0.185, 0.12], [0.15, 0.32], [0.115, 0.52]]), silk), dab(tube(0.205, 0.205, 0.035, 14), GOLD, [0, 0.03, 0]), dab(lathe([[0.11, 0.5], [0.135, 0.62], [0.13, 0.7], [0.05, 0.76]]), top), dab(ball(0.092), skin, [0, 0.845, 0.005]), dab(ball(0.097), HAIR, [0, 0.865, -0.022], [0, 0, 0], [1, 0.98, 0.93])];
  out.push(r() < 0.5 ? dab(lathe([[0.085, 0.9], [0.09, 0.94], [0.05, 1.0], [0.012, 1.07]]), GOLD) : dab(ball(0.05), HAIR, [0, 0.9, -0.1])); out.push(dab(box(0.045, 0.5, 0.02), GOLD, [0.05, 0.55, 0.115], [0.12, 0, 0.5]));
  for (const s of [1, -1]) { const up = r() < 0.35; out.push(dab(tube(0.03, 0.026, 0.24, 7), skin, [s * 0.15, up ? 0.66 : 0.58, 0.05], [up ? -0.9 : -0.35, 0, s * 0.35]), dab(ball(0.03, 7), skin, [s * 0.17, up ? 0.74 : 0.47, up ? 0.15 : 0.09])); }
  for (const x of [-0.032, 0.032]) out.push(dab(ball(0.012, 6), "#120c0a", [x, 0.855, 0.086])); out.push(dab(ball(0.009, 6), "#b3001b", [0, 0.885, 0.088])); return out;
}
function seated(r: () => number): G[] {
  const silk = pick(r, SILK), top = pick(r, SILK), skin = pick(r, SKIN), out = [dab(ball(0.24, 12), silk, [0, 0.1, 0.03], [0, 0, 0], [1.15, 0.5, 0.95]), dab(lathe([[0.13, 0.15], [0.145, 0.32], [0.13, 0.42], [0.05, 0.48]]), top), dab(ball(0.095), skin, [0, 0.565, 0.01]), dab(ball(0.1), HAIR, [0, 0.585, -0.02], [0, 0, 0], [1, 0.98, 0.92]), dab(lathe([[0.09, 0.62], [0.095, 0.66], [0.05, 0.74], [0.012, 0.82]]), GOLD)];
  for (const s of [1, -1]) out.push(dab(tube(0.032, 0.027, 0.25, 7), skin, [s * 0.16, 0.3, 0.09], [-0.8, 0, s * 0.25])); for (const x of [-0.034, 0.034]) out.push(dab(ball(0.013, 6), "#120c0a", [x, 0.575, 0.096])); if (r() < 0.5) out.push(dab(tube(0.075, 0.075, 0.26, 12), "#7a3b16", [0, 0.24, 0.24], [0, 0, 1.57]), dab(tube(0.077, 0.077, 0.02, 12), "#f1e4c8", [0.13, 0.24, 0.24], [0, 0, 1.57]), dab(tube(0.077, 0.077, 0.02, 12), "#f1e4c8", [-0.13, 0.24, 0.24], [0, 0, 1.57])); return out;
}
function elephant(r: () => number): G[] {
  const grey = pick(r, ["#6d6a70", "#837d80", "#57535a"]), silk = pick(r, SILK), out = [dab(ball(0.26, 12), grey, [0, 0.42, 0], [0, 0, 0], [0.85, 0.85, 1.2]), dab(ball(0.17, 12), grey, [0, 0.56, 0.32]), dab(box(0.4, 0.03, 0.34), silk, [0, 0.645, -0.02]), dab(box(0.46, 0.24, 0.3), silk, [0, 0.52, -0.02]), dab(box(0.47, 0.03, 0.31), GOLD, [0, 0.4, -0.02]), dab(box(0.24, 0.05, 0.22), GOLD, [0, 0.69, -0.02]), dab(lathe([[0.16, 0.92], [0.15, 0.95], [0.08, 1.02], [0.012, 1.1]]), GOLD, [0, 0, -0.02]), dab(box(0.1, 0.16, 0.02), silk, [0, 0.6, 0.48], [-0.2, 0, 0])];
  for (const [x, z] of [[0.13, 0.18], [-0.13, 0.18], [0.13, -0.19], [-0.13, -0.19]]) out.push(dab(tube(0.065, 0.07, 0.32, 9), grey, [x, 0.16, z])); for (const s of [1, -1]) { out.push(dab(ball(0.13, 9), grey, [s * 0.18, 0.58, 0.27], [0, s * 0.5, 0], [0.75, 1, 0.15]), dab(new THREE.ConeGeometry(0.02, 0.14, 7), "#f4ecd8", [s * 0.07, 0.42, 0.47], [2.2, 0, 0])); for (const z of [0.09, -0.13]) out.push(dab(tube(0.01, 0.01, 0.24, 5), GOLD, [s * 0.11, 0.82, z - 0.0])); }
  for (let i = 0; i < 6; i++) out.push(dab(ball(0.052 - i * 0.004, 7), grey, [0, 0.5 - i * 0.07, 0.47 + Math.sin(i * 0.6) * 0.035])); return out;
}
function cow(r: () => number): G[] {
  const hide = pick(r, ["#f0ece2", "#e2d5bd", "#8b5a35"]), out = [dab(ball(0.17, 10), hide, [0, 0.33, 0], [0, 0, 0], [0.8, 0.8, 1.45]), dab(ball(0.09, 9), hide, [0, 0.47, 0.27], [0.5, 0, 0], [0.8, 0.9, 1.35]), dab(new THREE.TorusGeometry(0.1, 0.02, 6, 14), pick(r, SILK), [0, 0.4, 0.2], [0.5, 0, 0])];
  for (const [x, z] of [[0.08, 0.15], [-0.08, 0.15], [0.08, -0.16], [-0.08, -0.16]]) out.push(dab(tube(0.03, 0.028, 0.26, 7), hide, [x, 0.13, z])); for (const s of [1, -1]) out.push(dab(new THREE.ConeGeometry(0.016, 0.13, 6), GOLD, [s * 0.05, 0.6, 0.24], [0, 0, -s * 0.4])); return out;
}
const figure = (r: () => number) => { const k = r(); return k < 0.5 ? standing(r) : k < 0.74 ? seated(r) : k < 0.89 ? elephant(r) : cow(r); };

/** Green cloth steps with gold edges, purple silk behind, brass lamps, fruit and a lit village on the floor. Faces +z, back wall at z = 0. */
export function dollDisplay(id: string, width: number) {
  const r = seeded(`dolls:${id}`), W = Math.min(2.5, width), solid: G[] = [], lights: [number, number, number, string][] = [], steps = 7, up = 0.205, deep = 0.19;
  const cloth = pick(r, ["#0c6b3a", "#0c6b3a", "#9b1c31", "#123f8a"]);
  for (let s = 0; s < steps; s++) {
    const h = (steps - s) * up, z = s * deep + deep / 2 + 0.05; solid.push(dab(box(W, h, deep), cloth, [0, h / 2, z]), dab(box(W + 0.01, 0.022, 0.008), GOLD, [0, h - 0.02, z + deep / 2 + 0.003]), dab(box(W + 0.01, 0.01, 0.008), GOLD, [0, h - 0.055, z + deep / 2 + 0.003]));
    const tall = s === 0 ? 0.36 : 0.2 + r() * 0.025, n = Math.floor(W / (s === 0 ? 0.42 : 0.225)); for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * (W - 0.08) + (r() - 0.5) * 0.02; solid.push(...move(s === 0 ? standing(r) : figure(r), x, h, z + (r() - 0.5) * 0.02, tall * (0.9 + r() * 0.2), (r() - 0.5) * 0.35)); }
    for (let i = 0; i < 9; i++) lights.push([((i + 0.5) / 9 - 0.5) * W, h - 0.075 - Math.sin(i * 2.4) * 0.015, z + deep / 2 + 0.02, ["#ffd27a", "#ff6fae", "#7ab8ff"][(i + s) % 3]]);
  }
  // Silk on a rail, with gold stripes and marigold tassels.
  solid.push(dab(box(W + 0.2, 1.05, 0.02), "#8e1596", [0, 1.98, 0.02]), dab(tube(0.018, 0.018, W + 0.4, 8), "#b9b2a6", [0, 2.52, 0.04], [0, 0, 1.57])); for (let i = 0; i < 6; i++) { const x = ((i + 0.5) / 6 - 0.5) * (W + 0.1), y = 2.12 + (i % 2) * 0.12; solid.push(dab(box(0.045, 1.04, 0.006), "#c9a15a", [x, 1.98, 0.034]), dab(ball(0.045, 9), "#f08a12", [x, y, 0.05], [0, 0, 0], [1, 1, 0.5]), dab(ball(0.022, 7), "#c21a1a", [x, y, 0.07]), dab(new THREE.ConeGeometry(0.024, 0.09, 7), GOLD, [x, y - 0.1, 0.05])); }
  const front = steps * deep + 0.05;
  for (const s of [1, -1]) { const x = s * (W / 2 - 0.02), z = front + 0.2; solid.push(dab(lathe([[0.0, 0], [0.11, 0], [0.1, 0.03], [0.03, 0.07], [0.028, 0.16], [0.045, 0.19], [0.022, 0.22], [0.02, 0.38], [0.042, 0.41], [0.02, 0.44], [0.02, 0.52], [0.09, 0.57], [0.095, 0.59], [0.0, 0.575]], 16), "#d8c9a4", [x, 0, z])); lights.push([x, 0.625, z, "#ffb648"]); }
  solid.push(dab(tube(0.17, 0.15, 0.025, 20), "#b5642f", [0.35, 0.02, front + 0.26])); for (let i = 0; i < 4; i++) solid.push(dab(new THREE.TorusGeometry(0.1, 0.02, 7, 10, 1.7), "#f2c21c", [0.33 + i * 0.012, 0.045 + i * 0.018, front + 0.26 + i * 0.012], [1.4, 0, 0.3 + i * 0.1])); solid.push(dab(ball(0.045, 9), "#c8322b", [0.43, 0.075, front + 0.22]), dab(ball(0.055, 9), "#6b4423", [0.42, 0.08, front + 0.33]));
  // A small village to one side on the floor, lit with a string of bulbs.
  const vx = -W / 2 + 0.55, vz = front + 0.62; solid.push(dab(box(1.0, 0.012, 0.72), "#2c8f3f", [vx, 0.007, vz]), dab(box(1.0, 0.014, 0.2), "#e07aa8", [vx, 0.008, vz + 0.05])); for (let i = 0; i < 9; i++) solid.push(...move(figure(r), vx - 0.44 + i * 0.11, 0.015, vz + 0.05, 0.11, 1.57)); for (const [x, c] of [[-0.3, "#d8b06a"], [0.05, "#c96f4a"], [0.34, "#d8b06a"]] as const) solid.push(dab(box(0.15, 0.1, 0.12), c, [vx + x, 0.06, vz - 0.22]), dab(new THREE.ConeGeometry(0.13, 0.09, 4), "#8a4b25", [vx + x, 0.155, vz - 0.22], [0, 0.785, 0]));
  for (let i = 0; i < 5; i++) solid.push(dab(tube(0.008, 0.01, 0.1, 5), "#6b4a2b", [vx - 0.42 + i * 0.21, 0.06, vz + 0.26]), dab(ball(0.045, 7), "#2f7d32", [vx - 0.42 + i * 0.21, 0.13, vz + 0.26])); for (let i = 0; i < 16; i++) lights.push([vx - 0.5 + (i % 8) * 0.143, 0.03, vz + (i < 8 ? -0.35 : 0.35), ["#ffd27a", "#ff9ad0", "#9bd0ff"][i % 3]]);
  return { solid: bake(solid), lights, depth: front };
}

/** A garland along a line of points: bands of white, red and marigold, as they tie them here. */
export function garland(pts: number[][], thick = 0.05, every = 0.055, white = true): G[] {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...(p as [number, number, number])))), L = curve.getLength(), n = Math.max(2, Math.floor(L / every)), out: G[] = [];
  for (let i = 0; i <= n; i++) { const p = curve.getPointAt(i / n), band = Math.floor(i / 6) % (white ? 4 : 2), c = white ? ["#f6efcf", "#f28c0f", "#b3122a", "#f7b91d"][band] : ["#f28c0f", "#f7b91d"][band]; out.push(dab(new THREE.IcosahedronGeometry(thick * (band === 1 ? 1.1 : 1), 0), c, [p.x, p.y, p.z], [i * 1.3, i * 2.1, i * 0.7])); }
  return out;
}
/** Mango leaves in a row over a door, with marigolds between; a garland down each side when `rich`. */
export function doorGarland(w: number, h: number, rich: boolean): G {
  const out: G[] = [], n = Math.max(5, Math.round(w / 0.13)), leaf = () => { const g = new THREE.ConeGeometry(0.045, 0.24, 4); g.scale(1, 1, 0.18); return g; };
  for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * w, y = h - 0.05 - Math.sin((i / n) * Math.PI) * 0.05; out.push(dab(leaf(), i % 3 ? "#3d7a26" : "#558f2f", [x, y - 0.13, 0.02], [Math.PI, 0, (i % 2 ? 1 : -1) * 0.12]), dab(new THREE.IcosahedronGeometry(0.036, 0), i % 2 ? "#f28c0f" : "#f7b91d", [x, y, 0.03])); }
  if (rich) { const swag: number[][] = [[-w / 2 - 0.05, 0.75, 0.05], [-w / 2 - 0.06, h * 0.7, 0.05], [-w / 2, h + 0.08, 0.06]]; for (let i = 1; i <= 6; i++) swag.push([(i / 6 - 0.5) * w, h + (i % 2 ? -0.08 : 0.08), 0.06]); swag.push([w / 2 + 0.06, h * 0.7, 0.05], [w / 2 + 0.05, 0.75, 0.05]); out.push(...garland(swag)); }
  return bake(out);
}

/** The ratha: carved wooden base on solid wheels, open shrine, and a round tower of bright cloth bands with a gold kalasha. */
export function chariot() {
  const out: G[] = [], wood = "#5a2d14", dark = "#3a1c0d", wheels: G[] = [];
  for (const [y, s, h] of [[0.75, 2.7, 0.2], [0.95, 2.45, 0.22], [1.17, 2.65, 0.14], [1.31, 2.35, 0.26], [1.57, 2.75, 0.12]]) out.push(dab(box(s, h, s * 1.08), y === 0.95 || y === 1.31 ? wood : dark, [0, y + h / 2, 0]));
  for (let i = 0; i < 9; i++) for (const s of [1, -1]) out.push(dab(box(0.16, 0.18, 0.05), "#8b4a20", [(i - 4) * 0.26, 1.44, s * 1.28]), dab(box(0.05, 0.18, 0.16), "#8b4a20", [s * 1.19, 1.44, (i - 4) * 0.27])); for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.28; out.push(dab(ball(0.045, 7), GOLD, [Math.max(-1.38, Math.min(1.38, Math.cos(a) * 2)), 1.7, Math.max(-1.46, Math.min(1.46, Math.sin(a) * 2.1))])); }
  for (const x of [-1.12, 1.12]) for (const z of [-1.18, 1.18]) out.push(dab(tube(0.07, 0.085, 2.0, 10), "#a5311f", [x, 2.7, z]), dab(tube(0.1, 0.1, 0.06, 10), GOLD, [x, 1.95, z]), dab(tube(0.1, 0.1, 0.06, 10), GOLD, [x, 3.5, z]), ...garland([[x, 3.6, z * 1.06], [x * 1.05, 2.8, z * 1.09], [x, 2.0, z * 1.06]], 0.07, 0.085));
  const bands = ["#e8680f", "#17489b", "#f3b71a", "#b3122a", "#f07b16", "#1d7a41", "#f3b71a", "#17489b", "#e8680f", "#b3122a"], prof = [[1.72, 3.62], [1.86, 3.85], [1.88, 4.1], [1.8, 4.35], [1.66, 4.6], [1.47, 4.85], [1.24, 5.08], [0.97, 5.3], [0.68, 5.5], [0.38, 5.68], [0.14, 5.84]];
  for (let i = 0; i < 10; i++) out.push(dab(lathe([prof[i], prof[i + 1]], 28), bands[i])); for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283; out.push(dab(new THREE.ConeGeometry(0.13, 0.36, 3), i % 2 ? "#f3b71a" : "#b3122a", [Math.sin(a) * 1.74, 3.47, Math.cos(a) * 1.74], [Math.PI, a, 0])); }
  for (const y of [3.62, 4.35, 5.08]) { const R = y === 3.62 ? 1.78 : y === 4.35 ? 1.84 : 1.28, p: number[][] = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * 6.283; p.push([Math.sin(a) * R, y - (i % 2) * 0.16, Math.cos(a) * R]); } out.push(...garland(p, 0.07, 0.11, false)); } for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; out.push(...garland([[Math.sin(a) * 1.8, 3.6, Math.cos(a) * 1.8], [Math.sin(a) * 1.84, 2.75 + (i % 2) * 0.35, Math.cos(a) * 1.84]], 0.06, 0.08)); }
  out.push(dab(lathe([[0.0, 5.8], [0.2, 5.84], [0.12, 5.92], [0.24, 6.08], [0.2, 6.24], [0.07, 6.32], [0.1, 6.38], [0.012, 6.62]], 18), GOLD), dab(tube(0.018, 0.018, 1.0, 6), "#7a4a22", [0, 6.9, 0]), dab(new THREE.ConeGeometry(0.24, 0.8, 3).scale(1, 1, 0.05), "#f4740e", [0.38, 7.2, 0], [0, 0, -1.57]));
  for (const x of [-1.42, 1.42]) for (const z of [-0.82, 0.82]) { const w = [dab(tube(0.52, 0.52, 0.2, 24), wood, [0, 0, 0], [0, 0, 1.57]), dab(tube(0.56, 0.56, 0.1, 24), "#2a2a2c", [0, 0, 0], [0, 0, 1.57]), dab(tube(0.14, 0.14, 0.28, 12), GOLD, [0, 0, 0], [0, 0, 1.57])]; for (let i = 0; i < 6; i++) w.push(dab(box(0.22, 0.07, 0.8), i % 2 ? "#a5311f" : GOLD, [0, 0, 0], [(i * Math.PI) / 6, 0, 0])); wheels.push(bake(w).translate(x, 0, z)); }
  return { body: bake(out), wheels };
}
/** The festival stage on the ground: cloth roof on poles, steps, silk behind and marigolds in front. */
export function pandal() {
  const out: G[] = [dab(box(7.4, 0.7, 5), "#8f1a22", [0, 0.35, 0]), dab(box(7.5, 0.08, 5.1), GOLD, [0, 0.72, 0]), dab(box(7, 4, 0.1), "#7a1050", [0, 2.7, -2.3]), dab(box(2, 0.24, 0.6), "#c7b28a", [0, 0.12, 3]), dab(box(2, 0.48, 0.4), "#c7b28a", [0, 0.24, 2.7]), dab(box(2.2, 0.45, 1.7), "#0c6b3a", [0, 0.98, -1])];
  for (let i = 0; i < 15; i++) out.push(dab(box(0.24, 4, 0.03), i % 2 ? "#f08a12" : "#b3122a", [(i - 7) * 0.48, 2.7, -2.23])); for (const x of [-3.6, 3.6]) for (const z of [-2.4, 2.4]) out.push(dab(tube(0.09, 0.11, 5, 10), "#d9a93a", [x, 2.5, z]), ...garland([[x, 4.9, z], [x * 1.02, 3.2, z * 1.04], [x, 1.2, z]], 0.085, 0.1));
  for (let i = 0; i < 16; i++) { const w = 7.8 / 16, x = -3.9 + (i + 0.5) * w, c = ["#f4740e", "#fbe7c4"][i % 2], rise = (q: number) => 5.9 - Math.abs(q) * 0.27; out.push(dab(box(w * 1.04, 0.04, 5.6), c, [x, rise(x), 0], [0, 0, x > 0 ? -0.264 : 0.264]), dab(box(w * 0.98, 0.42, 0.03), i % 4 === 0 ? "#b3122a" : c, [x, 4.72, 2.72]), dab(new THREE.ConeGeometry(w * 0.45, 0.24, 3).scale(1, 1, 0.12), c, [x, 4.4, 2.72], [Math.PI, 0, 0])); }
  const sw: number[][] = []; for (let i = 0; i <= 12; i++) sw.push([-3.6 + i * 0.6, i % 2 ? 4.15 : 4.6, 2.6]); out.push(...garland(sw, 0.09, 0.1)); const fr: number[][] = []; for (let i = 0; i <= 14; i++) fr.push([-3.6 + i * 0.514, i % 2 ? 0.42 : 0.66, 2.56]); out.push(...garland(fr, 0.07, 0.09, false)); return bake(out);
}
/** A gold band round the bottom of a skirt or kurta. */
export const hem = (robe: "kurta" | "flare") => { const g = robe === "flare" ? lathe([[0.405, 0.35], [0.41, 0.335], [0.445, 0.25], [0.45, 0.235]], 40) : lathe([[0.268, 0.51], [0.281, 0.455]], 18), p = g.attributes.position; if (robe === "flare") for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = 1.012 + Math.sin(Math.atan2(x, z) * 12) * 0.07 * (1 - (p.getY(i) - 0.17) / 0.87); p.setX(i, x * k); p.setZ(i, z * k); } g.computeVertexNormals(); return g; };
/** A clay lamp, and a paper lantern shaped like a star-cut box. */
export const diya = () => bake([dab(lathe([[0, 0], [0.045, 0], [0.08, 0.04], [0.085, 0.05], [0.05, 0.035], [0, 0.03]], 10), "#a2552c")]);
export const kurta = () => { const g = lathe([[0.155, 1.12], [0.175, 1.0], [0.205, 0.85], [0.245, 0.62], [0.275, 0.46]], 18); g.computeVertexNormals(); return g; };
export const flare = () => { const pts: number[][] = [[0.15, 1.04], [0.19, 0.95], [0.27, 0.7], [0.38, 0.42], [0.47, 0.17]], g = lathe(pts, 40), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(x, z), k = 1 + Math.sin(a * 12) * 0.07 * (1 - (y - 0.17) / 0.87); p.setX(i, x * k); p.setZ(i, z * k); } g.computeVertexNormals(); return g; };
