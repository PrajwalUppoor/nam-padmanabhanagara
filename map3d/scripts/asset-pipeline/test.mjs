import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
process.env.GTA_ASSET_STATE_DIR=await fs.mkdtemp(path.join(here,'test-state-'));
const {run}=await import('./cli.mjs');
const {locked,load,atomic,stateDir,safeId,within,sha}=await import('./core.mjs');
const {assertUnchanged}=await import('./production.mjs');
const {imageType}=await import('./sources.mjs');
try{
 const initial=await run('init');assert(initial.total>27000);
 const task=(await run('next',{kind:'building',limit:1}))[0];assert.equal(task.mapId,'building_347139637');
 await run('claim',{id:task.id,owner:'test-a'});
 await assert.rejects(run('claim',{id:task.id,owner:'test-b'}),/leased/);
 await assert.rejects(run('complete',{id:task.id,owner:'test-a',evidence:{}}),/Validate/);
 await assert.rejects(run('install',{id:task.id,owner:'test-a'}),/Validate/);
 await assert.rejects(run('attach',{id:task.id,owner:'test-a',file:path.join(here,'config.json'),provenance:'test',alignment:'test'}),/configured local roots/);
 await run('init');assert.equal((await run('get',{id:task.id})).lease.owner,'test-a','Reseeding must preserve progress');
 await run('release',{id:task.id,owner:'test-a'});await run('claim',{id:task.id,owner:'test-b'});
 await locked(async()=>{await assert.rejects(locked(async()=>{}),/locked/);});
 assert.throws(()=>safeId('../escape'));assert.throws(()=>within(stateDir,path.join(stateDir,'../escape')));
 assert.throws(()=>imageType(Buffer.from('<html>error</html>')));
 const glb=path.join(stateDir,'artifact.glb'),blend=path.join(stateDir,'source.blend');await fs.writeFile(glb,'before');await fs.writeFile(blend,'blend');
 const t={references:[],validation:{spec:{glb,blend},sha256:sha('before'),blendHash:sha('blend')}};await assertUnchanged(t);await fs.writeFile(glb,'after');await assert.rejects(assertUnchanged(t),/changed/);
 const q=await load();q.tasks[task.id].lease.expires='2000-01-01';await atomic(path.join(stateDir,'queue.json'),q);await run('claim',{id:task.id,owner:'recovered'});
 console.log('PASS inventory, idempotency, lease exclusion/expiry, queue locking, path boundaries, false completion rejection, image validation and changed-artifact detection');
}finally{
 // Only the exact mkdtemp child created by this test can be removed.
 const target=path.resolve(process.env.GTA_ASSET_STATE_DIR);
 assert.equal(path.dirname(target),here);assert(path.basename(target).startsWith('test-state-'));
 await fs.rm(target,{recursive:true,force:true});
}
