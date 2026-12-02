import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import type { Browser, Page } from "playwright";
import { bundle, errorsOf, launch, open } from "./support/orbit-2026-harness";

let browser: Browser;
let code: Awaited<ReturnType<typeof bundle>>;
test.before(async () => {
 code = await bundle(`
  import {useState} from 'react';
  import {createRoot} from 'react-dom/client';
  import {useNsCommandPalette} from './app/(app)/app/orbit-ns/global/NsCommandPalette';
  const memory={};
  Object.defineProperty(window,'localStorage',{value:{getItem:k=>memory[k]??null,setItem:(k,v)=>memory[k]=String(v),removeItem:k=>delete memory[k]}});
  window.calls=[]; window.searches=[]; window.fail=true;
  window.fetch=async url=>{
   const p=new URL(url,'http://test').searchParams,q=p.get('q')??'';window.searches.push(p.toString());
   if(q==='pending')return new Promise(()=>{});
   if((q==='failed'&&window.fail)||q==='limited')return new Response('{}',{status:q==='limited'?429:500});
   const empty={total:0,items:[]};
   const data={query:q,types:['people','events','conversations'],people:empty,events:empty,conversations:empty,semantic:{available:true,enabled:false},searchedPeople:286,examples:['投資家','製造業の決裁者'],suggestions:[],alternatives:[]};
   if(q&&q!=='empty')data.events={total:1,items:[{eventId:'e',title:'Event only',emoji:'',startsAt:'2026-12-01',note:'Tokyo',highlights:[],href:'/app/events/e'}]};
   if(q==='people'||q==='semantic'){
    data.people={total:23,items:[{contactId:'p',name:'Person',initial:'P',org:'Company',role:'Partner',reason:q==='semantic'?'Role matches':undefined,status:'in_progress',highlights:[],href:'/app/contacts/p'}]};
    data.conversations={total:1,items:[{id:'c',kind:'iorbit',title:'Conversation',subtitle:'Wednesday',highlights:[],href:'/app/agent'}]};
    data.semantic.enabled=q==='semantic';
   }
   return new Response(JSON.stringify({success:true,data}));
  };
  function App(){const [shown,setShown]=useState(false);const layers=useNsCommandPalette(shown,()=>setShown(false));return <><button onClick={()=>setShown(true)}>Open search</button>{layers.desktop??layers.mobilePage?.body}</>;}
  createRoot(document.getElementById('root')).render(<App/>);
 `, {
  'next/navigation$': `export const usePathname=()=>'/app/contacts';export const useRouter=()=>({push:href=>window.calls.push({href})});`,
  'orbit-language-context$': `export const useOrbitLanguage=()=>({language:window.testLanguage??'ja'});`,
  'orbit-ask-context$': `export const useOrbitAsk=()=>({prefill:(text,context)=>window.calls.push({text,context})});`,
  'ns-ui$': `import {nsText} from './app/(app)/app/orbit-ns/ns-text';export const useNsText=()=>(v,p)=>nsText(v,window.testLanguage??'ja',p);export const I=({n})=><svg data-icon={n}/>;`,
  'ns-avatar$': `export const Av=({t})=><span>{t}</span>;`,
  'ns-overlay$': `export const useMobile=()=>window.innerWidth<720;export const go=fn=>({role:'button',tabIndex:0,onClick:fn,onKeyDown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn();}}});export const J=({n})=><svg data-icon={n}/>;`,
  'NsSearchBackdrop$': `export const NsSearchBackdrop=()=>null;`,
 });
 browser=await launch();
});
test.after(async()=>{await browser?.close();});

async function palette(t: {after:(fn:()=>Promise<void>)=>void}, width=1440, recent: string[]=[], language='ja'):Promise<Page>{
 const page=await open(browser,code,{width});
 page.setDefaultTimeout(4000);
 t.after(async()=>{const errors=errorsOf(page);await page.close();assert.deepEqual(errors,[]);});
 await page.evaluate(({recent,language})=>{localStorage.setItem('orbit.search.recent',JSON.stringify(recent));(window as any).testLanguage=language;},{recent,language});
 await page.getByText('Open search',{exact:true}).click();
 await page.getByRole('combobox').waitFor();
 return page;
}

for(const width of [1440,390]){
 test(`${width}: first open has only the input; recent history is capped at five and clears`,async t=>{
  const page=await palette(t,width);
  await page.waitForTimeout(100);
  assert.equal(await page.getByRole('option').count(),0);
  assert.equal(await page.locator('.gl-res,.mw-list,.gl-ftr,.gl-kb,.mw-tabs').count(),0);
  await page.keyboard.press('Escape');
  await page.evaluate(()=>localStorage.setItem('orbit.search.recent',JSON.stringify(['a','b','c','d','e','hidden'])));
  await page.getByText('Open search',{exact:true}).click();
  await page.getByRole('option').nth(4).waitFor();
  assert.equal(await page.getByRole('option').count(),5);
  await page.getByRole('button',{name:'消去',exact:true}).click();
  assert.equal(await page.locator('.gl-res,.mw-list').count(),0);
  assert.equal(await page.getByRole('option').count(),0);
  assert.equal(await page.locator('.gl-res,.mw-list').count(),0);
 });
 test(`${width}: event-only results remain results; Tab cannot select hidden filters; Enter navigates`,async t=>{
  const page=await palette(t,width);
  await page.getByRole('combobox').fill('event');
  await page.getByRole('option',{name:/Event only/}).waitFor();
  assert.equal(await page.getByRole('option').count(),2);
  assert.equal(await page.locator('.gl-sem,.gl-ftr,.gl-kb,.mw-tabs').count(),0);
  await page.keyboard.press('Tab');
  await page.getByRole('combobox').focus();
  await page.keyboard.press('Enter');
  assert.deepEqual(await page.evaluate(()=>(window as any).calls),[{href:'/app/events/e'}]);
  assert.ok((await page.evaluate(()=>(window as any).searches as string[])).every(v=>!v.includes('types=')));
 });
 test(`${width}: result groups stay compact; semantic reasons use the same rows and preference`,async t=>{
  const page=await palette(t,width);
  await page.getByRole('combobox').fill('people');
  await page.getByRole('option',{name:/Person/}).waitFor();
  assert.equal(await page.getByRole('option').count(),4);
  for(const label of ['人','イベント','会話'])await page.getByText(label,{exact:true}).waitFor();
  await page.getByText('推進中',{exact:true}).waitFor();
  await page.getByRole('combobox').fill('semantic');
  await page.getByText('Role matches',{exact:true}).waitFor();
  assert.equal(await page.locator('.gl-sem,.gl-ftr,.gl-kb,.mw-tabs,.mw-note').count(),0);
  assert.ok((await page.evaluate(()=>(window as any).searches as string[])).some(v=>v.includes('q=semantic')&&v.includes('semantic=1')));
  await page.keyboard.press('Escape');
  await page.evaluate(()=>localStorage.setItem('orbit.search.semantic','off'));
  await page.getByText('Open search',{exact:true}).click();
  await page.getByRole('combobox').fill('people');
  await page.waitForFunction(()=>(window as any).searches.some((v:string)=>v.includes('q=people')&&v.includes('semantic=0')));
 });
 test(`${width}: no results offers only iOrbit and Enter hands off the query without sending`,async t=>{
  const page=await palette(t,width);
  await page.getByRole('combobox').fill('empty');
  await page.getByText('「empty」に一致する結果はありません',{exact:true}).waitFor();
  assert.equal(await page.getByRole('option').count(),1);
  await page.keyboard.press('Enter');
  const calls=await page.evaluate(()=>(window as any).calls);
  assert.equal(calls.length,1);assert.equal(calls[0].text,'empty');assert.ok(calls[0].context);
 });
 test(`${width}: pending has three skeleton rows; failure retries and iOrbit stays available`,async t=>{
  const page=await palette(t,width);
  await page.getByRole('combobox').fill('pending');
  await page.locator('.gl-bone,.mw-sk').nth(2).waitFor({state:'attached'});
  assert.equal(await page.locator('.gl-bone,.mw-sk').count(),3);
  assert.equal(await page.getByRole('option').count(),1);
  await page.getByRole('combobox').fill('failed');
  await page.getByRole('button',{name:'再試行',exact:true}).waitFor();
  assert.equal(await page.getByRole('option').count(),1);
  await page.evaluate(()=>(window as any).fail=false);
  await page.getByRole('button',{name:'再試行',exact:true}).click();
  await page.getByRole('option',{name:/Event only/}).waitFor();
  await page.getByRole('combobox').fill('limited');
  await page.getByRole('button',{name:'再試行',exact:true}).waitFor();
  await page.getByRole('option',{name:/iOrbit/}).click();
  assert.equal(await page.evaluate(()=>(window as any).calls[0].text),'limited');
 });
}

test('desktop keyboard reaches retry and clear; Escape restores the opener',async t=>{
 const page=await palette(t,1440,['recent']);
 await page.keyboard.press('Shift+Tab');
 assert.equal(await page.evaluate(()=>document.activeElement?.textContent),'消去');
 await page.keyboard.press('Enter');
 await page.getByRole('combobox').fill('failed');
 await page.getByRole('button',{name:'再試行',exact:true}).waitFor();
 await page.getByRole('combobox').focus();
 await page.keyboard.press('Shift+Tab');
 assert.equal(await page.evaluate(()=>document.activeElement?.textContent),'再試行');
 await page.keyboard.press('Escape');
 await page.waitForFunction(()=>document.activeElement?.textContent==='Open search');
});

test('minimal empty copy uses the active Chinese and English dictionaries',async t=>{
 for(const [language,text] of [['zh','没有与「empty」匹配的结果'],['en','No results match “empty”']]){
  const page=await palette(t,1440,[],language);
  await page.getByRole('combobox').fill('empty');await page.getByText(text,{exact:true}).waitFor();
 }
});

// Include the shipped kit: the generic .ph page header must not style search text.
test('search text and native caret share the design centre in every locale and theme',async t=>{
 const css=['kit/tokens.css','kit/ui.css','kit/ns.css','kit/ns-mobile.css','frame.css','product.css'].map(p=>readFileSync(`app/(app)/app/orbit-ns/${p}`,'utf8')).join('\n');
 for(const width of [1440,390])for(const language of ['ja','zh','en'])for(const theme of ['light','dark']){
  const page=await palette(t,width,[],language);
  await page.evaluate(css=>{const style=document.createElement("style");style.textContent=css;document.head.append(style);},css);
  await page.evaluate(({width,theme})=>{document.documentElement.dataset.theme=theme;const root=document.getElementById('root')!;root.className='ns-root ns-x-global ns-x-mwg';const surface=document.createElement('div');surface.className=width===390?'m3 mw':'m3';while(root.firstChild)surface.append(root.firstChild);root.append(surface);},{width,theme});
  const input=page.getByRole('combobox');
  for(const text of ['',language==='en'?'People':'人']){
   await input.fill(text);
   const metrics=await input.evaluate(el=>{const rect=el.getBoundingClientRect(),q=el.closest('.q')!,bar=q.closest('.gl-qbar,.mwg-qb')!,b=bar.getBoundingClientRect(),box=q.getBoundingClientRect(),style=getComputedStyle(el);return {delta:rect.y+rect.height/2-b.y-b.height/2,qDelta:box.y+box.height/2-b.y-b.height/2,barHeight:b.height,lineHeight:style.lineHeight,padding:style.padding};});
   assert.ok(Math.abs(metrics.delta)<=0.5,`${width}/${language}/${theme}/${text}: ${JSON.stringify(metrics)}`);
   assert.ok(Math.abs(metrics.qDelta)<=0.5);
   assert.equal(metrics.barHeight,width===1440?56:52);
   if(width===1440)assert.equal(metrics.lineHeight,'24px');
  }
 }
});
