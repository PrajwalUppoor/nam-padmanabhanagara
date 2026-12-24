import { chromium } from 'playwright';
const browser = await chromium.launch({headless:true});
const page = await browser.newPage({viewport:{width:1280,height:720}});
const errors=[]; page.on('pageerror',e=>errors.push(e.stack || e.message));
await page.goto('http://127.0.0.1:5173/',{waitUntil:'domcontentloaded',timeout:60000});
const result=await page.evaluate(async()=>{const t=performance.now();const r=await fetch('/api/map');const text=await r.text();let d;try{d=JSON.parse(text)}catch{};return {status:r.status,ms:Math.round(performance.now()-t),bytes:text.length,counts:d?Object.fromEntries(Object.entries(d).map(([k,v])=>[k,Array.isArray(v)?v.length:typeof v])):null};});
console.log(JSON.stringify(result));
await page.waitForTimeout(15000);
const play = page.getByRole('button', {name:'STORY MODE', exact:true});
if (await play.count()) {
  await play.click();
  await page.getByText('CLICK ANYWHERE TO START', {exact:true}).click();
  await page.waitForTimeout(10000);
}
console.log((await page.locator('body').innerText()).slice(0,2500));
await page.screenshot({path:'playwright-report/render-audit.png'});
console.log(JSON.stringify({errors, render: await page.evaluate(()=>window.__GTA_RENDER__ || null)})); await browser.close();
