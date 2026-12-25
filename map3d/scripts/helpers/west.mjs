import fs from 'node:fs'; const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url))),m=read('../public'+read('../public/data/world/manifest.json').url);
const G=x=>typeof x==='string'?JSON.parse(x):x,near=(la,ln,r)=>g=>{const a=g.reduce((s,p)=>s+p.lat,0)/g.length,b=g.reduce((s,p)=>s+p.lng,0)/g.length;return Math.hypot((a-la)*111195,(b-ln)*108370)<r};
for(const[n,la,ln,r]of[['park',12.923,77.5586,130],['promont',12.9206,77.5368,170]]){const f=near(la,ln,r);console.log(n);
for(const z of m.landUse)if(f(G(z.geometry)))console.log(' land',z.use_type,z.name,JSON.stringify(G(z.geometry).map(p=>[+((p.lng-ln)*108370).toFixed(0),+((p.lat-la)*111195).toFixed(0)])));
for(const b of m.buildings)if(f(b.geometry))console.log(' b',b.id,b.name||'',b.levels,b.height,b.geometry.map(p=>[+((p.lng-ln)*108370).toFixed(0),+((p.lat-la)*111195).toFixed(0)]).join(' ').slice(0,150));
for(const b of m.roads)if(f(G(b.geometry)))console.log(' r',b.id,b.name||'',b.road_type)}
const e=m.elevation;console.log(e[0]);const nr=(la,ln)=>e.map(q=>({q,d:Math.hypot((q.lat-la)*111195,(q.lng-ln)*108370)})).sort((a,b)=>a.d-b.d)[0].q;console.log(nr(12.923,77.5586),nr(12.9206,77.5368),nr(12.918,77.5475));
