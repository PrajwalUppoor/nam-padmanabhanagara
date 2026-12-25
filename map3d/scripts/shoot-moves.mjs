// A picture strip of the hero's moves, held at set moments. Usage: shoot-moves.mjs <folder>
import { withGame, sleep } from './lib-game.mjs';
const rest = { hold: true, isGrounded: true, isSprinting: false, mode: 'idle', turnRate: 0, punchTimer: 0, landSquash: 0, jumpStretch: 1, moving: 0, air: 0, speed: 0 }, P = Math.PI * 2;
const step = (n, speed) => [0, .125, .25, .375].map(c => [`${n}${c * 1000}`, { ...rest, speed, pace: speed, moving: 1, phase: c * P }]);
const shots = [...step('walk', 1.7), ...step('jog', 4.2), ...step('run', 7.8), ['idle', rest], ['jump', { ...rest, isGrounded: false, air: 1 }], ['land', { ...rest, landSquash: .25 }], ['punch', { ...rest, punchTimer: .55 }]];
await withGame(async ({ page, errors }) => {
  await page.waitForFunction(() => window.__CHARACTER_REVIEW__?.textured >= 3, null, { timeout: 60000 });
  await page.mouse.move(640, 360); await page.mouse.down(); await page.mouse.move(930, 340, { steps: 4 }); await page.mouse.up(); await sleep(700);
  for (const [name, state] of shots) { await page.evaluate(s => { window.__REVIEW__ = s; }, state); await sleep(180); await page.screenshot({ path: `${process.argv[2]}/${name}.png` }); }
  console.log(shots.map(s => s[0]).join(' '), errors);
}, { query: '?review=characters' });
process.exit(0);
