import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {dir,stateDir,read,publicDir} from './core.mjs';
const base=process.env.GTA_TEST_URL||'http://127.0.0.1:5180';
const manifest=await read(path.join(publicDir,'world/authored-assets.json'));
const entry=manifest.assets.find(a=>a.id===process.argv[2])||manifest.assets[0];assert(entry,'Install an asset first');
const browser=await chromium.launch({channel:'chromium',headless:true});const report={asset:entry.id,hash:entry.sha256,pass:false,errors:[]};
const timeout=setTimeout(()=>{browser.close();process.exitCode=1;},120000);
try{
 const page=await browser.newPage({viewport:{width:1280,height:900}});page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto(`${base}/?review=asset&id=${encodeURIComponent(entry.id)}`,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(id=>window.__GTA_ASSET_LOAD__?.[id],entry.id,{timeout:60000});
 assert.equal(await page.evaluate(id=>window.__GTA_ASSET_LOAD__[id],entry.id),entry.model);
 await page.waitForTimeout(500);const screenshot=path.join(stateDir,'jobs',entry.id,'placement-review.png');await page.screenshot({path:screenshot});
 assert.deepEqual(report.errors,[]);report.pass=true;report.screenshot=screenshot;report.scope='Isolated runtime placement renderer; not full-world collision/LOD/performance approval';console.log(JSON.stringify(report,null,2));
}catch(error){report.error=error.message;process.exitCode=1;console.error(error.message);}
finally{await fs.writeFile(path.join(stateDir,'jobs',entry.id,'browser-review.json'),JSON.stringify(report,null,2));await browser.close();clearTimeout(timeout);}
