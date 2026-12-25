// An empty punch is nobody's business; one that lands brings a police star.
import assert from 'node:assert/strict'; import { withGame, startPlaying, sleep } from './lib-game.mjs';
await withGame(async ({ page, errors }) => {
  await startPlaying(page, 4000, 'Explore freely');
  const punch = near => page.evaluate(async near => {
    const { setVirtualButton } = await import('/src/game/input.ts'), { upsertObstacle, removeObstacle } = await import('/src/game/obstacleRegistry.ts'), { useCarStore } = await import('/src/state/carStore.ts');
    const m = window.__GTA_MOTION__; if (near) upsertObstacle({ id: 'npc_test', kind: 'npc', x: m.x + m.forwardX * 1.2 * near, y: .42, z: m.z + m.forwardZ * 1.2 * near, radius: .2, height: 1.7 });
    setVirtualButton('punch', true); await new Promise(r => setTimeout(r, 60)); setVirtualButton('punch', false); await new Promise(r => setTimeout(r, 500)); removeObstacle('npc_test'); const n = useCarStore.getState().wantedStars; useCarStore.getState().setWantedStars(0); return n; }, near);
  await page.evaluate(() => window.__GTA_TOUR__(12.91868, 77.5592, 0)); await sleep(1500);
  // Real passers-by wander here too: only punch when nobody is close, or the count means nothing.
  const alone = () => page.waitForFunction(async () => { const { queryObstacles } = await import('/src/game/obstacleRegistry.ts'), m = window.__GTA_MOTION__, who = queryObstacles(m.x, m.z, 4).filter(o => o.kind === 'npc' && Math.hypot(o.x - m.x, o.z - m.z) < 3); if (who.length) (window.__MET__ ??= new Set()).add(who.map(o => o.id).join()); return !who.length; }, null, { timeout: 25000, polling: 200 });
  const r = []; for (const near of [0, -1, 1]) { await alone(); r.push(await punch(near)); }
  console.log('waited for passers-by:', await page.evaluate(() => [...(window.__MET__ ?? [])])); console.log('stars: empty, behind, in front', r);
  assert.deepEqual(r.slice(0, 2), [0, 0]); assert(r[2] >= 1); assert.deepEqual(errors, []); console.log('PASS punch'); }, { port: 5203 }); process.exit(0);
