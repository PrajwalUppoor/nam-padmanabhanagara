// Plays the street scenes in the real game with real key presses. Usage: verify-street-life.mjs [picture folder]
import assert from 'node:assert/strict'; import { withGame, startPlaying, sleep } from './lib-game.mjs';
await withGame(async ({ page, errors }) => {
  await startPlaying(page, 4000, 'Explore freely');
  assert(await page.evaluate(() => window.__WE4_LIFE__.actors.length > 0), 'free roam starts where the street life is'); await page.screenshot({ path: `${process.argv[2] ?? 'playwright-report'}/start.png` });
  const shot = n => process.argv[2] && page.screenshot({ path: `${process.argv[2]}/${n}.png` });
  // Stand `back` metres from someone, looking at them.
  const visit = (role, back, turn = 0) => page.evaluate(async ([role, back, turn]) => { const { unproject } = await import('/src/game/geo.ts'), a = window.__WE4_LIFE__.actors.find(q => q.role === role); if (!a) return false;
    const w = a.yaw + turn, x = a.x + Math.sin(w) * back, z = a.z + Math.cos(w) * back, c = unproject(x, -z); window.__GTA_TOUR__(c.lat, c.lng, Math.atan2(x - a.x, z - a.z)); return true; }, [role, back, turn]);
  const near = () => page.evaluate(() => window.__GTA_NEAR_INTERACT__?.prompt ?? null), cash = () => page.evaluate(async () => (await import('/src/state/carStore.ts')).useCarStore.getState().cash);
  const start = what => page.evaluate(w => window.__WE4_LIFE__.start(w, window.__GTA_MOTION__), what);
  const F = async () => { await page.keyboard.down('f'); await sleep(120); await page.keyboard.up('f'); await sleep(350); };
  for (const [role, sign] of [['veg', -1], ['scrap', 1]]) {
    for (let i = 0; i < 20 && !await visit(role, 4.2, .8); i++) await sleep(200); await sleep(900); await shot(role);
    await visit(role, 1.7, 1.3); await sleep(700); assert.match(await near() ?? '', /old newspapers|carrots/); const before = await cash(); await F(); assert.equal(Math.sign(await cash() - before), sign, `${role} money`); await shot(`${role}-deal`);
  }
  await start('fight'); await sleep(9500); await visit('fighter', 6.5, 1.6); await sleep(900); await shot('fight');
  await visit('fighter', 1.5, 1.6); await sleep(500); assert.match(await near() ?? '', /Stop the fight/); await F(); await sleep(500); await shot('stopped'); assert(await page.evaluate(() => !window.__WE4_LIFE__.actors.some(a => a.mode === 'film')), 'phones down');
  if (!await page.evaluate(() => window.__WE4_LIFE__.actors.some(a => a.role === 'litterer'))) await start('litter'); await visit('litterer', 5, .7); await sleep(500); await shot('carrying');
  await page.waitForFunction(() => window.__WE4_LIFE__.actors.some(a => a.role === 'bag'), null, { timeout: 20000 }); await sleep(400); await shot('dumped');
  let ok = false; for (let i = 0; i < 12 && !ok; i++) { await visit('litterer', 1); await sleep(160); if (/pick it up/.test(await near() ?? '')) { await F(); ok = await page.evaluate(() => window.__WE4_LIFE__.actors.some(a => ['return', 'sorry'].includes(a.stage))); } }
  assert(ok, 'caught'); await shot('caught'); await page.waitForFunction(() => window.__WE4_LIFE__.cleaned > 0, null, { timeout: 25000 });
  await page.evaluate(async () => { const { unproject } = await import('/src/game/geo.ts'), p = window.__WE4_LIFE__.rangoli[0], c = unproject(p.x + 1.5, -(p.z + 2.5)); window.__GTA_TOUR__(c.lat, c.lng, .5); }); await sleep(900); await shot('rangoli');
  assert.deepEqual(errors, []); console.log('PASS street scenes: deals, filmed fight stopped, garbage picked up');
});
process.exit(0);
