/** Walk, jog and run built from foot paths: the feet are placed on the ground first and the legs solved to reach them. */
export const WALK = 1.7, JOG = 4.2, RUN = 7.8;
const THIGH = 0.41, SHIN = 0.4, HIP = 0.89, ANKLE = 0.08;
//           speed, stride m, share of time planted, crouch, foot lift, heel rise, bob, lean, arm swing, elbow
const TABLE = [[0.4, 0.7, 0.62, 0.012, 0.05, 0.06, 0.006, 0.01, 0.12, 0.15], [WALK, 1.36, 0.58, 0.03, 0.09, 0.12, 0.014, 0.03, 0.38, 0.28], [JOG, 2.75, 0.3, 0.07, 0.26, 0.12, -0.03, 0.12, 0.62, 1.45], [RUN, 3.9, 0.21, 0.08, 0.34, 0.13, -0.04, 0.24, 0.95, 1.6], [12, 4.8, 0.17, 0.09, 0.36, 0.14, -0.045, 0.3, 1.05, 1.65]];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), ease = (t: number) => t * t * (3 - 2 * t);
function row(speed: number) {
  const s = clamp(speed, TABLE[0][0], 12); let i = 0; while (i < TABLE.length - 2 && s > TABLE[i + 1][0]) i++;
  const f = (s - TABLE[i][0]) / (TABLE[i + 1][0] - TABLE[i][0]); return TABLE[i].map((v, k) => v + (TABLE[i + 1][k] - v) * f);
}
export const strideFor = (speed: number) => row(speed)[1];

/** Ankle position beside the body (z forward, y up) at one moment of its own step, 0..1. */
export function footAt(speed: number, u: number, r = row(speed)) {
  const [, stride, duty, , lift, heel] = r, reach = stride * duty;
  if (u < duty) { const s = u / duty; return { z: reach * (0.5 - s), y: ANKLE + heel * ease(clamp((s - 0.5) / 0.5, 0, 1)), planted: true }; }
  const v = (u - duty) / (1 - duty), T = (1 - duty) * stride;
  // Leaves and meets the ground already moving with it, so there is no snap at either end.
  const h00 = 2 * v ** 3 - 3 * v * v + 1, h10 = v ** 3 - 2 * v * v + v, h01 = 1 - h00, h11 = v ** 3 - v * v;
  return { z: -reach / 2 * h00 - T * h10 + reach / 2 * h01 - T * h11, y: ANKLE + heel * (1 - ease(v)) + lift * Math.sin(Math.PI * v ** 0.85) ** 1.5, planted: false };
}

/** Sole angle against the ground, toes down positive: heel first, flat, then a push off the toes. */
function sole(u: number, r: number[]) {
  const duty = r[2], push = 0.35 + r[4] * 1.6, strike = 0.24;
  if (u < duty) { const s = u / duty; return -strike * (1 - ease(clamp(s / 0.2, 0, 1))) + push * ease(clamp((s - 0.5) / 0.5, 0, 1)); }
  return push + (-strike - push) * ease(clamp(((u - duty) / (1 - duty)) * 1.25, 0, 1));
}

export function gait(speed: number, cycle: number) {
  const r = row(speed), [, , duty, crouch, , , bob, lean, arm, elbow] = r;
  // Walking rises over the planted leg; running sinks into it and floats between steps.
  let hipY = HIP - crouch + bob * Math.cos(4 * Math.PI * (cycle - duty / 2));
  // The hips dip whenever a foot would otherwise be out of reach.
  for (const u of [cycle, cycle + 0.5]) { const f = footAt(speed, u % 1, r); hipY = Math.min(hipY, f.y + Math.sqrt((THIGH + SHIN - 0.004) ** 2 - f.z * f.z)); }
  const leg = (u: number) => {
    const f = footAt(speed, ((u % 1) + 1) % 1, r), down = hipY - f.y, d = clamp(Math.hypot(f.z, down), 0.2, THIGH + SHIN - 0.0005);
    const bend = Math.acos(clamp((THIGH ** 2 + d * d - SHIN ** 2) / (2 * THIGH * d), -1, 1));
    const hip = -(Math.atan2(f.z, down) + bend), knee = Math.PI - Math.acos(clamp((THIGH ** 2 + SHIN ** 2 - d * d) / (2 * THIGH * SHIN), -1, 1));
    return { hip, knee, ankle: clamp(sole(((u % 1) + 1) % 1, r) - hip - knee, -0.6, 0.9) };
  };
  const swing = Math.cos(2 * Math.PI * (cycle - 0.02));
  return { hipY, drop: hipY - HIP, left: leg(cycle), right: leg(cycle + 0.5), swing, lean, arm, elbow, twist: clamp(0.05 + speed * 0.018, 0, 0.2) };
}
