// Render the real home presenter and kit without network or shell side effects.
// Three single-line mobile todos, two-line desktop todos/events and profile fields form the fixed layout;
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
test("home loading preserves card heights and 44px mobile todo rows", async () => {
  const result = await build({ stdin: { contents: `export {NsHomeScreen,NsHomeLoading} from './app/(app)/app/orbit-ns/home/NsHomeScreen';export {nsHomeDesignFixture} from './shared/mock/ns-design/home';`, resolveDir: process.cwd(), loader: "tsx" }, bundle: true, packages: "external", format: "cjs", write: false, loader: { ".css": "empty" }, jsx: "automatic", logLevel: "silent", plugins: [{ name: "boundaries", setup(b) {
    b.onResolve({ filter: /(?:NsMeMenuHomeEditor|NsNetworkActions|ns-ui|ns-avatar|home-live|AddContactDoors|orbit-language-context|use-home-layout|next\/navigation|next\/link)$/ }, (a) => ({ path: a.path, namespace: "stub" }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, (a) => ({ contents: a.path.endsWith("NsMeMenuHomeEditor") ? `export const NsHomeWorkspace=({main,mobile})=><div className="ns-root"><div className="m3 norail refined dkB dkB2 f1 ns-d"><aside className="side3"/><section className="main3">{main}</section></div><div className="m3 norail refined f1 mw dkB dkB2 ns-m"><div className="mw-v">{mobile}</div></div></div>;` : a.path.endsWith("NsNetworkActions") ? `export const NsNetworkActions=({children})=>children;export const useNsNetworkActions=()=>({log(){},invite(){}});` : a.path.endsWith("ns-ui") ? `import {nsText} from ${JSON.stringify(path.resolve("app/(app)/app/orbit-ns/ns-text.ts"))};export const useNsText=()=>(t,p)=>nsText(t,globalThis.__homeLanguage??'ja',p);export const I=()=> <svg className="i" viewBox="0 0 24 24"/>;` : a.path.endsWith("ns-avatar") ? `export const Av=({cls,t})=><span className={'avM '+cls}>{t}</span>;export const useNsSelfSeed=()=>null;` : a.path.endsWith("AddContactDoors") ? `export const ADD_SCAN_HREF='/app/contacts/new/scan';` : a.path.endsWith("home-live") ? `export const headDate=()=>"12\u67082\u65E5\uFF08\u6C34\uFF09";export const useNsHomeLive=()=>({vm:globalThis.__homeVM,closeGuide(){}});` : a.path.endsWith("use-home-layout") ? `export const useHomeLayout=()=>({state:'ready'});` : a.path.endsWith("orbit-language-context") ? `export const useOrbitLanguage=()=>({language:'ja'});` : a.path.endsWith("navigation") ? `export const useRouter=()=>({push(){}});` : `export default ({children,href,...props})=><a href={href} {...props}>{children}</a>;`, loader: "tsx", resolveDir: process.cwd() }));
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
        if (out && width === 390) await page.locator('.ns-m [data-ns-home-key="today"]').screenshot({ path: path.join(out, `${width}-${phase}-todo.png`) });
        frames[phase] = await page.evaluate((width2) => {
          const root = document.querySelector(width2 >= 1024 ? ".ns-d" : ".ns-m");
          return [...root.querySelectorAll(".card,.mw-mini,.mw-paper,.mw-ev")].map((e, i) => {
            const r = e.getBoundingClientRect();
            return { key: e.dataset.nsCard || e.dataset.nsHomeKey || e.className + ":" + i, height: r.height, y: r.y, width: r.width, rows: [...e.querySelectorAll(".mw-row,.mw-sk,.mw-row .m,.mw-row .s,.kpi,.kpi .v,.kpi .note,.kpi .dl,.kpi .spark,.me,.me .m,.me .m b,.me .m>span,.mekv,.mekv>b,.eb,.eb>b,.eb>span,.ef,.nudge")].map((n) => ({ cls: n.className, height: n.getBoundingClientRect().height, bones: [...n.querySelectorAll(".bone")].map(b => ({ width: b.getBoundingClientRect().width, height: b.getBoundingClientRect().height, styleWidth: b.style.width })), html: n.innerHTML.slice(0, 160) })) };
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
      if (row.width === 390 && before.key === "today") {
        assert.equal(before.height, 189, "mobile todo skeleton card");
        assert.equal(after.height, before.height, "mobile todo card must not shift on load");
        const skeletonRows = before.rows.filter(r => r.cls === "mw-sk l1");
        const dataRows = after.rows.filter(r => r.cls === "mw-row t l1");
        assert.equal(skeletonRows.length, 3);
        assert.equal(dataRows.length, 3);
        for (const [i, skeleton] of skeletonRows.entries()) {
          assert.equal(skeleton.height, 44);
          assert.equal(skeleton.bones.length, 3);
          assert.deepEqual([skeleton.bones[0].width, skeleton.bones[0].height], [18, 18]);
          assert.equal(skeleton.bones[1].styleWidth, `${[70, 58, 64][i]}%`);
          assert.equal(skeleton.bones[1].height, 12);
          assert.equal(skeleton.bones[2].width, 32);
          assert.equal(dataRows[i].height, skeleton.height, `mobile todo row ${i} must not shift on load`);
        }
      }
      assert.equal(after.y, before.y, `${row.width} ${before.key} moved vertically`);
      assert.ok(Math.abs(after.height - before.height) < 0.5, `${row.width} ${before.key}: ${before.height} \u2192 ${after.height}`);
    }
    // Arbitrary memo/title content and absent tags must not change the mobile
    // row shape. Test the longest tag as well as each translated deadline.
    // Supply NsRoot's font variables for these focused mobile content cases.
    const mobileCss = '.ns-root{--ns-font-inter:Inter;--ns-font-jp:"Noto Sans JP"}\n' + css;
    const variants = [];
    for (const width of [320, 390]) for (const language of ["ja", "zh", "en"]) for (const tagged of [true, false]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      await page.route("**/*", (r) => r.abort());
      globalThis.__homeLanguage = language;
      const source = m.nsHomeDesignFixture("noplan").mobileTodo;
      globalThis.__homeVM = { ...vm, mobileTodo: source.map(r => ({ ...r,
        title: r.title.repeat(5), memo: "MEMO_MUST_STAY_IN_TASK_DETAILS",
        tag: tagged ? r.tag : null,
      })) };
      const html = renderToStaticMarkup(React.createElement(m.NsHomeScreen));
      await page.setContent(`<html data-theme="light"><head><style>body{margin:0}${mobileCss}</style></head><body>${html}</body></html>`);
      const geometry = await page.evaluate(() => {
        const card = document.querySelector('.ns-m [data-ns-home-key="today"]');
        return { height: card.getBoundingClientRect().height, text: card.textContent, rows: [...card.querySelectorAll(".mw-row")].map(row => {
          const title = row.querySelector(".m > b"), tag = row.querySelector(".m > .ptag"), deadline = row.querySelector(".r.one");
          const style = getComputedStyle(title);
          return { height: row.getBoundingClientRect().height, titleHeight: title.getBoundingClientRect().height,
            ellipsis: style.textOverflow, nowrap: style.whiteSpace, weight: style.fontWeight,
            tagShrink: tag ? getComputedStyle(tag).flexShrink : null,
            deadlineHeight: deadline.getBoundingClientRect().height,
            overflow: row.scrollWidth > row.clientWidth,
          };
        }) };
      });
      variants.push({ width, language, tagged, ...geometry });
      assert.equal(geometry.height, 189);
      assert.doesNotMatch(geometry.text, /MEMO_MUST_STAY_IN_TASK_DETAILS/);
      assert.ok(geometry.text.includes({ ja: "期限切れ", zh: "已过期", en: "Expired" }[language]));
      for (const row of geometry.rows) {
        assert.equal(row.height, 44);
        assert.equal(row.titleHeight, 20);
        assert.equal(row.ellipsis, "ellipsis");
        assert.equal(row.nowrap, "nowrap");
        assert.equal(row.weight, "400");
        assert.equal(row.tagShrink, tagged ? "0" : null);
        assert.ok(row.deadlineHeight < 24, "deadline stays on one line");
        assert.equal(row.overflow, false);
      }
      await page.close();
    }
    if (out) fs.writeFileSync(path.join(out, "mobile-variants.json"), JSON.stringify(variants, null, 2));
  } finally {
    delete globalThis.__homeVM;
    delete globalThis.__homeLanguage;
    await browser.close();
  }
});
