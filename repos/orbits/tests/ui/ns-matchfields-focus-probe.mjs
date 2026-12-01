import { chromium } from 'playwright';
import {writeFileSync} from 'node:fs';
const browser=await chromium.launch({channel:'chrome'});
try{
 const context=await browser.newContext({viewport:{width:1440,height:900},storageState:'/Users/li/orbit-sprint-evidence/redesign/.auth/qa@orbit.test.json',colorScheme:'dark'});
 context.setDefaultNavigationTimeout(90000);
 await context.addCookies([{name:'orbit-lang',value:'ja',domain:'localhost',path:'/'}]);
 await context.addInitScript(()=>{localStorage.setItem('orbit-theme','dark');document.documentElement.setAttribute('data-theme','dark');});
 const page=await context.newPage();await page.goto('http://localhost:3045/api/auth/session');
 await page.evaluate(async()=>{const session=await fetch('/api/auth/session').then(r=>r.json());if(session.user?.id)localStorage.setItem(`orbit.match-fields.confirmed:${session.user.id}`,'1');});
 await page.goto('http://localhost:3045/app/home?nsmf=inferred&lang=ja');await page.locator('[data-match-confirm]').waitFor();await page.waitForTimeout(800);
 const result=await page.locator('.ns-d .mdl').evaluate(element=>{
  const read=()=>{const css=getComputedStyle(element);return {active:document.activeElement===element,visible:element.matches(':focus-visible'),outline:css.outline,boxShadow:css.boxShadow,theme:document.documentElement.dataset.theme,focusVisibleOption:'not assumed'};};
  const before=read();element.blur();element.focus({preventScroll:true,focusVisible:false});return {before,after:read()};
 });
 writeFileSync('/tmp/orbit-g2b/focus-probe.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{await browser.close();}
