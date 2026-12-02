import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { chromium } from "playwright";
const require = createRequire(resolve("package.json"));
async function presenter() {
  const result = await build({ stdin: { contents: `export {HomeWidgetCard} from './app/(app)/app/orbit-ns/home/HomeWidgets';`, resolveDir: process.cwd(), loader: "tsx" }, bundle: true, packages: "external", format: "cjs", write: false, outdir: "/tmp/W1-test-build", loader: { ".css": "empty", ".module.css": "empty" }, jsx: "automatic", logLevel: "silent", plugins: [{ name: "boundaries", setup(b) {
    b.onResolve({ filter: /(?:ns-ui|ns-avatar|next\/navigation|next\/link|todo-overlays)$/ }, a => ({ path: a.path, namespace: "stub" }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, a => ({ contents: a.path.endsWith("ns-ui") ? `import {nsText} from ${JSON.stringify(resolve("app/(app)/app/orbit-ns/ns-text.ts"))};export const useNsText=()=>(x,p)=>nsText(x,'ja',p);export const I=({n})=><svg className="i" data-icon={n}/>;` : a.path.endsWith("ns-avatar") ? `export const Av=({t})=><span>{t}</span>;` : a.path.endsWith("navigation") ? `export const useRouter=()=>({push(){}});export const usePathname=()=>"/app/home";` : a.path.endsWith("todo-overlays") ? `export const draftLayers=()=>({});` : `export default ({children,href,prefetch,...props})=><a href={href} {...props}>{children}</a>;`, loader: "tsx", resolveDir: process.cwd() }));
  } }] });
  const mod = { exports: {} }; new Function("require", "module", "exports", result.outputFiles[0].text)(createRequire(resolve("package.json")), mod, mod.exports); return mod.exports.HomeWidgetCard;
}

test("optional widget maximum-row skeletons match data height; fewer rows shrink only below the header", async () => {
  const Card = await presenter();
  const fixtureBuild = await build({ stdin: { contents: "export {homeWidgetsFixture} from './shared/mock/ns-design/home-widgets';", resolveDir: process.cwd(), loader: "ts" }, bundle: true, packages: "external", format: "cjs", write: false });
  const mod = { exports: {} };
  new Function("require", "module", "exports", fixtureBuild.outputFiles[0].text)(require, mod, mod.exports);
  const full = mod.exports.homeWidgetsFixture("full");
  full.week.value.items.push({ ...full.week.value.items[2], key: "fourth" });
  const css = ["kit/tokens.css", "kit/ui.css", "kit/ns.css", "kit/ns-mobile.css", "kit/ns-ext-global.css", "kit/ns-ext-task.css", "kit/ns-mobile-ext-mwt2.css", "frame.css", "product.css"].map(p => readFileSync(resolve("app/(app)/app/orbit-ns", p), "utf8")).join("\n");
  const rows = [];
  const browser = await chromium.launch();
  try {
    for (const mobile of [false, true]) for (const theme of ["light", "dark"]) {
      const page = await browser.newPage({ viewport: { width: mobile ? 390 : 1440, height: 1500 } });
      await page.route("**/*", r => r.abort());
      for (const key of ["pending", "week", "memo", "nextAction"]) {
        const row = { mobile, theme, key };
        const few = { kind: "ready", value: { ...full[key].value, items: full[key].value.items.slice(0, 1) } };
        for (const [phase, state] of [["loading", { kind: "loading" }], ["maximum", full[key]], ["few", few]]) {
          const html = renderToStaticMarkup(createElement(Card, { widget: key, mobile, state, retry() {}, actions: { draft() {}, async decide() {}, async complete() {} } }));
          // Standards mode is the product's rendering mode; W1's original diagnostic omitted the doctype.
          await page.setContent(`<!doctype html><html data-theme="${theme}"><head><style>${css}</style></head><body><div class="ns-root"><div class="m3 refined dkB dkB2 f1 ${mobile ? "mw ns-m" : "ns-d"} ns-x-global"><div class="${mobile ? "mw-v" : "col"}" style="width:${mobile ? 358 : 340}px"><div class="card" data-fixed>Fixed preceding card</div><section data-widget>${html}</section></div></div></div></body></html>`);
          row[phase] = await page.locator("[data-widget]").evaluate(e => {
            const r = e.getBoundingClientRect();
            const header = e.querySelector(".ch,.mw-sec");
            return { y: r.y, height: r.height, headerY: header.getBoundingClientRect().y, title: header.querySelector("b").textContent, rows: e.querySelectorAll(".dec,.crow,.mw-row").length };
          });
          row[phase].preceding = await page.locator("[data-fixed]").evaluate(e => ({ y: e.getBoundingClientRect().y, height: e.getBoundingClientRect().height }));
        }
        assert.equal(row.loading.rows, { pending: 2, week: 4, memo: 3, nextAction: 0 }[key]);
        assert.equal(row.maximum.height, row.loading.height, `${mobile} ${theme} ${key} must not grow on load`);
        assert.ok(row.few.height <= row.maximum.height);
        if (key !== "nextAction") assert.ok(row.few.height < row.maximum.height);
        for (const phase of ["maximum", "few"]) {
          assert.equal(row[phase].y, row.loading.y);
          assert.equal(row[phase].headerY, row.loading.headerY);
          assert.equal(row[phase].title, row.loading.title);
          assert.deepEqual(row[phase].preceding, row.loading.preceding);
        }
        rows.push(row);
      }
      await page.close();
    }
  } finally { await browser.close(); }
  if (process.env.W1B_WIDGET_GEOMETRY_OUT) writeFileSync(process.env.W1B_WIDGET_GEOMETRY_OUT, JSON.stringify(rows, null, 2));
});
