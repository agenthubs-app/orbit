import assert from 'node:assert/strict';
import test from 'node:test';
import type { Plugin } from 'esbuild';
import type { Browser } from 'playwright';
import { bundleScenarios, launch, openScenario } from './helpers/ui-harness';

// Exercise the real Screen/model/filter draft. Replace only transport, native shell,
// and shared controls; showcase is covered separately by the native pixel gate.
const fixture = `
import React from 'react';
const router={push(){},setParams(p){window.paramsWrite=p;}};
export const useRouter=()=>router;
export const useLocalSearchParams=()=>window.uiFixture.params??{};
export const useOrbitAuthSession=()=>({actorId:'test',user:{name:'Test'}});
export const useOrbitApiBaseUrl=()=>({baseUrl:'https://orbit.test'});
export const useNsSelfAvatar=()=>null;
export const useRelationshipInboxBadgeCount=()=>0;
const old={emoji:'',eventId:'ended',href:'/events/ended',startsAt:'2026-10-01T00:00:00Z',title:'Ended card',venue:'Tokyo'};
const disc={all:[],past:[old],pastTotal:3,total:0,community:[],planFit:[],planFitTotal:0,popularityFallback:false};
const journey={discover:async()=>({ok:true,data:disc}),search:async()=>({ok:false})};
export const useJourneyApi=()=>journey;
export const useEventsApi=()=>({});export const newIdempotencyKey=()=>'';
export const coverUri=()=>null;
export const useApiResource=(path)=>({kind:'success',data:path.includes('/discover')?(path.includes('period=past')?{...disc,all:[old],total:3}:disc):{items:[],range:path.includes('range=past')?'past':'upcoming',upcomingCount:0},refresh(){}});
export const NsEventsView=p=><><h1>{p.listTitle}</h1><output data-testid='count'>{p.filterCount}</output><output data-testid='period'>{p.period}</output>{['upcoming','past','all'].map(k=><button key={k} onClick={()=>p.onPeriod?.(k)}>{k} tab</button>)}<button onClick={p.onFilter}>Filter</button>{p.cards.map(c=><article key={c.id}>{c.title}</article>)}{p.sheet}</>;
// D4 画板 39：一件もない時は空状態（期間タブなし）。
export const NsEventsEmptyState=p=><><section data-testid='empty-state'>{p.empty?.title}</section><output data-testid='count'>{p.filterCount}</output><button onClick={p.onFilter}>Filter</button>{p.sheet}</>;
export const NsSheet=({visible,children,footer})=>visible?<section role='dialog'>{children}{footer}</section>:null;
export const NsChoiceGroup=({label,children})=><fieldset><legend>{label}</legend>{children}</fieldset>;
export const NsChip=({testID,label,selected,onPress})=><button data-testid={testID} aria-pressed={selected} onClick={onPress}>{label}</button>;
export const NsButton=({testID,label,onPress})=><button data-testid={testID} onClick={onPress}>{label}</button>;
`;
const boundary:Plugin={name:'events-screen-boundaries',setup(b){
 b.onResolve({filter:/^expo-router$|\/(ApiBaseUrlProvider|AuthSessionProvider|self-avatar|useRelationshipInboxBadgeCount|useApiResource|event-cover|events-api|journey-api|NsEventsView|NsEventsEmptyState|controls)$/},()=>({path:'fixture',namespace:'events-test'}));
 b.onLoad({filter:/.*/,namespace:'events-test'},()=>({contents:fixture,loader:'tsx',resolveDir:process.cwd()}));
}};
let browser:Browser,script:string;
test.before(async()=>{
 script=await bundleScenarios(`import React from 'react';import {createRoot} from 'react-dom/client';import {NsEventsScreen} from './src/ns/pages/events/NsEventsScreen';import {OrbitLocaleContext} from './src/i18n/OrbitLocaleContext';import {createTranslator} from './src/i18n/messages';const root=createRoot(document.getElementById('root'));window.mount=()=>root.render(<OrbitLocaleContext.Provider value={{language:'ja',t:createTranslator('ja')}}><NsEventsScreen/></OrbitLocaleContext.Provider>);window.hide=()=>root.render(null);window.mount();`,[boundary]);
 browser=await launch();
});
test.after(async()=>{await browser?.close();});

// 12-02 用户定：无 period = すべて；旧 all 链接继续可用。
for(const [period,title,count] of [[undefined,'すべて','0'],['all','すべて','0'],['upcoming','これから','1'],['past','開催済み','1']] as const){
 test(`real Screen period=${period??'(none)'} opens ${title}`,async t=>{
  const p=await openScenario(browser,script,{params:period?{period}:{}});t.after(()=>p.close());
  // これから は 0 件 → 画板 39 の空状態（期間タブ・区見出しなし）。
  if(period==='upcoming'){await p.getByTestId('empty-state').waitFor();assert.equal(await p.getByRole('heading').count(),0);assert.equal(await p.getByRole('button',{name:/ tab$/u}).count(),0);assert.equal(await p.getByTestId('count').innerText(),count);return;}
  await p.getByRole('heading',{name:title,exact:true}).waitFor();
  assert.equal(await p.getByTestId('count').innerText(),count);
  if(!period||period==='all')assert.equal(await p.locator('article').innerText(),'Ended card');
 });
}
test('all draft keeps its period when another filter changes; explicit upcoming and clear update params and restore from memory',async t=>{
 const p=await openScenario(browser,script,{});t.after(()=>p.close());
 await p.getByRole('button',{name:'Filter',exact:true}).click();
 assert.equal(await p.getByTestId('ns-events-filter-period-upcoming').getAttribute('aria-pressed'),'false');
 await p.getByTestId('ns-events-filter-area-tokyo').click();
 await p.getByTestId('ns-events-filter-apply').click();
 assert.equal(await p.getByRole('heading').innerText(),'すべて');
 assert.equal(await p.evaluate(()=>(window as any).paramsWrite.period),undefined);
 await p.getByRole('button',{name:'Filter',exact:true}).click();
 await p.getByTestId('ns-events-filter-period-upcoming').click();
 await p.getByTestId('ns-events-filter-apply').click();
 await p.getByTestId('empty-state').waitFor();
 assert.equal(await p.evaluate(()=>(window as any).paramsWrite.period),'upcoming');
 await p.evaluate(()=>(window as any).hide());await p.waitForTimeout(30);await p.evaluate(()=>(window as any).mount());
 await p.getByTestId('empty-state').waitFor();
 await p.getByRole('button',{name:'Filter',exact:true}).click();
 await p.getByTestId('ns-events-filter-clear').click();
 await p.getByTestId('ns-events-filter-apply').click();
 await p.getByRole('heading',{name:'すべて',exact:true}).waitFor();
 assert.equal(await p.evaluate(()=>(window as any).paramsWrite.period),undefined);
 assert.equal(await p.getByTestId('count').innerText(),'0');
});


test('front period tabs preserve other filters, write the existing URL and restore the selected state',async t=>{
 const p=await openScenario(browser,script,{params:{areas:'tokyo'}});t.after(()=>p.close());
 assert.equal(await p.getByTestId('period').innerText(),'all');
 await p.getByRole('button',{name:'past tab',exact:true}).click();
 assert.equal(await p.getByTestId('period').innerText(),'past');
 assert.equal(await p.evaluate(()=>(window as any).paramsWrite.period),'past');
 assert.equal(await p.evaluate(()=>(window as any).paramsWrite.areas),'tokyo');
 await p.getByRole('button',{name:'all tab',exact:true}).click();
 assert.equal(await p.getByTestId('period').innerText(),'all');
 assert.equal(await p.evaluate(()=>(window as any).paramsWrite.period),undefined);
 assert.equal(await p.evaluate(()=>(window as any).paramsWrite.areas),'tokyo');
 await p.getByRole('button',{name:'upcoming tab',exact:true}).click();
 assert.equal(await p.evaluate(()=>(window as any).paramsWrite.period),'upcoming');
 await p.evaluate(()=>{ (window as any).uiFixture.params = (window as any).paramsWrite; (window as any).hide(); });await p.waitForTimeout(30);await p.evaluate(()=>(window as any).mount());
 // これから は 0 件：空状態（画板 39）は期間タブを出さない。
 await p.getByTestId('empty-state').waitFor();
 assert.equal(await p.getByTestId('period').count(),0);
});
