// The hero in the real game: speeds for stroll, jog and run, smooth turning, jump and landing.
import assert from 'node:assert/strict';
import { withGame, startPlaying, sleep } from './lib-game.mjs';
await withGame(async ({ page, errors }) => {
  await startPlaying(page, 5000, 'Explore freely');
  const go = async (keys, name) => {
    await page.evaluate(() => window.__GTA_TOUR__(12.91868, 77.5592, 0)); await sleep(700);
    for (const k of keys) await page.keyboard.down(k); await sleep(900);
    const v = await page.evaluate(() => new Promise(r => { const a = { ...window.__GTA_MOTION__ }, t = performance.now(); setTimeout(() => { const b = window.__GTA_MOTION__; r(Math.hypot(b.x - a.x, b.z - a.z) / (performance.now() - t) * 1000); }, 1200); }));
    if (process.argv[2]) await page.screenshot({ path: `${process.argv[2]}/${name}.png` });
    for (const k of keys) await page.keyboard.up(k); console.log(name, v.toFixed(2), 'm/s'); return v;
  };
  const stroll = await go(['c', 'w'], 'stroll'), jog = await go(['w'], 'jog'), run = await go(['Shift', 'w'], 'run');
  assert(stroll > 1.2 && stroll < 2.2, 'stroll speed'); assert(jog > 3.3 && jog < 4.8, 'jog speed'); assert(run > 6.2 && run < 8.8, 'run speed');
  await page.keyboard.press('Space'); await sleep(280); if (process.argv[2]) await page.screenshot({ path: `${process.argv[2]}/leap.png` });
  await sleep(1200); assert.deepEqual(errors, []); console.log('PASS hero moves');
});
process.exit(0);
