// Story Mode gives a mission; Free Roam gives none, and never loses story progress.
import assert from 'node:assert/strict';
import { withGame, startPlaying } from './lib-game.mjs';
await withGame(async ({ page, errors }) => {
  const objective = page.locator('.game-mission'), again = async () => { await page.reload({ waitUntil: 'domcontentloaded' }); };
  const phone = async name => { await page.keyboard.press('p'); await page.getByRole('button', { name, exact: true }).click(); };
  await startPlaying(page, 800, 'Start story');
  assert.equal(await objective.count(), 1, 'story starts a mission'); const task = await objective.locator('li').innerText();
  await phone('free roam'); await page.waitForTimeout(400); assert.equal(await objective.count(), 0, 'switching to free roam clears the task');
  await page.keyboard.press('m'); await page.waitForTimeout(300); assert.equal(await objective.count(), 0, 'no surprise missions while roaming');
  await phone('save and settings'); await page.getByRole('dialog', { name: 'Paused' }).waitFor(); await page.evaluate(() => window.__GTA_SAVE_NOW__());
  await again(); await startPlaying(page, 800, 'Explore freely'); assert.equal(await objective.count(), 0, 'free roam from the menu has no task');
  await page.evaluate(() => window.__GTA_SAVE_NOW__());
  await again(); await startPlaying(page, 800, 'Continue story'); assert.equal(await objective.locator('li').innerText(), task, 'story resumes where it stopped');
  assert.deepEqual(errors, []); console.log('PASS story and free roam share one world; story progress survives');
}, { port: Number(process.env.TOUR_PORT || 5204) });
