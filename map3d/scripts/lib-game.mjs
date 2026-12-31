// Shared helper: start (or reuse) a dev server and open the game in a real-GPU browser.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function withGame(run, { port = 5199, query = '', viewport = { width: 1280, height: 720 }, before, contextOptions = {} } = {}) {
  if (!process.env.GTA_TEST_URL) port = await new Promise((ok, no) => { const s = net.createServer().once('error', no).listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); }); // Windows reserves blocks of ports, and they change
  const base = process.env.GTA_TEST_URL || `http://127.0.0.1:${port}`;
  let server, browser;
  const up = async () => { try { return (await fetch(base)).ok; } catch { return false; } };
  try {
    if (!process.env.GTA_TEST_URL) {
      if (await up()) throw new Error(`Port ${port} is already in use`);
      server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: root, windowsHide: true, stdio: 'ignore' });
      let ready = false;
      for (let i = 0; i < 60 && !ready; i++) { ready = await up(); if (!ready) await sleep(500); }
      if (!ready) throw new Error('Dev server did not start');
    }
    browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--force_high_performance_gpu', '--ignore-gpu-blocklist'] });
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1, ...contextOptions });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await before?.(page);
    await page.goto(base + '/' + query, { waitUntil: 'domcontentloaded', timeout: 60000 });
    return await run({ page, errors, base });
  } finally { await browser?.close(); server?.kill(); }
}
export async function startPlaying(page, settle = 8000, button = 'Start story') {
  await page.getByRole('button', { name: button, exact: true }).click({ timeout: 60000 });
  await page.waitForFunction(() => window.__GTA_MOTION__, null, { timeout: 60000 });
  await sleep(settle);
}
