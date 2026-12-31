// An empty punch is nobody's business; one that lands brings a police star.
import assert from 'node:assert/strict'; import { withGame, startPlaying, sleep } from './lib-game.mjs';
await withGame(async ({ page, errors }) => {
  await startPlaying(page, 4000, 'Explore freely');
  const punch = near => page.evaluate(async near => {
    const { setVirtualButton } = await import('/src/game/input.ts'), { upsertObstacle, removeObstacle, queryObstacles } = await import('/src/game/obstacleRegistry.ts'), { useCarStore } = await import('/src/state/carStore.ts');
    const m = window.__GTA_MOTION__; if (near) upsertObstacle({ id: 'npc_test', kind: 'npc', x: m.x + m.forwardX * 1.2 * near, y: .42, z: m.z + m.forwardZ * 1.2 * near, radius: .2, height: 1.7 });
    // Who else is in reach while the punch is live? Watched every frame, so a passer-by can't slip in unseen.
    let closest = 99, on = true; const watch = () => { const h = window.__GTA_MOTION__; for (const o of queryObstacles(h.x, h.z, 4)) if (o.kind === 'npc' && o.id !== 'npc_test') closest = Math.min(closest, Math.hypot(o.x - h.x, o.z - h.z)); if (on) requestAnimationFrame(watch); }; watch();
    setVirtualButton('punch', true); await new Promise(r => setTimeout(r, 60)); setVirtualButton('punch', false); await new Promise(r => setTimeout(r, 500)); removeObstacle('npc_test'); on = false; const n = useCarStore.getState().wantedStars; useCarStore.getState().setWantedStars(0); return { n, closest: +closest.toFixed(2) }; }, near);
  await page.evaluate(() => window.__GTA_TOUR__(12.91868, 77.5592, 0)); await sleep(1500);
  // Real passers-by wander here too: only punch when nobody else is near. (page.waitForFunction does not wait for async functions, so loop here.)
  const alone = () => page.evaluate(async () => { const { queryObstacles } = await import('/src/game/obstacleRegistry.ts'); for (const end = performance.now() + 25000; performance.now() < end; await new Promise(r => setTimeout(r, 100))) { const m = window.__GTA_MOTION__, who = queryObstacles(m.x, m.z, 4).filter(o => o.kind === 'npc' && Math.hypot(o.x - m.x, o.z - m.z) < 2.1); if (!who.length) return; (window.__MET__ ??= new Set()).add(who.map(o => o.id).join()); } throw new Error('somebody was always within 2.1 m'); });
  const r = []; for (const near of [0, -1, 1]) {
    let hit; for (let go = 0; go < 6; go++) { await alone(); hit = await punch(near); console.log('punch', near, JSON.stringify(hit)); if (hit.closest > 2) break; } // 1.7 m is the reach
    assert(hit.closest > 2, 'never got a punch with nobody else in reach'); r.push(hit.n); }
  console.log('waited for passers-by:', await page.evaluate(() => [...(window.__MET__ ?? [])])); console.log('stars: empty, behind, in front', r);
  assert.deepEqual(r.slice(0, 2), [0, 0]); assert(r[2] >= 1); assert.deepEqual(errors, []); console.log('PASS punch'); }, { port: 5203 }); process.exit(0);
