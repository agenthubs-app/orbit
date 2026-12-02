import assert from "node:assert/strict";
import test from "node:test";
import { bundle, errorsOf, launch, open } from "./support/orbit-2026-harness";

test("loading widget example uses the whole desktop skeleton and preserves phone, editor and live content", async t => {
  const code = await bundle(`
    import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
    import {NsHomeWorkspace} from './app/(app)/app/orbit-ns/global/NsMeMenuHomeEditor';
    window.fixtureOn=true;window.params='nsgHome=1&nsgWidgets=loading';
    const card=id=><div className="card" data-ns-card={id}>{id}</div>;
    const main=<><div className="top">Home</div><div data-ns-card="home-kpis">live-kpis</div><div className="grid"><div className="col">{card('home-events')}{card('home-todo')}{card('home-add')}</div><div className="col">{card('home-me')}{card('home-iorbit')}</div></div></>;
    const mobile=<div data-ns-home-key="growNetwork">phone-doors</div>;
    function App(){const [epoch,setEpoch]=useState(0);window.show=(params,on=true)=>{window.params=params;window.fixtureOn=on;setEpoch(n=>n+1)};return <NsHomeWorkspace key={epoch} main={main} mobile={mobile}/>}
    createRoot(document.getElementById('root')).render(<App/>);
  `, {
    "next/navigation$": `export const useSearchParams=()=>new URLSearchParams(window.params);export const useRouter=()=>({replace(){}});export const usePathname=()=>'/app/home';`,
    "use-home-layout$": `export const useHomeLayout=()=>({state:'ready',layout:{revision:1,app:[],web:['pastEvents','today','growNetwork','intro','askOrbit'].map(key=>({key,size:'m',hidden:false}))}});`,
    "HomeWidgets$": `export const HomeWidget=({widget,fixture})=><div data-ns-widget={widget} data-kind={fixture?.kind}/>;export const useHomeWidgetActions=()=>({actions:{},layers:{}});`,
    "NsShell$": `export const NsShell=({main,mobile})=><div className="ns-root"><section data-desktop>{main}</section><section data-phone>{mobile}</section></div>;`,
    "ns-pages-context$": `export const useNsPages=()=>[];`,
    "ns-routes$": `export const nsDesignFixtureOn=()=>window.fixtureOn;`,
    "ns-ui$": `export const I=()=>null;export const useNsText=()=>x=>typeof x==='string'?x:x.ja;`,
    "ns-avatar$": `export const Av=({t})=><span>{t}</span>;`,
    "ns-overlay$": `export const useMobile=()=>false;export const go=fn=>({onClick:fn});export const NsDrawer=()=>null;`,
  });
  const browser = await launch(); t.after(() => browser.close());
  const page = await open(browser, code); t.after(() => page.close());
  await page.locator('[data-desktop] .kpis .kpi').first().waitFor();
  const desktop = page.locator('[data-desktop]');
  assert.equal(await desktop.locator('.kpis .gl-skc').count(), 4);
  assert.equal(await desktop.locator('.kpis .v,.kpis .spark,.kpis .dl,.kpis .note').count(), 0);
  assert.equal(await desktop.locator('.evs .gl-skc').count(), 3);
  assert.equal(await desktop.locator('.split .gl-sk').count(), 3);
  assert.equal(await desktop.locator('.lift .gl-sk').count(), 1);
  assert.equal(await desktop.locator('[data-ns-widget][data-kind="loading"]').count(), 4);
  assert.match(await desktop.innerText(), /名刺をスキャン|次のイベントで誰と話す/);
  assert.equal(await page.locator('[data-phone] [data-ns-home-key="growNetwork"]').innerText(), 'phone-doors');
  assert.equal(await page.locator('[data-phone] [data-ns-widget][data-kind="loading"]').count(), 4);

  await page.evaluate(() => (window as any).show('nsgHome=1&nsgWidgets=notes'));
  await desktop.locator('[data-ns-widget="memo"][data-kind="ready"]').waitFor({ state: "attached" });
  assert.equal(await desktop.locator('.kpis .v').count(), 4);
  assert.equal(await desktop.locator('.evs .evc').count(), 3);

  await page.evaluate(() => (window as any).show('nsgHome=1&nsgWidgets=edit&edit=1'));
  await desktop.locator('.gl-ed .evs .evc').first().waitFor();
  assert.equal(await desktop.locator('.kpis .v').count(), 4);

  await page.evaluate(() => (window as any).show('nsgHome=1&nsgWidgets=loading', false));
  await desktop.locator('[data-ns-card="home-kpis"]').waitFor();
  assert.match(await desktop.innerText(), /live-kpis|home-events/);
  assert.equal(await desktop.locator('[data-ns-widget],.gl-sk,.gl-skc').count(), 0);
  assert.deepEqual(errorsOf(page), []);
});
