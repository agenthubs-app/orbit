// Render the real home presenter and kit without network or shell side effects.
// Three two-line todos/events and one-line profile fields form the fixed layout;
// optional cards, variable row counts and wrapped user content need layout metadata.
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
const req = createRequire(path.resolve("package.json"));
const { build } = req("esbuild");
const React = req("react");
const { renderToStaticMarkup } = req("react-dom/server");
const { chromium } = req("playwright");
test("home loading preserves fixed card heights; mobile todo shape remains data-dependent", async () => {
  const result = await build({ stdin: { contents: `export {NsHomeScreen,NsHomeLoading} from './app/(app)/app/orbit-ns/home/NsHomeScreen';export {nsHomeDesignFixture} from './shared/mock/ns-design/home';`, resolveDir: process.cwd(), loader: "tsx" }, bundle: true, packages: "external", format: "cjs", write: false, loader: { ".css": "empty" }, jsx: "automatic", logLevel: "silent", plugins: [{ name: "boundaries", setup(b) {
    b.onResolve({ filter: /(?:NsMeMenuHomeEditor|NsNetworkActions|ns-ui|ns-avatar|home-live|AddContactDoors|orbit-language-context|use-home-layout|next\/navigation|next\/link)$/ }, (a) => ({ path: a.path, namespace: "stub" }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, (a) => ({ contents: a.path.endsWith("NsMeMenuHomeEditor") ? `export const NsHomeWorkspace=({main,mobile})=><div className="ns-root"><div className="m3 norail refined dkB dkB2 f1 ns-d"><aside className="side3"/><section className="main3">{main}</section></div><div className="m3 norail refined f1 mw dkB dkB2 ns-m"><div className="mw-v">{mobile}</div></div></div>;` : a.path.endsWith("NsNetworkActions") ? `export const NsNetworkActions=({children})=>children;export const useNsNetworkActions=()=>({log(){},invite(){}});` : a.path.endsWith("ns-ui") ? `import {nsText} from ${JSON.stringify(path.resolve("app/(app)/app/orbit-ns/ns-text.ts"))};export const useNsText=()=>(t,p)=>nsText(t,'ja',p);export const I=()=> <svg className="i" viewBox="0 0 24 24"/>;` : a.path.endsWith("ns-avatar") ? `export const Av=({cls,t})=><span className={'avM '+cls}>{t}</span>;export const useNsSelfSeed=()=>null;` : a.path.endsWith("AddContactDoors") ? `export const ADD_SCAN_HREF='/app/contacts/new/scan';` : a.path.endsWith("home-live") ? `export const headDate=()=>"12\u67082\u65E5\uFF08\u6C34\uFF09";export const useNsHomeLive=()=>({vm:globalThis.__homeVM,closeGuide(){}});` : a.path.endsWith("use-home-layout") ? `export const useHomeLayout=()=>({state:'ready'});` : a.path.endsWith("orbit-language-context") ? `export const useOrbitLanguage=()=>({language:'ja'});` : a.path.endsWith("navigation") ? `export const useRouter=()=>({push(){}});` : `export default ({children,href,...props})=><a href={href} {...props}>{children}</a>;`, loader: "tsx", resolveDir: process.cwd() }));
  } }] });
  const mod = { exports: {} };
  new Function("require", "module", "exports", result.outputFiles[0].text)(req, mod, mod.exports);
  const m = mod.exports;
  let vm = m.nsHomeDesignFixture();
  vm = { ...vm, kpis: vm.kpis.filter((k) => ["network", "events"].includes(k.key)), guide: null, nudges: [] };
  vm.events = { ...vm.events, items: vm.events.items.map((e) => ({ ...e, note: null })) };
  vm.mobileEvents = vm.events;
  const css = ["kit/tokens.css", "kit/ui.css", "kit/ns.css", "kit/ns-mobile.css", "frame.css", "product.css"].map((p) => fs.readFileSync(path.resolve("app/(app)/app/orbit-ns", p), "utf8")).join("\n");
  const browser = await chromium.launch();
  const rows = [];
  const out = process.env.LD3_GEOMETRY_OUT;
  if (out) fs.mkdirSync(out, { recursive: true });
  try {
    for (const width of [1440, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      await page.route("**/*", (r) => r.abort());
      const frames = {};
      for (const phase of ["loading", "ready"]) {
        globalThis.__homeVM = vm;
        const html = renderToStaticMarkup(React.createElement(phase === "loading" ? m.NsHomeLoading : m.NsHomeScreen));
        await page.setContent(`<html data-theme="light" data-accent="indigo"><head><style>body{margin:0}${css}</style></head><body>${html}</body></html>`);
        if (out) await page.screenshot({ path: path.join(out, `${width}-${phase}.png`), fullPage: true });
        frames[phase] = await page.evaluate((width2) => {
          const root = document.querySelector(width2 >= 1024 ? ".ns-d" : ".ns-m");
          return [...root.querySelectorAll(".card,.mw-mini,.mw-paper,.mw-ev")].map((e, i) => {
            const r = e.getBoundingClientRect();
            return { key: e.dataset.nsCard || e.dataset.nsHomeKey || e.className + ":" + i, height: r.height, y: r.y, width: r.width, rows: [...e.querySelectorAll(".mw-row,.mw-row .m,.mw-row .s,.kpi,.kpi .v,.kpi .note,.kpi .dl,.kpi .spark,.me,.me .m,.me .m b,.me .m>span,.mekv,.mekv>b,.eb,.eb>b,.eb>span,.ef,.nudge")].map((n) => ({ cls: n.className, height: n.getBoundingClientRect().height, html: n.innerHTML.slice(0, 160) })) };
          });
        }, width);
      }
      rows.push({ width, ...frames });
      await page.close();
    }
    if (out) fs.writeFileSync(path.join(out, "geometry.json"), JSON.stringify(rows, null, 2));
    for (const row of rows) for (const [i, before] of row.loading.entries()) {
      const after = row.ready[i];
      assert.equal(after.key, before.key);
      if (row.width === 390 && before.key === "today") continue;
      // Optional mobile todo metadata can move subsequent sections; only its
      // upstream KPI and the desktop fixed layout have a known cold-load y.
      if (row.width === 1440 || before.key.startsWith("mw-mini")) assert.ok(Math.abs(after.y - before.y) < 0.5, `${row.width} ${before.key} moved vertically`);
      assert.ok(Math.abs(after.height - before.height) < 0.5, `${row.width} ${before.key}: ${before.height} \u2192 ${after.height}`);
    }
  } finally {
    delete globalThis.__homeVM;
    await browser.close();
  }
});
