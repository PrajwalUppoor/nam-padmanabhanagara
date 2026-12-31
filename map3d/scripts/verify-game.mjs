import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const base=process.env.GTA_TEST_URL||'http://127.0.0.1:5176';
const out=path.join(root,'playwright-report');await fs.mkdir(out,{recursive:true});
const reportName=process.argv.includes('--mobile-only')?'verification-mobile.json':process.argv.includes('--desktop-only')?'verification-desktop.json':'verification.json';
const results=[];let server,browser,activePage;
const watchdog=setTimeout(async()=>{
  results.push({name:'overall verification deadline',pass:false,error:'Exceeded 10 minutes; browser may be stalled'});
  await fs.writeFile(path.join(out,reportName),JSON.stringify(results,null,2));
  console.error('FAIL verification exceeded 10 minutes');server?.kill();process.exit(1);
},600000);
async function check(name,action){console.log(`RUN ${name}`);const started=Date.now();try{const detail=await action();results.push({name,pass:true,ms:Date.now()-started,detail});await fs.writeFile(path.join(out,reportName),JSON.stringify(results,null,2));console.log(`PASS ${name}`);}catch(error){results.push({name,pass:false,error:error.message});throw error;}}
try {
  if(!process.env.GTA_TEST_URL){
    server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5176','--strictPort'],{cwd:root,windowsHide:true,stdio:'ignore'});
    let ready=false;for(let i=0;i<60;i++){try{const r=await fetch(base);if(r.ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,500));}
    assert(ready,'Local Vite server failed to start');
  }
  await check('published geography and road semantics',async()=>{
    const manifest=await(await fetch(`${base}/data/world/manifest.json`)).json();
    const data=await(await fetch(base+manifest.url)).json();
    assert(data.buildings.length>20000);assert(data.roads.length>2500);assert.equal(data.elevation.length,625);
    const paths=data.roads.filter(r=>['footway','path','steps','cycleway'].includes(r.road_type));
    assert(paths.length>0);assert(paths.every(r=>r.traffic_enabled===false));
    assert(data.buildings.some(b=>b.geometry.some(p=>p.lng<77.5458)),'Western district missing');
    return {bytes:manifest.bytes,counts:manifest.counts};
  });
  browser=await chromium.launch({channel:'chromium',headless:!process.argv.includes('--headed')});
  for(const mobile of (process.argv.includes('--mobile-only')?[true]:process.argv.includes('--desktop-only')?[false]:[false,true])){
    const label=mobile?'mobile':'desktop';
    const context=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1});
    await context.addInitScript(()=>localStorage.setItem('gta_pnagar_settings_v1',JSON.stringify({fpsLimit:30})));
    const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));activePage=page;page.setDefaultTimeout(30000);
    await check(`${label}: cached map, launcher, character asset`,async()=>{
      await page.goto(base+'/?dev=1',{waitUntil:'domcontentloaded',timeout:90000});
      await page.getByRole('button',{name:'Start story',exact:true}).waitFor();
      await page.waitForFunction(()=>window.__GTA_MAP__,null,{timeout:60000});const source=await page.evaluate(()=>window.__GTA_MAP__);assert.equal(source.source,'snapshot');
      const asset=await context.request.get(base+'/human.glb');assert.equal((await asset.body()).subarray(0,4).toString(),'glTF');return source;
    });
    await check(`${label}: start, mission, rendered world and traffic`,async()=>{
      await page.getByRole('button',{name:'Start story',exact:true}).click();
      await page.waitForFunction(()=>window.__GTA_RENDER__?.triangles>0 && window.__GTA_TRAFFIC__?.().count>0 && window.__GTA_NPCS__?.total>0 && window.__GTA_DEBUG__?.getState().activeMission,null,{timeout:120000});
      const state=await page.evaluate(()=>({player:window.__GTA_DEBUG__.getState(),render:window.__GTA_RENDER__,traffic:window.__GTA_TRAFFIC__(),npcs:window.__GTA_NPCS__}));
      state.gpu=await page.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2');const ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unavailable';});
      assert(Number.isFinite(state.player.playerCoords.lat));assert(state.npcs.total<=40);
      await page.screenshot({path:path.join(out,`${label}-world.png`)});return state;
    });
    await check(`${label}: phone apps and supplied assets`,async()=>{
      if(mobile)await page.getByRole('button',{name:'Open phone',exact:true}).tap();else await page.keyboard.press('Tab');
      const phone=page.getByRole('dialog',{name:'Phone',exact:true});await phone.waitFor();console.log('  phone opened');
      await phone.getByRole('button',{name:'contacts',exact:true}).click();assert.equal(await phone.locator('.phone-contact').count(),6);console.log('  contacts opened');
      await page.waitForTimeout(900); // friends without a picture have switched to their initial by now
      for(const img of await phone.locator('img').all())await img.evaluate(async el=>{try{await el.decode();}catch(error){throw new Error(`${el.currentSrc||el.src}: ${error.message}; loaded=${el.complete}, size=${el.naturalWidth}x${el.naturalHeight}`);}});
      await phone.getByRole('button',{name:'Home',exact:true}).click();await phone.getByRole('button',{name:'quests',exact:true}).click();
      assert(await phone.getByRole('heading',{name:'Chapter 2: South of the Flyover'}).isVisible());
      await phone.getByRole('button',{name:'Home',exact:true}).click();await phone.getByRole('button',{name:'map',exact:true}).click();
      await phone.getByText('187 cached Street View references',{exact:true}).waitFor();
      assert(await phone.getByRole('link',{name:'Open nearest Street View ↗'}).isVisible());
      await phone.getByRole('button',{name:'Home',exact:true}).click();await phone.getByRole('button',{name:'gallery',exact:true}).click();
      const images=phone.locator('figure img');assert.equal(await images.count(),5);
      for(let i=0;i<5;i++){await images.nth(i).scrollIntoViewIfNeeded();await images.nth(i).evaluate(img=>img.decode());}
      await page.keyboard.down('w');try{await page.waitForTimeout(400);assert.equal(await page.evaluate(()=>window.__GTA_MOTION__.inputForward),0);}finally{await page.keyboard.up('w');}
      await page.screenshot({path:path.join(out,`${label}-phone.png`)});
      await phone.getByRole('button',{name:'Close phone'}).click();await page.keyboard.press('p');await phone.waitFor();
      await page.keyboard.press('Escape');await phone.waitFor({state:'hidden'});
    });
    await check(`${label}: traffic road adherence and no riderless bikes`,async()=>{
      const samples=[];for(let i=0;i<4;i++){
        const traffic=await page.evaluate(()=>window.__GTA_TRAFFIC__());assert(traffic.actors.length>0);
        assert(traffic.actors.every(a=>a.class!=='bike'));
        assert(traffic.actors.every(a=>Number.isFinite(a.roadDistance)&&a.roadDistance<=a.lane+.15));
        samples.push(traffic);await page.waitForTimeout(1000);
      }return samples;
    });
    if(!mobile){
      await check('desktop: enter and exit starter auto',async()=>{
        await page.keyboard.press('f');await page.waitForFunction(()=>window.__GTA_DEBUG__.getState().isInVehicle,null,{timeout:30000});
        assert.equal(await page.evaluate(()=>window.__GTA_DEBUG__.getState().vehicleType),'auto');
        await page.waitForTimeout(1000);await page.keyboard.press('f');await page.waitForFunction(()=>!window.__GTA_DEBUG__.getState().isInVehicle,null,{timeout:30000});
      });
      await check('desktop: keyboard movement follows camera and heading',async()=>{
        await page.locator('canvas').first().click({position:{x:500,y:300}});
        const before=await page.evaluate(()=>window.__GTA_DEBUG__.getState().playerCoords);await page.keyboard.down('w');
        try{
          await page.waitForFunction(()=>{const m=window.__GTA_MOTION__;return m?.inputForward===1&&Math.hypot(m.vx,m.vz)>.1;});
          // Clicking the street can swing the camera like a flick of the mouse. The hero then takes a moment to turn, but must face the way they walk within half a second.
          await page.waitForFunction(()=>{const m=window.__GTA_MOTION__;return m.vx*m.forwardX+m.vz*m.forwardZ>0;},null,{timeout:500,polling:'raf'}).catch(()=>{});
          const m=await page.evaluate(()=>window.__GTA_MOTION__);
          assert(m.vx*m.forwardX+m.vz*m.forwardZ>0,'W opposes character heading');
          assert(m.vx*(-Math.sin(m.cameraYaw))+m.vz*(-Math.cos(m.cameraYaw))>0,'W moves toward camera');
          await page.waitForFunction(before=>{const p=window.__GTA_DEBUG__.getState().playerCoords;return Math.hypot(p.lat-before.lat,p.lng-before.lng)>0.000001;},before,{timeout:20000});
        }finally{await page.keyboard.up('w');}
        return {before,after:await page.evaluate(()=>window.__GTA_DEBUG__.getState().playerCoords)};
      });
      await check('desktop: save and restore slot through UI',async()=>{
        await page.keyboard.press('F6');await page.getByRole('heading',{name:'Save Manager',exact:true}).waitFor();
        const dialog=page.getByRole('dialog',{name:'Save Manager'});await dialog.getByRole('button',{name:'SAVE',exact:true}).first().click();
        const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('gta_pnagar_slots_v1')||'{}'));assert(stored['1']?.player);
        await page.getByRole('button',{name:'LOAD',exact:true}).first().click();await page.getByText('Loaded SLOT 1',{exact:true}).waitFor();
        await page.getByRole('button',{name:'BACK',exact:true}).click();return {slot:1};
      });
    }else{
      await check('mobile: touch controls visible',async()=>{assert(await page.getByRole('button',{name:'JUMP',exact:true}).isVisible());assert(await page.getByRole('button',{name:'SPRINT',exact:true}).isVisible());});
    }
    await check(`${label}: no uncaught runtime errors`,async()=>assert.deepEqual(errors,[]));await context.close();
  }
}catch(error){console.error(error.message);if(!results.some(r=>!r.pass))results.push({name:'runner setup',pass:false,error:error.message});if(activePage&&!activePage.isClosed())await activePage.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});process.exitCode=1;}
finally{await fs.writeFile(path.join(out,reportName),JSON.stringify(results,null,2));await browser?.close();server?.kill();clearTimeout(watchdog);}
