import assert from "node:assert/strict";
import test from "node:test";
import { bundle, errorsOf, launch, open } from "./support/orbit-2026-harness";

test("four live widgets isolate failed reads, retry, expose native decisions and task completion, and keep fallback empty distinct", async t => {
  const code = await bundle(`
    import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
    import {HomeWidget} from './app/(app)/app/orbit-ns/home/HomeWidgets';
    import {clearHomeResources} from './app/(app)/app/orbit-2026/home/use-home-resource';
    const keys=['pending','week','memo','nextAction'];let phase='failure';window.reads=[];window.actions=[];
    const now=new Date(),future=new Date(now);future.setHours(now.getHours()+1);
    const sources=Object.fromEntries(['task_suggestion','agent_action','plan_pending','entity_draft','contact_draft','completion_question','agent_signal','plan_today_chance','relationship_task','task'].map(k=>[k,'ok']));
    const todo=()=>({date:'2026-12-02',timeZone:'Asia/Tokyo',asOf:now.toISOString(),counts:{decisions:phase==='empty'?0:5,nextMoves:phase==='empty'?0:3,followups:0,overdue:0},countsCapped:{decisions:false,nextMoves:false},decisions:{items:phase==='empty'?[]:[{key:'task_suggestion:s1',source:'task_suggestion',sourceId:'s1',titlePreview:'Decision',reasonPreview:'Reason',createdAt:now.toISOString(),actions:['accept','dismiss']}],next:{}},nextMoves:{items:phase==='empty'?[]:[{key:'task:t1',source:'task',sourceId:'t1',titlePreview:'Next',createdAt:now.toISOString(),draftAvailable:false,taskId:'t1'}],next:{}},followups:{items:[],next:{}},sources});
    window.fetch=async(path)=>{window.reads.push(path);const fail=phase==='failure';let data;
      if(path.startsWith('/api/todo/page'))data=todo();
      else if(path.startsWith('/api/schedule-items'))data={scheduleItems:phase==='empty'?[]:[{id:'s1',sourceId:'s1',title:'Meeting',kind:'meeting',state:'upcoming',startsAt:future.toISOString(),endsAt:new Date(future.getTime()+3600000).toISOString()}]};
      else if(path.startsWith('/api/notes'))data={total:phase==='empty'?0:8,notes:phase==='empty'?[]:[{id:'n1',title:'',body:'Body first line\\nSecond line',updatedAt:now.toISOString(),contactIds:[],eventIds:[],mentions:[],usedForPlan:true}]};
      else if(path==='/api/profile')data={completeness:{card:{items:[{key:'seeking',done:false}]}}};
      else if(path.startsWith('/api/events/mine'))data={range:'upcoming',items:[],upcomingCount:0};
      else if(path==='/api/contacts/summary')data={total:0,sources:{},statuses:{},values:{},tags:[],hasMoreTags:false,asOf:now.toISOString(),addedThisMonth:0,addedByMonth:{},sourceChips:{}};
      else throw Error('Unexpected read '+path);
      return {ok:!fail,json:async()=>({success:!fail,data})};};
    window.recover=()=>phase='ready';const actions={async decide(page,key,action){window.actions.push([key,action])},draft(m){window.actions.push(['draft',m.key])},async complete(m){window.actions.push(['done',m.taskId])}};
    function App(){const [epoch,setEpoch]=useState(0);window.phase=(p)=>{phase=p;clearHomeResources();setEpoch(n=>n+1)};
      return <div key={epoch}>{keys.map(widget=><section key={widget} data-case={widget}><HomeWidget widget={widget} mobile={false} actions={actions}/></section>)}</div>;
    }createRoot(document.getElementById('root')).render(<App/>);
  `, {
    "next/navigation$": `export const useRouter=()=>({push:href=>window.actions.push(['nav',href])});export const usePathname=()=>'/app/home';`,
    "next/link$": `export default ({children,href,prefetch,...p})=><a href={href} {...p}>{children}</a>;`,
    "orbit-language-context$": `export const useOrbitLanguage=()=>({language:'ja'});`,
    "ns-ui$": `export const I=({n})=><svg data-icon={n}/>;export const useNsText=()=>(v,p)=>{let x=typeof v==='string'?v:v.t?v.t.ja:v.ja;for(const [k,y] of Object.entries(p??v.p??{}))x=x.replaceAll('{'+k+'}',String(y));return x;};`,
    "ns-avatar$": `export const Av=({t})=><span>{t}</span>;`,
    "todo-overlays$": `export const draftLayers=()=>({});`,
  });
  const browser = await launch(); t.after(() => browser.close()); const page = await open(browser, code); t.after(() => page.close());
  await page.waitForFunction(() => document.querySelectorAll('[role="alert"]').length === 4);
  for (const key of ["pending", "week", "memo", "nextAction"]) assert.match(await page.locator(`[data-case="${key}"]`).innerText(), /再試行/);
  // Retry one domain while the other failed cards remain in place.
  await page.evaluate(() => { (window as any).recover(); });
  await page.locator('[data-case="pending"] [role="alert"] .btn3').click();
  await page.getByText("Decision", { exact: true }).waitFor();
  assert.equal(await page.locator('[data-case="week"] [role="alert"]').count(), 1);
  await page.locator('[data-case="week"] [role="alert"] .btn3').click();
  await page.locator('[data-case="memo"] [role="alert"] .btn3').click();
  await page.getByText("Decision", { exact: true }).waitFor();
  await page.getByText("Meeting", { exact: true }).waitFor();
  await page.getByText("Body first line", { exact: true }).waitFor();
  await page.locator('[data-case="pending"] .btn3.p').click();
  await page.locator('[data-case="nextAction"] .btnP').click();
  await page.locator('[data-case="nextAction"] .btnS').last().click();
  assert.deepEqual(await page.evaluate(() => (window as any).actions), [["task_suggestion:s1", "accept"], ["draft", "task:t1"], ["done", "t1"]]);
  await page.evaluate(() => (window as any).phase("empty"));
  await page.getByText("プロフィールの「求めていること」を書く", { exact: true }).waitFor();
  assert.equal(await page.locator('[data-case="nextAction"] .btnS').count(), 1);
  assert.equal(await page.locator('a').count(), 0);
  assert.match(await page.locator('[data-case="memo"]').innerText(), /メモはまだありません/);
  assert.deepEqual(errorsOf(page), []);
});

test("saved optional widgets follow base cards at the end of the desktop right column and phone", async t => {
  const code = await bundle(`
    import React from 'react';import {createRoot} from 'react-dom/client';
    import {NsHomeWorkspace} from './app/(app)/app/orbit-ns/global/NsMeMenuHomeEditor';
    const card=id=><div className="card" data-ns-card={id}>{id}</div>;
    const main=<><div className="top">Home</div><div className="grid"><div className="col">{card('home-events')}{card('home-todo')}{card('home-add')}</div><div className="col">{card('home-me')}{card('home-iorbit')}</div></div></>;
    const mobile=<>{['today','pastEvents','askOrbit','intro','growNetwork'].map(key=><div key={key} data-ns-home-key={key}>{key}</div>)}</>;
    createRoot(document.getElementById('root')).render(<NsHomeWorkspace main={main} mobile={mobile}/>);
  `, {
    "next/navigation$": `export const useSearchParams=()=>new URLSearchParams();export const useRouter=()=>({replace(){}});export const usePathname=()=>'/app/home';`,
    "use-home-layout$": `export const useHomeLayout=()=>({state:'ready',layout:{revision:1,webCustomizedAt:'2026-12-02T00:00:00Z',app:[],web:['week','pastEvents','pending','today','growNetwork','memo','intro','nextAction','askOrbit'].map(key=>({key,size:'m',hidden:false}))}});`,
    "HomeWidgets$": `export const HomeWidget=({widget})=><div data-ns-widget={widget}>{widget}</div>;export const useHomeWidgetActions=()=>({actions:{},layers:{}});`,
    "NsShell$": `export const NsShell=({main,mobile})=><div className="ns-root"><section data-desktop>{main}</section><section data-phone>{mobile}</section></div>;`,
    "ns-pages-context$": `export const useNsPages=()=>[];`,
    "ns-ui$": `export const I=()=>null;export const useNsText=()=>x=>typeof x==='string'?x:x.ja;`,
    "ns-overlay$": `export const useMobile=()=>false;export const go=fn=>({onClick:fn});export const NsDrawer=()=>null;`,
    "NsGlobalFixtureBackdrop$": `export const NsGlobalFixtureBackdrop=()=>null;`,
  });
  const browser = await launch(); t.after(() => browser.close());
  const page = await open(browser, code); t.after(() => page.close());
  await page.locator('[data-desktop] [data-ns-widget="nextAction"]').waitFor();
  const desktop = await page.locator('[data-desktop] .grid > .col').evaluateAll(cols => cols.map(col => [...col.querySelectorAll('[data-ns-card],[data-ns-widget]')].map(el => el.getAttribute('data-ns-card') ?? el.getAttribute('data-ns-widget'))));
  assert.deepEqual(desktop, [['home-events', 'home-todo', 'home-add'], ['home-me', 'home-iorbit', 'week', 'pending', 'memo', 'nextAction']]);
  const phone = await page.locator('[data-phone] [data-ns-home-key],[data-phone] [data-ns-widget]').evaluateAll(els => els.map(el => el.getAttribute('data-ns-home-key') ?? el.getAttribute('data-ns-widget')));
  assert.deepEqual(phone, ['pastEvents', 'today', 'growNetwork', 'intro', 'askOrbit', 'week', 'pending', 'memo', 'nextAction']);
  assert.deepEqual(errorsOf(page), []);
});
