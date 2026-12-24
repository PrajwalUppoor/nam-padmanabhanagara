// The normal screen shows only what a player needs; tools appear with ?dev=1.
import assert from 'node:assert/strict';
import { withGame, startPlaying } from './lib-game.mjs';
const dev = process.argv.includes('--dev'), small = process.argv.includes('--small');
const tools = ['CREATOR MODE', 'ADMIN GAME ENGINE', 'ASSETS (Ctrl+S)'];
await withGame(async ({ page, errors }) => {
  await startPlaying(page, 1500);
  const count = t => page.getByText(t, { exact: false }).count();
  for (const t of tools) assert.equal(await count(t) > 0, dev, `${t} visible should be ${dev}`);
  assert.equal(await page.getByRole('button', { name: 'Open phone', exact: true }).count(), 1);
  const objective = page.locator('.game-mission'), map = page.locator('.game-minimap'), health = page.locator('[aria-label="Health"]');
  for (const [n, l] of [['objective', objective], ['minimap', map], ['health', health]]) assert.equal(await l.count(), 1, n);
  if (!dev) {
    assert.equal(await objective.locator('li').count(), 1, 'only the current objective');
    const a = await objective.boundingBox(), b = await map.boundingBox();
    assert(a.y + a.height <= b.y || a.x + a.width <= b.x || b.x + b.width <= a.x, 'objective and minimap overlap');
    await page.waitForTimeout(11000); assert.equal(await page.locator('.game-keyboard-help').count(), 0, 'controls hint should go away');
    await page.getByRole('button', { name: 'Open phone', exact: true }).click();
    await page.getByRole('button', { name: 'save', exact: true }).click();
    await page.getByRole('dialog', { name: 'Save Manager' }).waitFor();
  }
  assert.deepEqual(errors, []);
  console.log(`PASS clean screen (${dev ? 'dev tools shown' : 'player view'}${small ? ', phone size' : ''})`);
}, { query: dev ? '?dev=1' : '', port: Number(process.env.TOUR_PORT || 5202), viewport: small ? { width: 390, height: 844 } : undefined });
