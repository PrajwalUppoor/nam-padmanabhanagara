import { chromium } from 'playwright';
import fs from 'node:fs/promises';
const reportDir=new URL('../playwright-report/',import.meta.url);
const base=process.env.GTA_TEST_URL||'http://127.0.0.1:5180';
const browser=await chromium.launch({channel:'chromium',headless:true});
const page=await browser.newPage({viewport:{width:1280,height:720}});
const timer=setTimeout(()=>{browser.close();process.exitCode=1;},180000);
try {
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'STORY MODE',exact:true}).click();
  await page.getByText('CLICK ANYWHERE TO START',{exact:true}).click();
  const session=await page.context().newCDPSession(page);
  await session.send('Profiler.enable');
  await session.send('Profiler.start');
  await new Promise(r=>setTimeout(r,15000));
  const {profile}=await session.send('Profiler.stop');
  const nodes=new Map(profile.nodes.map(n=>[n.id,n.callFrame]));
  const totals=new Map();
  profile.samples?.forEach((id,i)=>{const n=nodes.get(id);const key=`${n.functionName||'(anonymous)'} ${n.url}:${n.lineNumber+1}`;totals.set(key,(totals.get(key)||0)+(profile.timeDeltas?.[i]||0));});
  const state=await page.evaluate(()=>{
    const gl=document.querySelector('canvas')?.getContext('webgl2');
    const ext=gl?.getExtension('WEBGL_debug_renderer_info');
    return {render:window.__GTA_RENDER__,gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unavailable'};
  });
  const result={...state,profileSeconds:(profile.endTime-profile.startTime)/1e6,hotspots:[...totals].sort((a,b)=>b[1]-a[1]).slice(0,25).map(([frame,us])=>({frame,ms:Math.round(us/1000)}))};
  await fs.mkdir(reportDir,{recursive:true});
  await fs.writeFile(new URL('world-profile.json',reportDir),JSON.stringify(result,null,2));
  console.log(JSON.stringify(result,null,2));
} finally {clearTimeout(timer);await browser.close();}
