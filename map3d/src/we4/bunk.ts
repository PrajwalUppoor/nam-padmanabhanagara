import { project } from "../game/geo.ts";
import type { P } from "./walls.ts";

/** DG petrol bunk. The canopy is the outline on the map (22 x 19 m, turned 10 degrees); the front faces Ring Road, south. */
const O = project(12.92218, 77.55995), at = (e: number, n: number): P => ({ x: O.x + e, z: -(O.y + n) });
const NW = at(-7, 9), NE = at(15, 5), SE = at(12, -14), SW = at(-10, -10), L = Math.hypot(NE.x - NW.x, NE.z - NW.z);
export const BUNK: P = { x: (NW.x + NE.x + SE.x + SW.x) / 4, z: (NW.z + NE.z + SE.z + SW.z) / 4 };
const u = { x: (NE.x - NW.x) / L, z: (NE.z - NW.z) / L }, v = { x: -u.z, z: u.x };
export const CANOPY = { w: 22, d: 18.5, y: 5.2, h: 0.95 }, YAW = Math.atan2(v.x, v.z);
/** From the bunk's own space (x along the canopy, z towards Ring Road) to the world. */
export const bunkAt = (x: number, z: number): P => ({ x: BUNK.x + u.x * x + v.x * z, z: BUNK.z + u.z * x + v.z * z });
export const onForecourt = (x: number, z: number, more = 0) => { const dx = x - BUNK.x, dz = z - BUNK.z; return Math.abs(dx * u.x + dz * u.z) < 12.5 + more && Math.abs(dx * v.x + dz * v.z) < 10.5 + more; };
/** Islands with a pillar in the middle and a pump on either side of it. */
export const ISLANDS = [[-6, 5], [6, 5], [-6, -1.6], [6, -1.6]].map(([x, z]) => ({ x, z, w: 4.6, d: 1.1 }));
export const PUMPS = ISLANDS.flatMap((i) => [-1.35, 1.35].map((s) => ({ x: i.x + s, z: i.z })));
export const OFFICE = { x: 5.4, z: -7.2, w: 8, d: 3 };
export const MAST = at(6, 28);
/** Who is filling up: turned along the lanes between the islands. */
export const FILLING = [{ kind: "scooter" as const, ...bunkAt(-5.4, 6.7), yaw: YAW + Math.PI / 2, seed: 3 }, { kind: "car" as const, ...bunkAt(6.4, 1.4), yaw: YAW + Math.PI / 2, seed: 7 }, { kind: "car" as const, ...bunkAt(-6.2, 1.5), yaw: YAW - Math.PI / 2, seed: 10 }];
/** Concrete planters between Ring Road and its side road. */
const LINE = [[-50, -14], [-23, -20], [8, -24.7], [17, -26.6]].map(([e, n]) => at(e, n));
export const PLANTERS = LINE.slice(1).flatMap((b, i) => { const a = LINE[i], D = Math.hypot(b.x - a.x, b.z - a.z), n = Math.floor(D / 3.6), yaw = Math.atan2(b.x - a.x, b.z - a.z); return Array.from({ length: n }, (_, k) => ({ x: a.x + ((b.x - a.x) * (k + 0.5)) / n, z: a.z + ((b.z - a.z) * (k + 0.5)) / n, yaw })); });
export const ATTENDANTS = [{ ...bunkAt(-4.4, 5.75), yaw: YAW }, { ...bunkAt(5, -0.75), yaw: YAW }];
export const LINES = ["\"Zero nodi, sir.\" Always look at the zero first.", "\"Full tank-aa?\" You look at your wallet. \"Two hundred.\"", "\"Phone inside, please. Petrol bunk, not selfie point.\"", "\"Air? That side. Queue is also that side.\""];
