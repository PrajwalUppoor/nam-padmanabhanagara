import { spawn } from 'node:child_process';
import path from 'node:path';
const commands=['init','scan','status','next','get','claim','release','brief','supabase','google','attach','build','validate','install','complete','block','revise','uninstall','sync'];
export const ASSET_PIPELINE_TOOLS=[{
  name:'asset_pipeline',
  description:'Padmanabhanagar reference-to-Blender workflow. Use status/next, claim with an owner, brief, source discovery, attach references, build, validate, install, review completion. Read map3d/scripts/asset-pipeline/README.md first. Never mark imagery IDs or unreviewed meshes complete.',
  inputSchema:{type:'object',properties:{command:{type:'string',enum:commands},args:{type:'object',description:'Command payload: id, owner, file/spec/evidence as documented'}},required:['command']},
}];
export async function callAssetPipeline(args:Record<string,unknown>,repoRoot:string):Promise<{ok:boolean;data?:unknown;error?:string}>{
 const command=String(args.command||'');if(!commands.includes(command))return {ok:false,error:'Unknown pipeline command'};
 return new Promise(resolve=>{
  const child=spawn(process.execPath,['--no-warnings','--experimental-strip-types',path.join(repoRoot,'map3d/scripts/asset-pipeline/cli.mjs'),command,JSON.stringify(args.args||{})],{cwd:repoRoot,windowsHide:true,shell:false});
  let stdout='',stderr='';const timer=setTimeout(()=>{child.kill();resolve({ok:false,error:'Pipeline timeout; inspect queue lease and job result before retry'});},240000);
  child.stdout.on('data',b=>{stdout=(stdout+b).slice(-2000000);});child.stderr.on('data',b=>{stderr=(stderr+b).slice(-4000);});
  child.on('error',()=>{clearTimeout(timer);resolve({ok:false,error:'Could not start pipeline process'});});
  child.on('exit',code=>{clearTimeout(timer);try{resolve(JSON.parse(code===0?stdout:stderr));}catch{resolve({ok:false,error:'Invalid pipeline output; run CLI to inspect'});}});
 });
}
