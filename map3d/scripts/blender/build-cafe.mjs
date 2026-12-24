import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(dir,'../../..');
const output=path.join(root,'map3d/public/models/padmanabhanagar');
await fs.mkdir(output,{recursive:true});
const job={action:'execute_code',name:'Brahmins Cafe',clearScene:true,
  code:await fs.readFile(path.join(dir,'brahmins-cafe.py'),'utf8'),
  outputGlb:path.join(output,'brahmins-cafe.glb'),
  outputBlend:path.join(dir,'brahmins-cafe.blend')};
const jobPath=path.join(dir,'cafe-job.json'), resultPath=path.join(dir,'cafe-result.json');
await fs.writeFile(jobPath,JSON.stringify(job,null,2));
const executable=process.env.BLENDER_PATH||'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe';
const child=spawn(executable,['--background','--python',path.join(root,'VIGA/tools/blender/game_assets/run_job.py'),'--',jobPath,resultPath],{windowsHide:true,stdio:'inherit'});
const code=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',resolve);});
if(code!==0)throw new Error(`Blender exited ${code}`);
const result=JSON.parse(await fs.readFile(resultPath,'utf8'));
if(!result.ok)throw new Error(result.error);
console.log('Blender asset and editable source saved:',job.outputGlb,job.outputBlend);
