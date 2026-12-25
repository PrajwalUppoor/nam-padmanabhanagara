// Screenshot tour. Usage: node scripts/tour.mjs OUTDIR name:lat,lng,yawDeg[,pitch] ...
import { withGame, startPlaying, sleep } from './lib-game.mjs';
import fs from 'node:fs';
const [out, ...stops] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
await withGame(async ({ page, errors }) => {
  await startPlaying(page, 3000, ({ 'FREE ROAM': 'Explore freely' })[process.env.TOUR_BUTTON] || process.env.TOUR_BUTTON || 'Start story');
  for (const stop of stops) {
    const [name, rest] = stop.split(':'); const [lat, lng, yaw = 0] = rest.split(',').map(Number);
    await page.evaluate(([lat, lng, yaw]) => window.__GTA_TOUR__(lat, lng, yaw * Math.PI / 180), [lat, lng, yaw]);
    await sleep(Number(process.env.TOUR_WAIT || 2500));
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log(name, JSON.stringify(await page.evaluate(() => { const m = window.__GTA_MOTION__; return { x: +m.x.toFixed(1), z: +m.z.toFixed(1) }; })));
  }
  if (errors.length) { console.log('PAGE ERRORS', errors.slice(0, 5)); process.exitCode = 1; }
}, { query: process.env.TOUR_QUERY || '', port: Number(process.env.TOUR_PORT || 5201) });
