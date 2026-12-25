import fs from 'node:fs'; import {PLACES} from '../src/we4/places.ts'; import {parseGeometry,isInWe4Area} from '../src/we4/area.ts';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url))),map=read('../public'+read('../public/data/world/manifest.json').url);
const G={satvik:[12.91805,77.55718],iyengar:[12.91795,77.55653],choultry:[12.91568,77.55679],jvvp:[12.91541,77.55653],prarthana:[12.91449,77.55885],hillside:[12.91626,77.55898],royal:[12.9185,77.55539],shoprite:[12.91968,77.55983],yogananda:[12.9179745,77.5595303]};
const c=b=>{const g=parseGeometry(b.geometry);return [g.reduce((s,p)=>s+p.lat,0)/g.length,g.reduce((s,p)=>s+p.lng,0)/g.length]};
const d=(a,b)=>Math.hypot((a[0]-b[0])*111195,(a[1]-b[1])*108370);
for(const p of PLACES){const b=map.buildings.find(b=>String(b.id)===p.buildingId);const q=c(b);console.log(p.id,q.map(v=>v.toFixed(5)).join(),G[p.id]?Math.round(d(q,G[p.id]))+' m from map':'')}
const seen={banagiri:[12.92294,77.55861],kumaran_ground:[12.91218,77.5576],kanaka:[12.91148,77.55943],vinayaka_banagiri:[12.92379,77.55737],dharmagiri:[12.9213,77.56435],bunk:[12.92195,77.55995]};
console.log(Object.keys(map),map.buildings[0]);
for(const[k,q]of Object.entries(seen)){const n=map.buildings.map(b=>({id:b.id,n:b.name,l:b.levels,d:d(c(b),q)})).sort((a,b)=>a.d-b.d).slice(0,3);console.log(k,isInWe4Area(...q),JSON.stringify(n))}
