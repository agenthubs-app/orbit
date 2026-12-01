// G2b browser regression. Run via gate-lock with the :3045 fixture server. All profile writes are intercepted.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const origin=process.env.NS_ORIGIN??'http://localhost:3045';
const evidence=process.env.NS_EVIDENCE??'/tmp/orbit-g2b/interactions.json';
console.log('Launching G2b browser');
const browser=await chromium.launch({channel:'chrome'});
console.log('G2b browser launched');
const results=[];const avatars=[];let actualWrites=0;
const checkpoint=()=>writeFileSync(evidence,JSON.stringify({results,avatars,actualWrites},null,2)+'\n');
try {
 for(const width of (process.env.NS_ONLY_AVATAR?[]:[1440,390]))for(const scenario of ['inferred','missing','investor','failed']){
  console.log(`Starting ${width} ${scenario}`);
  const context=await browser.newContext({viewport:{width,height:900},colorScheme:process.env.NS_THEME??'light',storageState:'/Users/li/orbit-sprint-evidence/redesign/.auth/qa@orbit.test.json'});
  context.setDefaultNavigationTimeout(90000);
  await context.addCookies([{name:'orbit-lang',value:'ja',domain:'localhost',path:'/'}]);
  await context.addInitScript(()=>{localStorage.setItem('orbit-lang','ja');localStorage.removeItem('orbit-theme');for(const key of Object.keys(localStorage))if(key.startsWith('orbit.match-fields.confirmed:'))localStorage.removeItem(key);});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  let writes=0;let lastSave=null;let releaseSave;const saveReady=new Promise(resolve=>{releaseSave=resolve;});let fields=scenario==='investor'?{identity:'investor',customerIndustryIds:['technology_internet.enterprise_software'],investStages:['seed']}:{identity:'founder',businessCategoryIds:scenario==='missing'?[]:['saas_business'],sellsTo:'business',customerIndustryIds:['manufacturing_supply_chain'],sources:{identity:'inferred',businessCategoryIds:'inferred'},evidence:{identity:'Representative',businessCategoryIds:'We build SaaS'}};
  let release;const ready=new Promise(r=>{release=r;});
  let releaseHome;const homeReady=new Promise(r=>{releaseHome=r;});
  await page.route('**/api/**',async route=>{
   if(new URL(route.request().url()).pathname.startsWith('/api/auth/')){await route.continue();return;}
   if(route.request().method()!=='GET'){actualWrites++;await route.abort();return;}
   if(new URL(route.request().url()).pathname==='/api/contacts/summary')await homeReady;
   await route.fulfill({json:{success:true,data:{}}});
  });
  await page.route('**/api/profile',async route=>{
   if(route.request().method()==='GET'){
    await ready;
    await route.fulfill({json:{success:true,data:{profile:{displayName:'Test Person',organization:'Test Org',role:'Founder',avatar:{kind:'portrait',style:'f4',bg:6},updatedAt:'2026-12-01T00:00:00.000Z',matchFields:fields},onboarding:{status:'complete',matchFields:{status:'pending'}}}}});return;
   }
   if(route.request().method()==='PUT'){
    writes++;const body=route.request().postDataJSON();lastSave=body;if(scenario==='inferred'&&writes===1)await saveReady;
    assert.equal(body.expectedUpdatedAt,'2026-12-01T00:00:00.000Z');assert.ok(body.mutationId);
    if(scenario==='failed'&&writes===1){await route.fulfill({status:503,json:{success:false}});return;}
    await route.fulfill({json:{success:true,data:{mutationId:body.mutationId,profile:{matchFields:{...body.matchFields,sources:Object.fromEntries(Object.keys(body.matchFields).map(k=>[k,'confirmed']))}}}}});return;
   }
   actualWrites++;await route.abort();
  });
  await page.goto(`${origin}/app/home?lang=ja`);
  const source=page.locator(width>=1024?'.ns-root .side3 .ns-sch':'.ns-root .mw-shell [role="button"]').first();
  await source.waitFor({state:'visible'});await source.focus();release();
  const dialog=page.locator('.ns-root [role="dialog"]');await dialog.waitFor();
  assert.equal(await dialog.locator('.gl3-obj,.mw-obj').locator('clipPath').first().getAttribute('id'),'hc76');
  if(process.env.NS_CAPTURE_FOCUS&&width===1440&&scenario==='inferred'){
   await page.waitForTimeout(100);
   const focus=await dialog.evaluate(element=>{const read=()=>{const css=getComputedStyle(element);return {active:document.activeElement===element,visible:element.matches(':focus-visible'),outline:css.outline,boxShadow:css.boxShadow,theme:document.documentElement.dataset.theme};};const before=read();element.blur();element.focus({preventScroll:true,focusVisible:false});return {before,after:read()};});
   writeFileSync(evidence.replace('.json','-focus.json'),JSON.stringify(focus,null,2)+'\n');
  }
  const loadingRoot=await page.locator('.ns-root').evaluateHandle(el=>el);
  const finishLoading=async()=>{releaseHome();await page.waitForFunction(el=>!el.isConnected,loadingRoot);await dialog.waitFor();};
  if(scenario!=='inferred')await finishLoading();
  assert.equal(await dialog.locator('[data-match-row]').count(),scenario==='investor'?3:4);
  assert.equal(await dialog.locator('.ib3').count(),0);
  await page.keyboard.press('Escape');assert.equal(await dialog.count(),1);
  await page.mouse.click(1,1);assert.equal(await dialog.count(),1);
  // Keyboard must cycle inside the forced dialog.
  await page.keyboard.press('Tab');assert.ok(await dialog.evaluate(el=>el.contains(document.activeElement)));
  if(scenario==='missing'){
   await dialog.locator('[data-match-confirm-ok]').click();assert.equal(writes,0);assert.equal(await dialog.locator('[role="alert"]').count(),1);
   await dialog.locator('[data-match-row="business"] [aria-expanded]').click();
   await dialog.getByRole('combobox').fill('RPA');await dialog.getByRole('option').first().click();
  }
  if(scenario==='inferred'){
   await dialog.locator('[data-match-row="business"] [aria-expanded]').click();
   const input=dialog.getByRole('combobox');await input.fill('SaaS');const options=await dialog.getByRole('option').count();assert.ok(options>0);await input.press('ArrowUp');assert.ok((await input.getAttribute('aria-activedescendant')).endsWith(`-${options-1}`));
   await input.fill('RPA');await finishLoading();await dialog.getByRole('option').first().click();
   assert.equal(await dialog.locator('[data-match-row="business"] .ptag').count(),0);
   assert.match(await dialog.locator('[data-match-row="business"]').innerText(),/RPA/u);
   await dialog.locator('[data-match-row="business"] [aria-expanded]').click();
  }
  if(scenario==='investor'){
   await dialog.locator('[data-match-row="investStages"] [aria-expanded]').click();
   await dialog.getByRole('button',{name:'グロース・PE',exact:true}).click();await dialog.getByRole('button',{name:'エンジェル',exact:true}).click();
   assert.equal(await dialog.locator('[data-match-row="investStages"] .tx > b').innerText(),'シード、エンジェル、グロース・PE');
  }
  if(scenario==='missing'){
   await dialog.locator('[data-match-row="identity"] [aria-expanded]').click();await dialog.getByRole('radio',{name:'学生・求職中',exact:true}).click();assert.equal(await dialog.locator('[data-match-row]').count(),1);
   await dialog.locator('[data-match-row="identity"] [aria-expanded]').click();await dialog.getByRole('radio',{name:'起業家・経営者',exact:true}).click();assert.equal(await dialog.locator('[data-match-row]').count(),4);
  }
  await dialog.locator('[data-match-confirm-ok]').click();
  if(scenario==='inferred'){await dialog.locator('[data-match-confirm-ok][aria-busy="true"]').waitFor();await page.keyboard.press('Tab');assert.ok(await dialog.evaluate(element=>element.contains(document.activeElement)));releaseSave();}
  if(scenario==='failed'){
   await dialog.getByRole('alert').waitFor();assert.equal(await dialog.locator('[data-match-row]').count(),4);
   await dialog.locator('[data-match-confirm-ok]').click();
  }
  await dialog.waitFor({state:'detached'});
  if(scenario==='investor')assert.deepEqual(lastSave.matchFields.investStages,['seed','angel','growth']);
  await page.waitForTimeout(100);
  assert.ok(await source.evaluate(el=>el===document.activeElement));assert.deepEqual(errors,[]);
  results.push({width,scenario,passed:true,interceptedWrites:writes,focusRestored:true,loadingRootReplaced:true});
  checkpoint();console.log(`Passed ${width} ${scenario}`);await context.close();
 }
 for(const width of [1440,390]){
  console.log(`Starting avatar ${width}`);
  const context=await browser.newContext({viewport:{width,height:900},colorScheme:process.env.NS_THEME??'light',storageState:'/Users/li/orbit-sprint-evidence/redesign/.auth/qa@orbit.test.json'});
  context.setDefaultNavigationTimeout(90000);
  const page=await context.newPage();
  let avatarWrites=0;
  let liveProfile=null;
  if(process.env.NS_LIVE_AVATAR){const response=await context.request.get(`${origin}/api/profile`);assert.ok(response.ok());liveProfile=await response.json();assert.ok(liveProfile.data?.profile);liveProfile.data.profile.avatar={kind:'portrait',style:'f4',bg:6};}
  await page.route('**/api/profile',async route=>{
   if(route.request().method()!=='GET'){
    if(process.env.NS_LIVE_AVATAR&&route.request().method()==='PUT'){avatarWrites++;assert.deepEqual(route.request().postDataJSON().avatar,{kind:'portrait',style:'m2',bg:2});await route.fulfill({json:{success:true}});return;}
    actualWrites++;await route.abort();return;
   }
   if(process.env.NS_LIVE_AVATAR){await route.fulfill({json:liveProfile});return;}
   await route.continue();
  });
  await page.goto(`${origin}/api/auth/session`);
  await page.evaluate(async()=>{const session=await fetch('/api/auth/session').then(r=>r.json());if(session.user?.id)localStorage.setItem(`orbit.match-fields.confirmed:${session.user.id}`,'1');});
  await page.goto(`${origin}/app/profile?nsfx=used&lang=ja`);
  const entry=page.locator('[data-ns-avatar-entry]:visible').first();await entry.waitFor({state:'visible'});
  const faces=page.locator(width>=1024?'.ns-d .st3-hero .avM.self,.ns-d .st3-r .avM.self,.ns-d .st3-pvc .avM':'.ns-m .mw-kv .avM.self,.ns-m .mw-pvc .avM');
  if(process.env.NS_LIVE_AVATAR){await page.waitForFunction(selector=>{const faces=[...document.querySelectorAll(selector)];return faces.length>=2&&faces.every(el=>el.querySelector('clipPath')?.id==='hc76');},width>=1024?'.ns-d .st3-hero .avM.self,.ns-d .st3-r .avM.self,.ns-d .st3-pvc .avM':'.ns-m .mw-kv .avM.self,.ns-m .mw-pvc .avM');}
  await entry.click();
  const picker=page.locator('[data-ns-avatar-picker]');await picker.waitFor();
  assert.equal(await picker.locator('input[type="file"]').count(),0);
  assert.equal(await picker.locator('.grid [role="radio"]').count(),8);
  assert.equal(await picker.locator('.sw [role="radio"]').count(),8);
  if(process.env.NS_LIVE_AVATAR){await picker.locator('.grid [data-a="1"]').click();await picker.locator('.sw [data-b="2"]').click();const saved=page.waitForResponse(response=>response.url().endsWith('/api/profile')&&response.request().method()==='PUT');await picker.locator('[data-avp-save]').click();await saved;await picker.waitFor({state:'detached'});assert.ok(await faces.count()>=2);for(const face of await faces.all())assert.equal(await face.locator('clipPath').getAttribute('id'),'hc12');assert.equal(avatarWrites,1);}
  else {await page.keyboard.press('Escape');await picker.waitFor({state:'detached'});}
  avatars.push({width,passed:true,portraits:8,backgrounds:8,liveSelectionVerified:Boolean(process.env.NS_LIVE_AVATAR),interceptedAvatarWrites:avatarWrites});checkpoint();console.log(`Passed avatar ${width}`);await page.unrouteAll({behavior:'ignoreErrors'});await context.close();
 }
 assert.equal(actualWrites,0);
} catch(error){for(const context of browser.contexts())for(const page of context.pages()){await page.screenshot({path:evidence.replace('.json','-failure.png')}).catch(()=>{});writeFileSync(evidence.replace('.json','-failure.txt'),await page.locator('body').innerText().catch(()=>''));}throw error;} finally {checkpoint();console.log('Closing G2b browser');await browser.close();console.log('Closed G2b browser');}
console.log(`${results.length}/${process.env.NS_ONLY_AVATAR?0:8} match cases, ${avatars.length}/2 avatar cases passed; actual profile writes ${actualWrites}`);
