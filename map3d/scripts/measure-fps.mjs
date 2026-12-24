// Frame-rate check on the real GPU. Run alone: other work skews it.
import { withGame, startPlaying } from './lib-game.mjs';
const sample = (page, ms) => page.evaluate(ms => new Promise(done => {
  const f = []; let last = performance.now(); const start = last;
  const tick = now => { f.push(now - last); last = now; if (now - start < ms) requestAnimationFrame(tick); else { f.sort((a, b) => a - b); done({ medianFps: +(1000 / f[f.length >> 1]).toFixed(1), meanFps: +(f.length / (ms / 1000)).toFixed(1), p95Ms: +f[Math.floor(f.length * .95)].toFixed(1) }); } };
  requestAnimationFrame(tick);
}), ms);
const report = await withGame(async ({ page, errors }) => {
  await startPlaying(page, 10000);
  const gpu = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl'); return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); });
  const still = await sample(page, 8000);
  const from = await page.evaluate(() => ({ ...window.__GTA_MOTION__ }));
  await page.keyboard.down('w'); const moving = await sample(page, 8000); await page.keyboard.up('w');
  const to = await page.evaluate(() => ({ ...window.__GTA_MOTION__ }));
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  return { gpu, still, moving, movedUnits: +Math.hypot(to.x - from.x, to.z - from.z).toFixed(1), errors };
});
console.log(JSON.stringify(report, null, 2));
const ok = /NVIDIA/.test(report.gpu) && report.still.meanFps >= 30 && report.moving.meanFps >= 30 && !report.errors.length;
console.log(ok ? 'PASS 30 FPS budget' : 'FAIL 30 FPS budget'); process.exit(ok ? 0 : 1);
