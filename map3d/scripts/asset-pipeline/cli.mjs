#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {dir,stateDir,read,atomic,sha,safeId,within,locked,load,save,report,init,scanLocal,brief,requireOwner} from './core.mjs';
import {supabaseReferences,googleReference,saveImage} from './sources.mjs';
import {build,validate,install,review,uninstall,syncManifest} from './production.mjs';
export const commands=['init','scan','status','next','get','claim','release','brief','supabase','google','attach','build','validate','install','complete','block','revise','uninstall','sync'];
export async function run(command,args={}){
 if(!commands.includes(command))throw Error(`Commands: ${commands.join(', ')}`);
 if(command==='init')return init();
 if(command==='scan')return locked(scanLocal);
 if(command==='sync')return locked(syncManifest);
 if(command==='status')return locked(async()=>report(await load()));
 if(command==='next'){const q=await load();return Object.values(q.tasks).filter(t=>t.status!=='complete'&&t.status!=='blocked'&&(!t.lease||Date.parse(t.lease.expires)<Date.now())&&(!args.area||t.area===args.area)&&(!args.kind||t.kind===args.kind)).sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id)).slice(0,Math.min(50,Math.max(1,Number(args.limit)||5)));}
 if(command==='get'){const t=(await load()).tasks[safeId(args.id)];if(!t)throw Error('Unknown asset');return t;}
 return locked(async()=>{
  const q=await load(),t=q.tasks[safeId(args.id)];if(!t)throw Error('Unknown asset');let result;
  try {
  if(command==='claim'){
   if(!args.owner||! /^[a-zA-Z0-9_-]{1,80}$/.test(args.owner))throw Error('Provide a stable owner name');
   if(t.lease&&Date.parse(t.lease.expires)>Date.now()&&t.lease.owner!==args.owner)throw Error('Asset leased to another worker');
   const cfg=await read(path.join(dir,'config.json'));t.lease={owner:args.owner,expires:new Date(Date.now()+cfg.leaseMinutes*60000).toISOString()};if(t.status==='queued')t.status='research';result=t;
  }else{
   requireOwner(t,args.owner);
   if(command==='revise'){t.history??=[];t.history.push({validation:t.validation,review:t.review,installed:t.installed});delete t.validation;delete t.review;t.status=t.references.length?'referenced':'research';t.blocker=null;result=t;}
   if(command==='uninstall'){result=await uninstall(t);delete t.installed;delete t.review;t.status=t.validation?'validated':'referenced';}
   if(command==='release'){delete t.lease;result=t;}
   if(command==='block'){if(!args.reason)throw Error('Blocker reason required');t.status='blocked';t.blocker=args.reason;delete t.lease;result=t;}
   if(command==='brief')result=await brief(t);
   if(command==='supabase')result=await supabaseReferences(t);
   if(command==='google')result=await googleReference(t,{image:args.image===true,heading:args.heading??0});
   if(command==='attach'){
    if(t.status==='installed'||t.status==='complete')throw Error('Cannot change references for installed assets; create a reviewed revision');
    const cfg=await read(path.join(dir,'config.json'));const file=await fs.realpath(path.resolve(args.file));let allowed=false;
    for(const base of [...cfg.localRoots,stateDir,path.resolve(dir,'../blender')]){try{within(await fs.realpath(base),file);allowed=true;}catch{}}
    if(!allowed)throw Error('Reference must be in configured local roots, pipeline state or Blender reference directory');
    if(!args.provenance||!args.alignment)throw Error('Provenance/intended use and facade alignment notes required');
    const ref=await saveImage(await fs.readFile(file),{source:args.source||'local',provenance:args.provenance,alignment:args.alignment});t.references=t.references.filter(r=>r.sha256!==ref.sha256);t.references.push(ref);delete t.validation;delete t.review;t.status='referenced';t.blocker=null;result=ref;
   }
   if(command==='build'){if(t.status==='installed'||t.status==='complete')throw Error('Revise before rebuilding installed assets');if(!t.references.length)throw Error('Attach references before authoring');result=await build(t);t.status='modeled';delete t.validation;}
   if(command==='validate'){if(t.status==='installed'||t.status==='complete')throw Error('Use revise for installed assets');t.validation=await validate(t,args.spec||await read(args.file));t.status='validated';result=t.validation;}
   if(command==='install'){if(t.status!=='validated')throw Error('Validate before install');result=await install(t);t.installed=result;t.status='installed';}
   if(command==='complete'){t.review=await review(t,args.evidence||await read(args.file));t.status='complete';delete t.lease;result=t.review;}
  }
  await save(q,{action:command,id:t.id,owner:args.owner,status:t.status});return result;
  }catch(error){t.lastError={command,message:error.message,at:new Date().toISOString()};await save(q,{action:command,id:t.id,owner:args.owner,error:error.message});throw error;}
 });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const raw=process.argv[3]||'{}';const args=raw.startsWith('@')?await read(raw.slice(1)):JSON.parse(raw);console.log(JSON.stringify({ok:true,data:await run(process.argv[2]||'status',args)},null,2));}
 catch(error){console.error(JSON.stringify({ok:false,error:error.message}));process.exitCode=1;}
}
