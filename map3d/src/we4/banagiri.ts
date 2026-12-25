import { project } from "../game/geo.ts";
import { insidePolygon, type P } from "./walls.ts";
import { PROMONT } from "./skyline.ts";

/** Banagiri Park. Its outline is the one on the map; places inside are metres east and north of the middle. */
const O = project(12.923, 77.5586), put = (e: number, n: number): P => ({ x: O.x + e, z: -(O.y + n) });
const line = (l: number[][]) => l.map(([e, n]) => put(e, n));
const OUTLINE = [[-5, 49.5], [34.5, 43.2], [20.7, -73.3], [-30.2, -56.8], [-10.8, 24.6]];
export const PARK = line(OUTLINE), inPark = (x: number, z: number) => insidePolygon(x, z, PARK);
const W0 = OUTLINE[3], W1 = OUTLINE[4], L = Math.hypot(W1[0] - W0[0], W1[1] - W0[1]), U = [(W1[0] - W0[0]) / L, (W1[1] - W0[1]) / L], IN = [U[1], -U[0]];
/** A point on the west terrace: metres along the edge from the south end, and metres in from it. */
const terrace = (along: number, back: number) => put(W0[0] + U[0] * along + IN[0] * back, W0[1] + U[1] * along + IN[1] * back);
export const FACE = Math.atan2(PROMONT.x - terrace(42, 3).x, PROMONT.z - terrace(42, 3).z);
export type Seat = P & { yaw: number };
export const SEATS: Seat[] = [18, 26, 34, 42, 50, 58, 66].map((a) => ({ ...terrace(a, 4.4), yaw: FACE }));
export const SPOT = SEATS[3];
/** Steel handrail along the west and south edges, where the ground drops away. */
export const RAILS: P[][] = [[terrace(2, 0.6), terrace(L - 4, 0.6)], [terrace(2, 0.6), put(20, -72)]];
export const TILED: { pts: P[]; w: number }[] = [
  { pts: [terrace(1, 4.6), terrace(L - 1, 4.6)], w: 8.2 }, { pts: line([[-18, -14], [6, -19], [24, -23], [20, -61], [-24, -57]]), w: 3 }, { pts: line([[6, -19], [8, -9], [21, -11], [30, 37], [-4, 42], [-14, -5]]), w: 3 }, { pts: line([[30, 37], [32, 45]]), w: 3 }];
export const HEDGES: P[][] = [line([[31.5, 38], [25, -14]]), line([[23.5, -26], [19.6, -68]]), line([[2, 36], [24, 33]]), line([[-6, 0], [-1, 30]]), line([[-14, -25], [14, -28]]), line([[-14, -25], [-17, -50]])];
export const LAMPS: P[] = [terrace(4, 1.4), terrace(24, 8.4), terrace(60, 8.4), terrace(L - 5, 1.4), put(19, 5), put(24, 30), put(4, 34), put(17, -40), put(6, -64)];
export const TREES: P[] = [[12, 24], [20, 14], [13, 4], [1, 14], [18, 28], [27, 40.5], [9, 38], [12, -35], [3, -33], [14, -52], [4, -50], [-8, -36], [21, -66], [-4, -62]].map(([e, n]) => put(e, n));
export const FLOWERS: P[] = line([[7, 12], [7, 22], [15, 18], [6, -43], [-6, -46]]);

export const SCENE_S = 30;
/** Half a minute on the bench: the evening runs ahead and the view closes in on the ridge. */
export function sceneAt(t: number) { const u = Math.max(0, Math.min(1, t / SCENE_S)), z = u * u * (3 - 2 * u); return { hour: 17.25 + 1.4 * u, fov: 60 - 27 * z, back: 3.7 + 3.1 * z, high: 1.6 + 0.35 * z }; }
export const SCENE_LINES: [number, string][] = [[1.5, "The best seat in Padmanabhanagar, and nobody charges for it."], [9.5, "The sun goes down behind Hanumagiri."], [17, "One more minute, ma. Then home."], [24, "And the lights come on in Promont."]];
