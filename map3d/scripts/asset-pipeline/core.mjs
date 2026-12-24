import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GEO_BOUNDS, project, haversineMeters } from '../../src/game/geo.ts';
export const dir=path.dirname(fileURLToPath(import.meta.url));
export const root=path.resolve(dir,'../../..');
export const publicDir=path.join(root,'map3d/public');
export const stateDir=process.env.GTA_ASSET_STATE_DIR?path.resolve(process.env.GTA_ASSET_STATE_DIR):path.join(dir,'state');
export const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
export const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
export async function atomic(p,data){await fs.mkdir(path.dirname(p),{recursive:true});const tmp=p+'.'+crypto.randomUUID()+'.tmp';await fs.writeFile(tmp,typeof data==='string'?data:JSON.stringify(data,null,2));await fs.rename(tmp,p);}
export function safeId(id){if(typeof id!=='string'||! /^[a-zA-Z0-9_-]{1,100}$/.test(id))throw Error('Invalid asset ID');return id;}
export function within(base,p){const rel=path.relative(base,path.resolve(p));if(rel.startsWith('..')||path.isAbsolute(rel))throw Error('Path outside allowed directory');return path.resolve(p);}
export function inside(lat,lng){return Number.isFinite(lat)&&Number.isFinite(lng)&&lat>=GEO_BOUNDS.south&&lat<=GEO_BOUNDS.north&&lng>=GEO_BOUNDS.west&&lng<=GEO_BOUNDS.east;}
export function requireOwner(task,owner){if(!owner||task.lease?.owner!==owner||Date.parse(task.lease.expires)<=Date.now())throw Error('Claim or renew this asset lease first');}
export async function locked(fn){
  await fs.mkdir(stateDir,{recursive:true});const p=path.join(stateDir,'.lock');
  let h;try{h=await fs.open(p,'wx');}catch{throw Error('Queue locked by another operation. Retry later; inspect owner.json before recovering a crashed lock.');}
  try{await atomic(path.join(stateDir,'owner.json'),{pid:process.pid,started:new Date().toISOString()});return await fn();}finally{await h.close();await fs.unlink(p);}
}
export async function load(){return read(path.join(stateDir,'queue.json'));}
export async function save(q,event){q.updatedAt=new Date().toISOString();await atomic(path.join(stateDir,'queue.json'),q);if(event)await fs.appendFile(path.join(stateDir,'events.jsonl'),JSON.stringify({at:q.updatedAt,...event})+'\n');await report(q);}
export async function report(q){const counts={};const areas={};for(const t of Object.values(q.tasks)){counts[t.status]=(counts[t.status]||0)+1;const a=areas[t.area]??={total:0,complete:0};a.total++;if(t.status==='complete')a.complete++;}
 const summary={snapshot:q.snapshot,total:Object.keys(q.tasks).length,counts,areas,updatedAt:q.updatedAt};await atomic(path.join(stateDir,'coverage.json'),summary);
 await atomic(path.join(process.env.GTA_ASSET_STATE_DIR?stateDir:dir,'PROGRESS.md'),`# Asset production progress\n\nUpdated ${q.updatedAt}. Snapshot ${q.snapshot}.\n\n${summary.total} mapped targets. ${counts.complete||0} evidence-reviewed completions. An installed mesh is not a completed realistic asset.\n\n| Status | Count |\n|---|---:|\n${Object.entries(counts).map(([s,n])=>`| ${s} | ${n} |`).join('\n')}\n\n## Active / blocked work\n\n${Object.values(q.tasks).filter(t=>!['queued','complete'].includes(t.status)).slice(0,100).map(t=>`- ${t.id}: ${t.status}; ${t.blocker||t.lease?.owner||'unclaimed'}`).join('\n')||'None.'}\n\nFull per-target state: state/queue.json. Area coverage: state/coverage.json. Audit: state/events.jsonl.\n`);return summary;}
export async function init(){return locked(async()=>{
 const manifest=await read(path.join(publicDir,'data/world/manifest.json'));const world=await read(within(publicDir,path.join(publicDir,manifest.url)));
 let q;try{q=await load();}catch(e){if(e.code!=='ENOENT')throw e;q={version:1,tasks:{},snapshot:manifest.version};}
 if(q.snapshot!==manifest.version)throw Error('Snapshot changed: explicit geometry reconciliation required before reseeding');
 for(const [collection,kind] of [['buildings','building'],['roads','road'],['vegetation','vegetation'],['landUse','landuse'],['trafficInfra','infrastructure']]){
  for(const row of world[collection]||[]){let g=row.geometry;try{if(typeof g==='string')g=JSON.parse(g);}catch{g=null;}
   const points=Array.isArray(g)?g.filter(p=>Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lng))):[];
   const lat=Number(row.lat??(points.reduce((s,p)=>s+Number(p.lat),0)/points.length));const lng=Number(row.lng??(points.reduce((s,p)=>s+Number(p.lng),0)/points.length));
   const id=safeId(`${kind}-${row.id}`);if(q.tasks[id])continue;
   const valid=inside(lat,lng);const p=valid?project(lat,lng):{x:0,y:0};
   q.tasks[id]={id,kind,mapId:row.id,name:row.name||row.display_name||String(row.id),lat:valid?lat:null,lng:valid?lng:null,area:valid?`${Math.floor(p.x/150)}_${Math.floor(-p.y/150)}`:'unlocated',geometryHash:sha(JSON.stringify(row.geometry||[lat,lng])),status:valid?'queued':'blocked',blocker:valid?null:'Missing or out-of-bounds geometry',priority:row.id==='building_347139637'?100:row.name?50:10,references:[]};
  }
 }
 await save(q,{action:'init'});return report(q);
});}
export async function scanLocal(){const config=await read(path.join(dir,'config.json'));const files=[];
 async function walk(base,p){for(const e of await fs.readdir(p,{withFileTypes:true})){if(e.isSymbolicLink())continue;const full=path.join(p,e.name);if(e.isDirectory())await walk(base,full);else if(/\.(png|jpe?g|webp)$/i.test(e.name)){const stat=await fs.stat(full);files.push({id:sha(full).slice(0,20),path:full,relative:path.relative(base,full),bytes:stat.size,source:'supplied-local',location:null,rights:'user-supplied; record intended-use provenance when attaching'});}}}
 for(const base of config.localRoots)await walk(base,base);await atomic(path.join(stateDir,'local-sources.json'),files);return {count:files.length,file:path.join(stateDir,'local-sources.json')};}
export async function brief(task){const manifest=await read(path.join(publicDir,'data/world/manifest.json'));const world=await read(within(publicDir,path.join(publicDir,manifest.url)));const collection={building:'buildings',road:'roads',vegetation:'vegetation',landuse:'landUse',infrastructure:'trafficInfra'}[task.kind];
 const row=world[collection]?.find(r=>r.id===task.mapId);const grid=await read(path.join(publicDir,'data/streetview-grid.json'));
 const panoramas=inside(task.lat,task.lng)?grid.rows.map(p=>({...p,distanceMeters:haversineMeters(task.lat,task.lng,p.lat,p.lng),url:`https://www.google.com/maps/@?api=1&map_action=pano&pano=${encodeURIComponent(p.pano_id)}`})).sort((a,b)=>a.distanceMeters-b.distanceMeters).slice(0,3):[];
 const packet={task,geometry:row?.geometry,panoramas,warning:'Panorama grid positions are search coordinates, not verified facade/camera positions. Inspect images; do not infer alignment from nearest distance.',contract:{units:'Blender meters, -Y front, +Z up; exported glTF +Z front, +Y up; origin ground center',placement:'Explicit lat/lng, yaw radians, positive uniform scale. Do not duplicate geo constants.',evidence:['source/reference hashes','measured versus inferred dimensions and heading','editable .blend','GLB budgets and bounds','in-game screenshot and reference comparison','collision/LOD/performance checks']}};
 const jobDir=path.join(stateDir,'jobs',safeId(task.id));await atomic(path.join(jobDir,'brief.json'),packet);return {jobDir,packet};}
