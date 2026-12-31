// Walk from the street into Shop Rite and Yogananda, through their hand-drawn fronts, and use the counter. Run alone.
import assert from 'node:assert/strict'; import { withGame, startPlaying, sleep } from './lib-game.mjs'; import { unproject } from '../src/game/geo.ts';
await withGame(async ({ page, errors }) => { await startPlaying(page, 3000, 'Explore freely'); const go = (p, yaw) => { const q = unproject(p.x, -p.z); return page.evaluate(a => window.__GTA_TOUR__(...a), [q.lat, q.lng, yaw]); }, at = () => page.evaluate(() => ({ x: window.__GTA_MOTION__.x, z: window.__GTA_MOTION__.z })), text = () => page.locator('body').innerText();
  for (const [id, offer, reply] of [['shoprite', /cold drink/i, /Agarwal Bhavan/], ['yogananda', /See the doctor/i, /Rest today/]]) {
    const s = await page.evaluate(async id => { const r = (await import('/src/we4/city.ts')).kitRooms().find(r => r.place?.id === id); (await import('/src/state/carStore.ts')).useCarStore.getState().setCash(1000); return { out: { x: r.door.x + r.n.x * 2.4, z: r.door.z + r.n.z * 2.4 }, yaw: Math.atan2(r.n.x, r.n.z), n: r.n, door: r.door, counter: r.counter }; }, id);
    await go(s.out, s.yaw); await sleep(2500); await page.keyboard.down('w'); await sleep(1700); await page.keyboard.up('w');
    const q = await at(), deep = -((q.x - s.door.x) * s.n.x + (q.z - s.door.z) * s.n.z); assert(deep > 0.8, `${id}: stopped ${deep.toFixed(1)} m from the door`);
    await go({ x: s.counter.x + s.n.x * .4, z: s.counter.z + s.n.z * .4 }, s.yaw); await sleep(1200); assert.match(await text(), offer); await page.keyboard.press('Enter'); await sleep(500); assert.match(await text(), reply);
  }
  assert.deepEqual(errors, []);
}); console.log('PASS Shop Rite and Yogananda'); process.exit(0);
