// What each effect costs, measured one switch at a time on the real GPU. Run alone.
import { withGame, startPlaying, sleep } from './lib-game.mjs';
const fps = page => page.evaluate(() => new Promise(r => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t < 3500 ? requestAnimationFrame(f) : r(+(n / 3.5).toFixed(1)); }; requestAnimationFrame(f); }));
await withGame(async ({ page, errors }) => {
  await startPlaying(page, 7000, 'Explore freely');
  await page.evaluate(() => window.__GTA_TOUR__(12.91772, 77.5609, 1.31)); await sleep(3000);
  console.log(JSON.stringify(await page.evaluate(() => { const { gl, scene } = window.__WE4_VIEW__; const l = []; let cast = 0; scene.traverse(o => { if (o.isDirectionalLight) l.push({ cast: o.castShadow, map: !!o.shadow.map, i: o.intensity, p: o.position.toArray().map(Math.round), t: o.target.position.toArray().map(Math.round), auto: o.shadow.autoUpdate }); if (o.isMesh && o.castShadow && o.visible) cast++; }); return { enabled: gl.shadowMap.enabled, type: gl.shadowMap.type, auto: gl.shadowMap.autoUpdate, l, cast, dpr: gl.getPixelRatio() }; })));
  const set = (name, code) => page.evaluate(code).then(() => sleep(600)).then(() => fps(page)).then(v => console.log(name.padEnd(22), v));
  await set('everything', () => {});
  await set('no light shafts', () => { const v = window.__WE4_VIEW__.fx; v.rays.resolution.scale = .01; v.composer.removePass(v.lit); Object.defineProperty(v.lit, 'enabled', { get: () => false, set() {} }); Object.defineProperty(v.plain, 'enabled', { get: () => true, set() {} }); });
  await set('and no edge smoothing', () => { window.__WE4_VIEW__.fx.composer.passes.at(-1).enabled = false; });
  await set('and no contact shade', () => { window.__WE4_VIEW__.fx.composer.passes[1].enabled = false; });
  await set('and no shadows', () => { window.__WE4_VIEW__.scene.traverse(o => { if (o.isDirectionalLight) o.castShadow = false; }); });
  await set('and no street kit', () => { window.__WE4_VIEW__.scene.getObjectByName('we4-streets').visible = false; });
  if (errors.length) console.log('ERRORS', errors.slice(0, 3));
});
process.exit(0);
