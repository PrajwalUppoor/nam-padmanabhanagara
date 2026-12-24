import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
await fs.mkdir('playwright-report',{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true});
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto((process.env.GTA_TEST_URL||'http://127.0.0.1:5180')+'/?review=characters');
 await page.waitForFunction(()=>window.__CHARACTER_REVIEW__?.textured>=3,null,{timeout:60000});
 const idle=await page.evaluate(()=>window.__CHARACTER_REVIEW__);
 assert(idle.independent>=3,'Independent skeletons required');
 await page.screenshot({path:'playwright-report/characters-idle.png'});
 await page.getByRole('button',{name:'Walk',exact:true}).click();
 await page.waitForTimeout(600);
 const walking=await page.evaluate(()=>window.__CHARACTER_REVIEW__);
 assert.notDeepEqual(idle.poses,walking.poses,'Walking must deform skeletons');
 await page.screenshot({path:'playwright-report/characters-walk.png'});
 await page.getByRole('button',{name:'Idle',exact:true}).click();
 assert.deepEqual(errors,[]);
 await fs.writeFile('playwright-report/characters.json',JSON.stringify({pass:true,idle,walking},null,2));
 console.log('PASS textured skins, independent skeletons, walk/idle transition, no page errors');
}finally{await browser.close();}
