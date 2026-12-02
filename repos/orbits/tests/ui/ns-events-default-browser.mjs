// Run explicitly behind gate-lane.sh web. Existing :3042 fixture server; no pixel comparison.
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright';
const out=process.env.E1_EVIDENCE ?? path.join(homedir(),'.orbit-coord/evidence/E1/web-default-smoke');
const origin=process.env.E1_WEB_ORIGIN ?? 'http://localhost:3042';
const suite=JSON.parse(readFileSync('scripts/visual/views/web-NS-events-default-smoke.json','utf8'));
mkdirSync(out,{recursive:true});
const browser=await chromium.launch(),rows=[];
try{for(const view of suite.views){
 const ctx=await browser.newContext({storageState:path.join(homedir(),'orbit-sprint-evidence/redesign/.auth/qa@orbit.test.json'),viewport:{width:view.width,height:view.height},colorScheme:view.theme});
 const page=await ctx.newPage();page.setDefaultTimeout(120000);
 await page.goto(new URL(view.app,origin).href,{waitUntil:'domcontentloaded',timeout:120000});
 await page.locator('.ns-root[data-ns-shell-ready]').waitFor();
 await page.evaluate(async()=>{await document.fonts.ready;});
 const root=page.locator(view.width===1440?'.ns-d':'.ns-m');
 const all=root.locator('[role=tab][aria-selected=true], [role=button][aria-pressed=true]').filter({hasText:/^すべて$/});
 assert.equal(await all.count(),1,`${view.id}: All is selected`);
 // Use the common card cover rather than matching data text.
 const covers=root.locator('.cv');assert.ok(await covers.count()>0,`${view.id}: cards are present`);
 assert.equal(await root.getByText('最近終わったイベント',{exact:true}).count(),0);
 assert.equal(new URL(page.url()).searchParams.has('period'),false);
 const screenshot=path.join(out,`${view.id}.png`);await page.screenshot({path:screenshot,fullPage:true});
 rows.push({id:view.id,url:page.url(),selected:'すべて',cards:await covers.count(),screenshot,pixelComparison:false});
 await ctx.close();
}}finally{await browser.close();writeFileSync(path.join(out,'summary.json'),JSON.stringify(rows,null,2));}
assert.equal(rows.length,2);console.log('2/2 default-All smoke views passed');
