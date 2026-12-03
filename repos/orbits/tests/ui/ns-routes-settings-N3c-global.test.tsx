import assert from "node:assert/strict";
import test from "node:test";
import { bundle, errorsOf, launch, open } from "./support/orbit-2026-harness";

test("new-style useToast shares one stack, pauses, dismisses by provider and disarms the unmounted owner", async t => {
  const code = await bundle(`
    import React, { useState } from "react";
    import { createRoot } from "react-dom/client";
    import { ToastProvider, useToast } from "./app/(app)/app/orbit-2026/ui/Toast";
    import { NsPagesProvider } from "./app/(app)/app/orbit-ns/ns-pages-context";
    import { NsGlobalStateHost } from "./app/(app)/app/orbit-ns/global/NsGlobalStateHost";
    function Owner() { const toast=useToast(); window.show=toast; return null; }
    function Other() { const toast=useToast(); window.other=toast; return null; }
    function App() {
      const [owner,setOwner]=useState(true); window.removeOwner=()=>setOwner(false);
      const [epoch,setEpoch]=useState(0);window.remountHost=()=>setEpoch(n=>n+1);
      const [account,setAccount]=useState("account-a");window.changeAccount=()=>setAccount("account-b");
      return <NsPagesProvider pages={["search"]}><NsGlobalStateHost key={epoch} enableToasts accountId={account}>
        <div className="ns-root"><div className="m3 ns-d"/><div className="m3 mw ns-m" style={{display:"none"}}/></div>
        <ToastProvider>{owner?<Owner/>:null}</ToastProvider><ToastProvider><Other/></ToastProvider>
      </NsGlobalStateHost></NsPagesProvider>;
    }
    window.undone=0;createRoot(document.getElementById("root")).render(<App/>);
  `, {
    "next/navigation$": `export const usePathname=()=>"/app/home"; export const useSearchParams=()=>new URLSearchParams();`,
    "ns-ui$": `export const I=({n})=><svg data-icon={n}/>; export const useNsText=()=>x=>typeof x==="string"?x:x.ja; export const NsRoot=()=>null;`,
    "ns-overlay$": `export const useMobile=()=>false;export const go=fn=>({role:"button",tabIndex:0,onClick:fn,onKeyDown:e=>{if(e.key==="Enter")fn()}});`,
    "NsGlobalFixtureBackdrop$": `export const NsGlobalFixtureBackdrop=()=>null;`,
  });
  const browser = await launch();t.after(()=>browser.close());
  const page = await open(browser,code);t.after(async()=>{assert.deepEqual(errorsOf(page),[]);await page.close();});
  await page.waitForFunction(()=>Boolean((window as any).show));
  await page.clock.install();
  await page.evaluate("window.__name=(fn)=>fn");
  await page.evaluate(()=>{const w=window as any;w.show.error("persistent");w.show.success("undo",{keep:true,undo:()=>w.undone++});w.other.info("other");});
  assert.equal(await page.locator(".gl-tsts").count(),1);
  assert.equal(await page.locator(".gl-tsts > .tst").count(),3);
  assert.equal(await page.locator("[data-kind]").count(),0,"legacy renderer must not duplicate the stack");
  await page.evaluate(()=>(window as any).other.dismiss());
  assert.equal(await page.locator(".gl-tsts > .tst").count(),2);
  await page.evaluate(()=>(window as any).removeOwner());
  await page.waitForTimeout(1);
  assert.equal(await page.locator(".gl-tsts .ta2").count(),0,"owner callbacks die with their owner");
  await page.locator(".gl-tx").first().click();
  await page.evaluate(()=>(window as any).other.success("passing"));
  await page.locator(".gl-tsts .tst").last().hover();
  await page.clock.runFor(6000);
  assert.match(await page.locator(".gl-tsts").innerText(),/passing/);
  await page.mouse.move(1000,100);
  await page.clock.runFor(5100);
  assert.doesNotMatch(await page.locator(".gl-tsts").innerText(),/passing/);
  await page.evaluate(() => {
    const detail={input:{message:"cross-route",keep:true},handled:false};window.dispatchEvent(new CustomEvent("orbit-2026:shell-toast",{detail}));
    (window as any).other.success("remaining-time");
  });
  await page.mouse.move(1000,100);await page.clock.runFor(2000);
  await page.evaluate(()=>(window as any).remountHost());
  await page.waitForTimeout(1);
  assert.match(await page.locator(".gl-tsts").innerText(),/cross-route/);
  await page.clock.runFor(3100);
  assert.doesNotMatch(await page.locator(".gl-tsts").innerText(),/remaining-time/,"a route remount must not reset the five-second countdown");
  await page.evaluate(()=>(window as any).changeAccount());await page.waitForTimeout(1);
  assert.equal(await page.locator(".gl-tsts").count(),0,"toast contents cannot cross accounts");

});

test("home edit uses the real layout hook: remove/undo, keyboard reorder, all-key PUT and conflict draft", async t => {
  const code = await bundle(`
    import React from "react";import {createRoot} from "react-dom/client";
    import {NsHomeWorkspace} from "./app/(app)/app/orbit-ns/global/NsMeMenuHomeEditor";
    import {homeLayoutSchema,DEFAULT_HOME_LAYOUT} from "./shared/api-schema/home-layout";
    let layout=homeLayoutSchema.parse({...DEFAULT_HOME_LAYOUT,schemaVersion:2,web:[...['pastEvents','today','growNetwork','intro','askOrbit'].map(key=>({key,size:'m',hidden:false})),...['pending','week','memo','nextAction'].map(key=>({key,size:'m',hidden:true}))]});window.requests=[];window.conflict=false;window.failRead=true;window.readFailed=false;
    window.fetch=async (url,init={})=>{
      if(init.method!=='PUT'&&window.failRead){window.readFailed=true;return {ok:false,status:503,json:async()=>({success:false})};}
      if(init.method==='PUT'){
        const body=JSON.parse(init.body);window.requests.push(body);
        if(window.conflict)return {ok:false,status:409,json:async()=>({error:{context:{currentLayout:JSON.stringify({...layout,revision:8})}}})};
        layout={...body,revision:layout.revision+1,webCustomizedAt:'2026-12-02T00:00:00Z'};
      }
      return {ok:true,status:200,json:async()=>({success:true,data:layout})};
    };
    const card=(id,label)=><div className="card" data-ns-card={id}><div className="ch"><b>{label}</b></div><div>Actual saved content</div></div>;
    const main=<><div className="top"><h2>Home</h2><span className="btn3">Edit</span></div><div className="card kpis" data-ns-card="home-kpis">Fixed KPI</div><div className="grid"><div className="col">{card('home-events','Events')}{card('home-todo','Today')}{card('home-add','Grow')}</div><div className="col">{card('home-me','Intro')}{card('home-iorbit','Ask')}</div></div></>;
    createRoot(document.getElementById('root')).render(<NsHomeWorkspace main={main} mobile={<>{["today","pastEvents","askOrbit","intro","growNetwork"].map(key=><div data-ns-home-key={key} key={key}>{key}</div>)}</>}/>);
  `, {
    "next/navigation$": `export const useSearchParams=()=>new URLSearchParams();export const useRouter=()=>({replace:()=>{},push:()=>{}});export const usePathname=()=>"/app/home";`,
    "NsShell$": `export const NsShell=({main,mobile})=><div className="ns-root"><div className="m3 ns-d">{main}</div><div data-test-mobile>{mobile}</div></div>;`,
    "ns-pages-context$": `export const useNsPages=()=>[];`,
    "ns-ui$": `export const I=({n})=><svg data-icon={n}/>;export const useNsText=()=>x=>typeof x==="string"?x:x.ja;`,
    "ns-overlay$": `export const useMobile=()=>false;export const go=(fn,disabled)=>({role:"button",tabIndex:disabled?-1:0,onClick:disabled?undefined:fn,onKeyDown:e=>{if(!disabled&&e.key==="Enter")fn()}});export const NsDrawer=({children,onClose})=><div role="dialog">{children}<button onClick={onClose}>close</button></div>;`,
    "shell-toast-bridge$": `export const showShellToast=input=>{window.undo=input.undo;return true};`,
    "NsGlobalFixtureBackdrop$": `export const NsGlobalFixtureBackdrop=()=>null;`,
  });
  const browser=await launch();t.after(()=>browser.close());const page=await open(browser,code);
  t.after(async()=>{assert.deepEqual(errorsOf(page),[]);await page.close();});
  await page.waitForFunction(()=>(window as any).readFailed);
  await page.locator('.top [role="button"]').click();
  await page.locator('.ns-d [role="alert"]').waitFor();
  assert.equal(await page.locator('.ns-d .gl-ed').count(),0,'a failed read must not create a default edit draft');
  await page.evaluate(()=>(window as any).failRead=false);
  await page.locator('.ns-d [role="alert"] .btn3.p').click();
  await page.locator('.ns-d [data-ns-home-widget="intro"]').waitFor();
  await page.locator('.top .btn3:not(.p)').click();
  for (const title of ['判断待ち', '今週の予定', '最近のメモ', '次の一手']) {
    const entry = page.locator('[role="dialog"] .gl-w').filter({ hasText: title });
    assert.equal(await entry.locator('[aria-disabled="true"]').count(), 0, `${title} can be added`);
    await entry.locator('.btn3').click();
    await entry.locator('.gl-done').waitFor();
  }
  await page.getByRole('button', { name: 'close', exact: true }).click();
  assert.equal(await page.locator('.ns-d [data-ns-widget]').count(), 4);
  await page.locator('.ns-d [data-ns-home-widget="intro"] .ib3').click();
  assert.equal(await page.locator('.ns-d [data-ns-home-widget="intro"]').count(),0);
  await page.evaluate(()=>(window as any).undo());
  await page.locator('.ns-d [data-ns-home-widget="intro"]').waitFor();
  const before=await page.locator('.ns-d [data-ns-home-widget]').evaluateAll(els=>els.map(el=>el.getAttribute('data-ns-home-widget')));
  await page.locator('.ns-d [data-ns-home-widget="intro"] svg[role="button"]').press('ArrowUp');
  const after=await page.locator('.ns-d [data-ns-home-widget]').evaluateAll(els=>els.map(el=>el.getAttribute('data-ns-home-widget')));
  assert.notDeepEqual(after,before);
  await page.locator('.ns-d [data-ns-home-widget="intro"] .ib3').click();
  await page.locator('.top .p').click();
  await page.waitForFunction(()=>(window as any).requests.length===1);
  const saved=await page.evaluate(()=>(window as any).requests[0]);
  assert.equal(saved.expectedRevision,0);assert.equal(saved.schemaVersion,2);
  assert.deepEqual(saved.web.filter((slot:any)=>!slot.hidden).slice(-4).map((slot:any)=>slot.key),["pending","week","memo","nextAction"]);
  assert.equal(saved.web.length,15);assert.ok(saved.web.every((slot:any)=>typeof slot.hidden==='boolean'));
  assert.equal(saved.web.find((slot:any)=>slot.key==='intro').hidden,true);
  assert.equal(await page.locator('[data-ns-card="home-me"]').count(),0,"normal Home reads saved visibility");
  const phoneOrder=await page.locator('[data-test-mobile] [data-ns-home-key]').evaluateAll(els=>els.map(el=>el.getAttribute('data-ns-home-key')));
  assert.deepEqual(phoneOrder,saved.web.filter((slot:any)=>!slot.hidden&&["today","pastEvents","askOrbit","intro","growNetwork"].includes(slot.key)).map((slot:any)=>slot.key),"phone also consumes the saved web order");
  await page.locator('.top [role="button"]').click();
  await page.evaluate(()=>(window as any).conflict=true);
  await page.locator('.top .p').click();
  await page.locator('.ns-d .prog[role="alert"]').waitFor();
  assert.ok(await page.locator('.ns-d [data-ns-home-widget]').count()>0,"conflict keeps the editor open");
  await page.locator('.top .p').click();
  const last=await page.evaluate(()=>(window as any).requests.at(-1));assert.equal(last.expectedRevision,8);
});

test("the actual not-found boundary preserves its fallback with the switch off and claims only an app route", async t => {
  const code = await bundle(`
    import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
    import {NsAppNotFound} from './app/(app)/app/orbit-ns/global/NsAppNotFound';
    import {NsPagesProvider} from './app/(app)/app/orbit-ns/ns-pages-context';
    function App(){const [pages,setPages]=useState([]);window.toggle=()=>setPages(['search']);
      return <NsPagesProvider pages={pages}><NsAppNotFound fallback={<div id="legacy">legacy</div>}/></NsPagesProvider>}
    createRoot(document.getElementById('root')).render(<App/>);
  `, {
    "next/navigation$": `export const usePathname=()=>'/app/unknown';export const useParams=()=>({missing:['unknown']});export const useRouter=()=>({push:()=>{}});`,
    "NsShell$": `export const NsShell=({noActiveNav,main})=><div id="new-shell" data-inactive={String(noActiveNav)}>{main}</div>;`,
    "ns-ui$": `export const I=()=>null;export const useNsText=()=>x=>typeof x==='string'?x:x.ja;`,
    "ns-overlay$": `export const go=fn=>({role:'button',onClick:fn});`,
  });
  const browser=await launch();t.after(()=>browser.close());const page=await open(browser,code);t.after(async()=>{assert.deepEqual(errorsOf(page),[]);await page.close();});
  await page.locator('#legacy').waitFor();assert.equal(await page.locator('#new-shell').count(),0);
  await page.evaluate(()=>(window as any).toggle());await page.locator('#new-shell').waitFor();
  assert.equal(await page.locator('#legacy').count(),0);assert.equal(await page.locator('#new-shell').getAttribute('data-inactive'),'true');
});
