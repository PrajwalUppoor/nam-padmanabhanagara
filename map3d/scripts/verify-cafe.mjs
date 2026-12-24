import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const base=process.env.GTA_TEST_URL||'http://127.0.0.1:5180';
await fs.mkdir('playwright-report',{recursive:true});
let browser;const report={pass:false,errors:[],requests:[]};
const deadline=setTimeout(()=>{console.error('Cafe review timed out');process.exit(1);},120000);
try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1440,height:900}});
  page.on('pageerror',error=>report.errors.push(error.message));
  page.on('response',response=>{if(response.url().includes('brahmins-cafe.glb'))report.requests.push({url:response.url(),status:response.status()});});
  await page.goto(base+'/?review=cafe',{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>document.documentElement.dataset.cafeLoaded==='true',null,{timeout:60000});
  await page.getByAltText('Supplied Brahmins Cafe street reference').evaluate(img=>img.decode());
  await page.waitForTimeout(1500);await page.screenshot({path:'playwright-report/cafe-review.png'});
  assert(report.requests.some(r=>r.status===200));assert.deepEqual(report.errors,[]);
  report.pass=true;console.log('PASS cafe browser rendering and source-reference load');
}catch(error){report.error=error.message;process.exitCode=1;console.error(error.message);}
finally{await fs.writeFile('playwright-report/cafe-review.json',JSON.stringify(report,null,2));await browser?.close();clearTimeout(deadline);}
