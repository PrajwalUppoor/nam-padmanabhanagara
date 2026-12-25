// Title, loading, pause, settings and saves, used the way a new player would. Usage: verify-shell.mjs [picture folder]
import assert from 'node:assert/strict'; import { withGame, sleep } from './lib-game.mjs';
const out = process.argv[2];
await withGame(async ({ page, errors }) => {
  const shot = n => out && page.screenshot({ path: `${out}/${n}.png` }), b = name => page.getByRole('button', { name, exact: true }), at = () => page.evaluate(() => ({ ...window.__GTA_MOTION__ }));
  await b('Start story').waitFor({ timeout: 30000 }); await sleep(1200); await shot('title');
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Start story', 'Enter starts the game'); await page.keyboard.press('ArrowDown'); assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Explore freely');
  await b('How to play').click(); await sleep(250); await shot('how'); await page.keyboard.press('Escape'); await b('Settings').click(); await sleep(250); await shot('settings');
  await page.getByRole('radio', { name: 'Balanced' }).click(); await page.getByRole('switch', { name: 'Bigger text' }).click(); await b('‹ Back').click();
  await b('Start story').click(); await sleep(150); await shot('loading');
  await page.waitForFunction(() => window.__GTA_MOTION__ && !document.querySelector('.sh'), null, { timeout: 40000 }); await sleep(2500); await shot('hud');
  assert.equal(await page.locator('.hud.big').count(), 1, 'bigger text took effect'); assert.equal(await page.locator('.game-mission').count(), 1, 'story gives a task');
  await page.keyboard.down('w'); await sleep(700); await page.evaluate(() => document.exitPointerLock()); await page.keyboard.press('Escape'); await page.getByRole('dialog', { name: 'Paused' }).waitFor(); await sleep(300); const p = await at(); await sleep(1500); const q = await at();
  assert(Math.hypot(p.x - q.x, p.z - q.z) < .001, 'the world stops when paused'); await page.keyboard.up('w'); await shot('pause');
  await b('Save game').click(); await page.getByText('Game saved.').waitFor(); assert.match(await page.locator('.pause .where').innerText(), /Chapter/, 'pausing keeps the task'); await b('Saved games').click(); await sleep(250); await shot('saves'); assert.equal(await b('Play this').count(), 1); await b('‹ Back').click();
  await b('Resume').click(); await sleep(400); assert.equal(await page.locator('.sh').count(), 0, 'resumed'); const r = await at(); await page.keyboard.down('w'); await sleep(900); await page.keyboard.up('w'); const s = await at(); assert(Math.hypot(r.x - s.x, r.z - s.z) > 1, 'moving again');
  await page.keyboard.press('Tab'); await sleep(400); assert.equal(await page.getByRole('dialog', { name: 'Phone' }).count(), 1); assert.equal(await page.getByRole('dialog', { name: 'Paused' }).count(), 0, 'opening the phone is not pausing'); await page.keyboard.press('Escape'); await sleep(300);
  await b('Pause').click({ timeout: 4000 }).catch(() => page.keyboard.press('Escape')); await b('Save and leave').click(); await b('Continue story').waitFor(); await page.reload(); await b('Continue story').waitFor({ timeout: 30000 }); await b('Settings').click();
  assert.equal(await page.getByRole('radio', { name: 'Balanced' }).getAttribute('aria-checked'), 'true', 'settings are remembered'); assert.deepEqual(errors, []); console.log('PASS title, loading, pause, settings, saves');
}, { port: Number(process.env.TOUR_PORT || 5203) }); process.exit(0);
