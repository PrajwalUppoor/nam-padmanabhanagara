// Pictures of any spots: look.mjs folder season name:lat,lng,yaw[,hour] ...
import { withGame, startPlaying, sleep } from './lib-game.mjs'; const [out, season, ...spots] = process.argv.slice(2);
await withGame(async ({ page, errors }) => { await startPlaying(page, 3000, 'Explore freely'); await page.addStyleTag({ content: '.hud,.minimap{visibility:hidden}' });
  await page.evaluate(async s => (await import('/src/state/settingsStore.ts')).useSettingsStore.getState().change({ season: s }), season); await sleep(1500);
  for (const s of spots) { const [n, r] = s.split(':'), [a, b, y, h] = r.split(',').map(Number); await page.evaluate(async ([a, b, y, h]) => { window.__GTA_TOUR__(a, b, y); if (h) (await import('/src/three/DayNightCycle.tsx')).setGameHour(h); }, [a, b, y, h]); await sleep(3200); await page.screenshot({ path: `${out}/${n}.png` }); }
  console.log(JSON.stringify(await page.evaluate(() => ({ outer: window.__WE4_OUTER__, draw: window.__GTA_RENDER__ })))); if (errors.length) console.log('ERRORS', errors.slice(0, 3)); }, { port: 5203 }); process.exit(0);
