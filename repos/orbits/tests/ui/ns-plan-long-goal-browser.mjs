// PLAN-OVF（12-06）防回归：Task › プラン 主页遇到很长的目标名 / 完成标准 / Step 名时不许横向撑破。
// 生产 iPhone 实测：手机目标条 .mw-tool 是 .mw-v（单列 grid、列宽 auto）的直接子项，不折行的长目标名按整句宽度把整列撑宽，
// 进度卡 / 环形进度 / 等你决定卡全部右侧出屏。这里用 :3042 的 ?nsfx=long 示例（ORBIT_REDESIGN_MOCK 含 ns-taskPlan），量真实布局。
// 跑法（套 web 通道）：.claude/skills/coord/scripts/gate-lane.sh web node tests/ui/ns-plan-long-goal-browser.mjs
import assert from 'node:assert/strict';
import {homedir} from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright';
const origin=process.env.PLAN_OVF_ORIGIN ?? 'http://localhost:3042';
const views=[390,834,1440].flatMap(width=>['light','dark'].map(theme=>({width,theme})));
const browser=await chromium.launch(),fails=[];
try{for(const {width,theme} of views){
 const ctx=await browser.newContext({storageState:path.join(homedir(),'orbit-sprint-evidence/redesign/.auth/qa@orbit.test.json'),viewport:{width,height:844},colorScheme:theme});
 const page=await ctx.newPage();page.setDefaultTimeout(120000);
 await page.goto(`${origin}/app/tasks?tab=plan&nsfx=long`,{waitUntil:'domcontentloaded',timeout:120000});
 await page.locator('.ns-root[data-ns-shell-ready]').waitFor();
 await page.evaluate(async()=>{await document.fonts.ready;});
 const phone=width<1024;
 await page.locator(phone?'.ns-m .mw-gauge':'.ns-d .tk2-score').waitFor();
 const r=await page.evaluate(phone=>{
  const root=document.querySelector(phone?'.ns-m':'.ns-d'),vw=document.documentElement.clientWidth,out=[];
  for(const e of root.querySelectorAll('*')){const b=e.getBoundingClientRect();if(b.width&&b.right>vw+1&&!e.closest('[role=dialog]'))out.push(`${e.tagName.toLowerCase()}.${[...e.classList].join('.')} right=${Math.round(b.right)}`);}
  const res={vw,out:out.slice(0,6),count:out.length};
  if(phone){
   const sel=root.querySelector('.mw-tool > .sel > span'),card=root.querySelector('.mw-gauge').closest('.card'),g=root.querySelector('.mw-gauge > .g');
   res.ellipsis=sel.scrollWidth>sel.clientWidth&&getComputedStyle(sel).textOverflow==='ellipsis';
   const cb=card.getBoundingClientRect(),gb=g.getBoundingClientRect();res.gaugeInCard=gb.left>=cb.left&&gb.right<=cb.right;
  }else{
   const s=root.querySelector('.tk2-score');res.scoreOneLine=s.getBoundingClientRect().height<=40;
  }
  return res;
 },phone);
 const id=`${width}/${theme}`;
 if(r.count)fails.push(`${id}: ${r.count} elements past ${r.vw}px — ${r.out.join(', ')}`);
 if(phone&&!r.ellipsis)fails.push(`${id}: long goal is not ellipsized in the goal selector`);
 if(phone&&!r.gaugeInCard)fails.push(`${id}: progress ring is not fully inside its card`);
 if(!phone&&!r.scoreOneLine)fails.push(`${id}: score block wrapped next to long step text`);
 await ctx.close();
}}finally{await browser.close();}
assert.deepEqual(fails,[]);
console.log(`${views.length}/${views.length} long-goal plan views fit the viewport`);
