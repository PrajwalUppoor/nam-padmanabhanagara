// Banagiri Park at sunset: sit on the bench, watch Promont, get up again. Pictures go to .cache/sun. Run alone.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import { withGame, startPlaying, sleep } from './lib-game.mjs'; fs.mkdirSync('.cache/sun', { recursive: true });
import { SPOT, FACE } from '../src/we4/banagiri.ts'; import { PROMONT } from '../src/we4/skyline.ts'; import { unproject } from '../src/game/geo.ts';
await withGame(async ({ page, errors }) => {
  await startPlaying(page, 2500, 'Explore freely'); await page.evaluate(async () => (await import('/src/state/settingsStore.ts')).useSettingsStore.getState().change({ season: 'ordinary' }));
  const go = (x, z, yaw, h) => { const q = unproject(x, -z); return page.evaluate(async ([a, b, y, h]) => { window.__GTA_TOUR__(a, b, y); (await import('/src/three/DayNightCycle.tsx')).setGameHour(h); }, [q.lat, q.lng, yaw, h]); }, shot = n => page.screenshot({ path: `.cache/sun/${n}.png` });
  const f = FACE + Math.PI, ahead = (m, s = 0) => [SPOT.x + Math.sin(FACE) * m + Math.cos(FACE) * s, SPOT.z + Math.cos(FACE) * m - Math.sin(FACE) * s];
  await go(...ahead(-9, 1), f, 16.6); await sleep(7000); await shot('1-walk'); await go(...ahead(-20, -24), f - 0.9, 16.6); await sleep(1800); await shot('2-park'); await go(...ahead(0.9), f, 17.5); await sleep(1500); await shot('3-stand');
  const prompt = await page.locator('body').innerText(); assert(/watch the sunset/i.test(prompt), 'no prompt at the bench');
  const fps = page.evaluate(() => new Promise(d => { let n = 0; const t0 = performance.now(), tick = t => { n++; t - t0 < 14000 ? requestAnimationFrame(tick) : d(+(n / 14).toFixed(1)); }; requestAnimationFrame(tick); }));
  await page.keyboard.press('Enter'); await sleep(2500); assert(await page.evaluate(() => window.__WE4_SUNSET__?.t > 1), 'the scene did not start'); await shot('4-sit'); await sleep(7000); await shot('5-sun'); await sleep(6000); await shot('6-dusk'); const rate = await fps; await sleep(6000); await shot('7-lights');
  const [fog, sky] = await page.evaluate(async () => { const c = window.__WE4_VIEW__.scene.fog.color.clone(), m = (await import('/src/we4/mood.ts')).moodAt((await import('/src/three/DayNightCycle.tsx')).getGameHour()); return [c.getRGB({}, 'srgb').b, m.haze[2]]; }); assert(Math.abs(fog - sky) < 0.03, 'street haze and sky differ');
  const late = await page.evaluate(() => window.__WE4_SUNSET__); assert(late.hour > 17.9, `hour ${late.hour}`); await page.keyboard.down('w'); await sleep(900); const speed = await page.evaluate(() => window.__GTA_MOTION__.speed); await page.keyboard.up('w'); assert(speed > 0.8, 'could not get up and walk'); await sleep(600); await shot('8-up');
  await go(PROMONT.x + 150, PROMONT.z + 20, Math.PI / 2, 16.6); await sleep(6000); await shot('9-near');
  console.log('frames a second on the bench:', rate); assert(rate > 30); assert.deepEqual(errors, []);
}, { port: 5203 }); console.log('PASS sunset at Banagiri Park'); process.exit(0);
