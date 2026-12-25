import { withGame, startPlaying, sleep } from '../scripts/lib-game.mjs';
await withGame(async ({ page }) => { const cdp = await page.context().newCDPSession(page); await startPlaying(page, 5000, 'Explore freely'); await page.evaluate(async () => (await import('/src/state/settingsStore.ts')).useSettingsStore.getState().change({ season: 'ordinary' }));
 await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval',{interval:1000}); await cdp.send('Profiler.start');
 await page.evaluate(()=>{window.__h=[];let l=performance.now();const t=n=>{if(n-l>60)window.__h.push([Math.round(n),Math.round(n-l)]);l=n;requestAnimationFrame(t)};requestAnimationFrame(t);});
 await page.evaluate(a => window.__GTA_TOUR__(...a), [12.907704, 77.561257, -0.88]); await sleep(5000); await page.keyboard.down('Shift'); await page.keyboard.down('w'); await sleep(12000);
 const {profile}=await cdp.send('Profiler.stop'); console.log('stalls', JSON.stringify(await page.evaluate(()=>window.__h)));
 const by=new Map(profile.nodes.map(n=>[n.id,n])), par=new Map(); profile.nodes.forEach(n=>n.children?.forEach(c=>par.set(c,n.id)));
 // Longest uninterrupted busy stretches, and which functions they were in.
 let runs=[],cur=null; profile.samples.forEach((s,i)=>{const n=by.get(s),d=profile.timeDeltas[i]/1000,idle=['(idle)','(program)'].includes(n.callFrame.functionName);if(idle){if(cur&&cur.ms>60)runs.push(cur);cur=null;return;}cur??={ms:0,f:{}};cur.ms+=d;let q=s;const seen=new Set();while(q){const c=by.get(q).callFrame,k=c.functionName+' '+c.url.split('/').pop().split('?')[0]+':'+c.lineNumber;if(!seen.has(k)){seen.add(k);cur.f[k]=(cur.f[k]??0)+d;}q=par.get(q);}});
 for(const r of runs.sort((a,b)=>b.ms-a.ms).slice(0,4)) console.log(Math.round(r.ms)+'ms', Object.entries(r.f).sort((a,b)=>b[1]-a[1]).slice(2,16).map(([k,v])=>`${k}=${Math.round(v)}`).join(' | '));
},{port:5203}); process.exit(0);
