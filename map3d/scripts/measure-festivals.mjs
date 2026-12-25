// Frame rate in the busiest festival spots, on the real GPU. Run alone.
import { withGame, startPlaying, sleep } from './lib-game.mjs';
const spots = { navaratri: [12.91808, 77.55762, 1], deepavali: [12.91862, 77.5592, 0], holi: [12.9177, 77.55756, -1.9], ganesha: [12.91709, 77.554803, -0.283] }; let ok = true;
await withGame(async ({ page, errors }) => { await startPlaying(page, 4000, 'Explore freely');
  for (const [s, at] of Object.entries(spots)) { await page.evaluate(async ([s, at]) => { (await import('/src/state/settingsStore.ts')).useSettingsStore.getState().change({ season: s }); window.__GTA_TOUR__(...at); }, [s, at]); await sleep(5000);
    if (s === 'deepavali') for (const k of ['Enter', 'Tab', 'Enter', 'Tab', 'Enter']) { await page.keyboard.press(k, { delay: 100 }); await sleep(250); }
    const r = await page.evaluate(() => new Promise(done => { const f = []; let last = performance.now(); const t0 = last; const tick = n => { f.push(n - last); last = n; if (n - t0 < 5000) requestAnimationFrame(tick); else { f.sort((a, b) => a - b); done({ mean: +(f.length / 5).toFixed(1), p95ms: +f[Math.floor(f.length * .95)].toFixed(1) }); } }; requestAnimationFrame(tick); })); console.log(s, r); if (r.mean < 30) ok = false; }
  if (errors.length) { ok = false; console.log(errors.slice(0, 3)); } }, { port: 5203 }); console.log(ok ? 'PASS 30 FPS in festivals' : 'FAIL'); process.exit(ok ? 0 : 1);
