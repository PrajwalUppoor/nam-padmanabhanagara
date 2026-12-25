import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { root } from './lib-game.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const base=process.env.GTA_TEST_URL||'http://127.0.0.1:5180';
await fs.mkdir('playwright-report',{recursive:true});
const results=[];let browser,server;
const timeout=setTimeout(async()=>{results.push({pass:false,error:'Phone fixture timed out'});await fs.writeFile('playwright-report/phone.json',JSON.stringify(results,null,2));process.exit(1);},120000);
try{
  if(!process.env.GTA_TEST_URL){server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5180','--strictPort'],{cwd:root,windowsHide:true,stdio:'ignore'});for(let i=0;i<60;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,400));}}
  browser=await chromium.launch({headless:true});
  for(const mobile of [false,true]){
    const context=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:1280,height:720},isMobile:mobile,hasTouch:mobile});
    const page=await context.newPage();const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message);});page.setDefaultTimeout(15000);
    await page.route(base+'/__phone_fixture',route=>route.fulfill({contentType:'text/html',body:'<html><body style="background:#19232b"><canvas></canvas><div id="root"></div><script type="module">import RefreshRuntime from "/@react-refresh";RefreshRuntime.injectIntoGlobalHook(window);window.$RefreshReg$=()=>{};window.$RefreshSig$=()=>type=>type;window.__vite_plugin_react_preamble_installed__=true;await import("/scripts/phone-fixture.tsx");</script></body></html>'}));
    await page.goto(base+'/__phone_fixture');
    await page.getByRole('button',{name:'Open phone'}).click();const phone=page.getByRole('dialog',{name:'Phone',exact:true});await phone.waitFor();
    await phone.getByRole('button',{name:'contacts',exact:true}).click();assert.equal(await phone.locator('.phone-contact').count(),6);
    await phone.getByRole('button',{name:'Home',exact:true}).click();await phone.getByRole('button',{name:'quests',exact:true}).click();assert(await phone.getByRole('heading',{name:'Chapter 2: South of the Flyover'}).isVisible());
    await phone.getByRole('button',{name:'Home',exact:true}).click();await phone.getByRole('button',{name:'map',exact:true}).click();await phone.getByText('187 cached Street View references',{exact:true}).waitFor();
    await phone.getByRole('button',{name:'Home',exact:true}).click();await phone.getByRole('button',{name:'gallery',exact:true}).click();assert.equal(await phone.locator('figure').count(),5);
    await phone.locator('figure img').first().evaluate(img=>img.decode());
    await page.keyboard.down('w');assert.equal(await page.evaluate(()=>window.__PHONE_INPUT__().forward),0);await page.keyboard.up('w');
    await page.screenshot({path:`playwright-report/phone-${mobile?'mobile':'desktop'}.png`});
    await phone.getByRole('button',{name:'Close phone'}).click();await phone.waitFor({state:'hidden'});
    await page.keyboard.down('w');assert.equal(await page.evaluate(()=>window.__PHONE_INPUT__().forward),1);await page.keyboard.up('w');
    await page.keyboard.press('p');await phone.waitFor();await page.keyboard.press('Escape');await phone.waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);results.push({device:mobile?'mobile':'desktop',pass:true,checks:['pointer inheritance','contacts','objectives','panoramas','gallery','input isolation','keyboard toggle']});
    console.log('PASS phone',mobile?'mobile':'desktop');await context.close();
  }
}catch(error){results.push({pass:false,error:error.message});console.error(error.message);process.exitCode=1;}
finally{await fs.writeFile('playwright-report/phone.json',JSON.stringify(results,null,2));await browser?.close();server?.kill();clearTimeout(timeout);}
