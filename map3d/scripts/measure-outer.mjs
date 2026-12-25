// Frame rate and hitches while running through the streets outside the finished area. Run alone.
import { withGame, startPlaying, sleep } from './lib-game.mjs'; let ok = true;
await withGame(async ({ page, errors }) => { await startPlaying(page, 5000, 'Explore freely'); await page.evaluate(async () => (await import('/src/state/settingsStore.ts')).useSettingsStore.getState().change({ season: 'ordinary' }));
  for (const [name, at] of Object.entries({ south: [12.907704, 77.561257, -0.88], west: [12.905193, 77.557662, 2.28] })) {
    await page.evaluate(a => window.__GTA_TOUR__(...a), at); await sleep(5000); await page.keyboard.down('Shift'); await page.keyboard.down('w');
    const r = await page.evaluate(() => new Promise(done => { const f = []; let last = performance.now(); const t0 = last; const tick = n => { f.push(n - last); last = n; if (n - t0 < 9000) requestAnimationFrame(tick); else { const s = [...f].sort((a, b) => a - b); done({ mean: +(f.length / 9).toFixed(1), p95ms: +s[Math.floor(s.length * .95)].toFixed(1), worstMs: Math.round(s.at(-1)), over50ms: f.filter(v => v > 50).length, outer: window.__WE4_OUTER__ }); } }; requestAnimationFrame(tick); }));
    await page.keyboard.up('w'); await page.keyboard.up('Shift'); console.log(name, JSON.stringify(r)); if (r.mean < 30 || !r.outer.shown || r.worstMs > 400) ok = false; }
  if (errors.length) { ok = false; console.log(errors.slice(0, 3)); } }, { port: 5203 }); console.log(ok ? 'PASS outer streets speed' : 'FAIL'); process.exit(ok ? 0 : 1);
