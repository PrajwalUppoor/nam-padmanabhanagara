// Feet must stay where they are planted, knees must bend the human way, and nothing may jump between frames.
import assert from 'node:assert/strict';
import { gait, footAt, strideFor, WALK, JOG, RUN } from '../src/we4/gait.ts';
const L1 = .41, L2 = .40;
for (const [name, speed] of [['stroll', 1], ['walk', WALK], ['jog', JOG], ['run', RUN], ['fast run', RUN * 1.25]]) {
  const stride = strideFor(speed), N = 400, dt = stride / speed / N; let slide = 0, worst = 0, last = null, planted = 0, low = 9;
  for (let i = 0; i <= N; i++) {
    const g = gait(speed, i / N);
    for (const [side, off] of [['left', 0], ['right', .5]]) {
      const a = -g[side].hip, k = g[side].knee;
      assert(k >= 0 && k < 2.5, `${name}: knee bends backwards or too far (${k})`);
      const z = L1 * Math.sin(a) + L2 * Math.sin(a - k), y = g.hipY - L1 * Math.cos(a) - L2 * Math.cos(a - k); low = Math.min(low, y);
      const f = footAt(speed, (i / N + off) % 1);
      if (f.planted) { planted++; if (last?.[side] !== undefined) { slide = Math.max(slide, Math.abs(z - last[side] + speed * dt) / dt / speed); } }
      (last ??= {})[side] = f.planted ? z : undefined;
      if (i) worst = Math.max(worst, Math.abs(a - last[side + 'a']), Math.abs(k - last[side + 'k'])); last[side + 'a'] = a; last[side + 'k'] = k;
    }
  }
  console.log(name.padEnd(9), 'stride', stride.toFixed(2), 'm, steps a minute', Math.round(speed / stride * 120), 'worst slide', (slide * 100).toFixed(1) + '%', 'biggest joint step', worst.toFixed(3));
  assert(slide < .12, `${name}: planted foot slides ${(slide * 100).toFixed(0)}% of the ground speed`);
  assert(worst < .12, `${name}: a joint jumps`); assert(low > .06, `${name}: foot sinks into the ground (${low})`);
  assert(speed > 3 ? planted < N : planted > N, `${name}: walking keeps a foot down, running leaves the ground`);
}
console.log('PASS gait: planted feet, forward knees, smooth joints');
