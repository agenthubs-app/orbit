import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadingShapes, compareShapes } from '../../scripts/visual/ns-loading-shapes.mjs';
const require = createRequire(path.resolve('package.json'));
const { build } = require('esbuild');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { chromium } = require('playwright');

test('host trend reserves a text line and fourteen narrow columns at both breakpoints', async () => {
  const result = await build({ stdin: { contents: `export {ConsoleTrend} from './app/(app)/app/orbit-ns/host/console/ConsoleOverview';`, resolveDir: process.cwd(), loader: 'tsx' }, bundle: true, packages: 'external', format: 'cjs', write: false, jsx: 'automatic', plugins: [{ name: 'boundaries', setup(b) {
    if (process.env.LD4_HOST_SOURCE) b.onLoad({ filter: /ConsoleOverview\.tsx$/ }, a => ({ contents: readFileSync(process.env.LD4_HOST_SOURCE, 'utf8'), loader: 'tsx', resolveDir: path.dirname(a.path) }));
    b.onResolve({ filter: /(?:ns-ui|ns-avatar|ns-overlay)$/ }, a => ({ path: a.path, namespace: 'stub' }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, a => ({ contents: a.path.endsWith('ns-ui') ? `import {nsText} from ${JSON.stringify(path.resolve('app/(app)/app/orbit-ns/ns-text.ts'))};export const useNsText=()=>(t,p)=>nsText(t,'ja',p);export const I=()=>null;` : a.path.endsWith('ns-avatar') ? 'export const Av=()=>null;' : 'export const go=()=>({});', loader: 'tsx', resolveDir: process.cwd() }));
  } }] });
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', result.outputFiles[0].text)(require, mod, mod.exports);
  const css = ['kit/tokens.css', 'kit/ui.css', 'kit/ns.css', 'kit/ns-mobile.css', 'kit/ns-ext-host.css', 'kit/ns-mobile-ext-mwh.css', 'frame.css', 'product.css'].map(p => readFileSync(path.resolve('app/(app)/app/orbit-ns', p), 'utf8')).join('\n');
  const browser = await chromium.launch();
  const rows = [];
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const frames = {};
      for (const loading of [true, false]) {
        const vm = { loading, draft: false, trend: loading ? { values: [], week: 0, previous: 0, from: '', to: '', peak: '' } : { values: Array(14).fill(2), week: 14, previous: 14, from: '11/18', to: '12/1', peak: '11/18 · 2' } };
        const html = renderToStaticMarkup(React.createElement(mod.exports.ConsoleTrend, { vm, mobile: width < 1024 }));
        const frame = width < 1024 ? `<div class="m3 norail refined f1 mw dkB dkB2 ns-m"><div class="mw-v">${html}</div></div>` : `<div class="m3 norail refined dkB dkB2 f1 ns-d"><aside class="side3"></aside><section class="main3"><div class="grid"><div class="col"></div><div class="col">${html}</div></div></section></div>`;
        await page.setContent(`<html data-theme="light"><style>body{margin:0}${css}.ns-root{--ns-font-inter:Arial;--ns-font-jp:sans-serif}</style><div class="ns-root ns-x-host ns-x-mwh">${frame}</div></html>`);
        frames[loading ? 'before' : 'after'] = await page.evaluate(() => {
          const number = document.querySelector('.mw-big>b,.hs3-tn>b');
          const range = document.createRange(); range.selectNodeContents(number);
          const r = number.getBoundingClientRect(), glyph = range.getBoundingClientRect();
          const chart = document.querySelector('.mw-bars,.mcol');
          return { count: {width:r.width,height:r.height,glyphWidth:glyph.width}, card:document.querySelector('.card').getBoundingClientRect().toJSON(), columns:[...chart.children].map(el=>el.getBoundingClientRect().width) };
        });
        if (loading) frames.shapes = await page.evaluate(loadingShapes);
        else frames.comparison = compareShapes(frames.shapes, await page.evaluate(loadingShapes, frames.shapes));
        if (process.env.LD4_GEOMETRY_OUT) { mkdirSync(process.env.LD4_GEOMETRY_OUT,{recursive:true}); await page.screenshot({path:path.join(process.env.LD4_GEOMETRY_OUT,`host-${width}-${loading?'skeleton':'data'}.png`)}); }
      }
      rows.push({width,...frames});
      await page.close();
    }
    if (process.env.LD4_GEOMETRY_OUT) writeFileSync(path.join(process.env.LD4_GEOMETRY_OUT,'host.json'),JSON.stringify(rows,null,2));
    for (const {width,before,after,comparison} of rows) {
      assert.equal(before.columns.length,14,`${width}: one narrow skeleton per day`);
      before.columns.forEach((w,i)=>assert.ok(Math.abs(w-after.columns[i])<=4,`${width}: column ${i}`));
      assert.ok(Math.abs(before.count.width-after.count.width)<=4,`${width}: numeric width`);
      assert.ok(Math.abs(before.card.height-after.card.height)<=2,`${width}: card height ${before.card.height} → ${after.card.height}`);
      assert.equal(comparison.find(r=>r.before.chart)?.status,'ok',`${width}: chart geometry`);
    }
  } finally { await browser.close(); }
});
