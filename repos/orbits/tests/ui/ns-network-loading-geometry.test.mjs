import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const req = createRequire(path.resolve('package.json'));
const { build } = req('esbuild');
const React = req('react');
const { renderToStaticMarkup } = req('react-dom/server');
const { chromium } = req('playwright');

test('network count remains a line and monthly chart keeps twelve columns at both breakpoints', async () => {
  const result = await build({ stdin: { contents: `export {NsNetworkScreen} from './app/(app)/app/orbit-ns/network/NsNetworkScreen';export {nsNetworkDesignFixture} from './shared/mock/ns-design/network';`, resolveDir: process.cwd(), loader: 'tsx' }, bundle: true, packages: 'external', format: 'cjs', write: false, loader: { '.css': 'empty' }, jsx: 'automatic', logLevel: 'silent', plugins: [{ name: 'boundaries', setup(b) {
    if (process.env.LD4_NETWORK_SOURCE) b.onLoad({ filter: /\/network\/NsNetworkScreen\.tsx$/ }, a => ({ contents: fs.readFileSync(process.env.LD4_NETWORK_SOURCE, 'utf8'), loader: 'tsx', resolveDir: path.dirname(a.path) }));
    b.onResolve({ filter: /(?:NsShell|NsNetworkActions|NsNetworkFilters|ns-ui|ns-avatar|network-live|AddContactDoors|ContactDrawer|network-model|orbit-language-context|next\/navigation|next\/link)$/ }, a => ({ path: a.path, namespace: 'stub' }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, a => ({ contents:
      a.path.endsWith('NsShell') ? `export const NsShell=({main,mobile})=><div className="ns-root ns-x-network"><div className="m3 norail refined dkB dkB2 f1 ns-d"><aside className="side3"/><section className="main3">{main}</section></div><div className="m3 norail refined f1 mw dkB dkB2 ns-m"><div className="mw-v">{mobile}</div></div></div>;` :
      a.path.endsWith('NsNetworkActions') ? `export const NsNetworkActions=({children})=>children;export const useNsNetworkActions=()=>({log(){},invite(){}});` :
      a.path.endsWith('NsNetworkFilters') ? `export const NsFilterPopover=()=>null;export const NsFilterSheet=()=>null;export const NsSourceMenu=()=>null;export const useChipLabel=()=>()=>'';` :
      a.path.endsWith('ns-ui') ? `import {nsText} from ${JSON.stringify(path.resolve('app/(app)/app/orbit-ns/ns-text.ts'))};export const useNsText=()=>(t,p)=>nsText(t,'ja',p);export const I=()=> <svg className="i" viewBox="0 0 24 24"/>;` :
      a.path.endsWith('ns-avatar') ? `export const Av=({cls,t})=><span className={'avM '+cls}>{t}</span>;` :
      a.path.endsWith('network-live') ? `export const NS_EMPTY_FILTERS={statuses:[],industries:[],mets:[],densities:[],tiers:[],chips:[]};export const nsFilterCount=()=>0;export const useNsNetworkLive=()=>({summary:null});` :
      a.path.endsWith('AddContactDoors') ? `export const ADD_SCAN_HREF='/app/contacts/new/scan';` :
      a.path.endsWith('ContactDrawer') ? `export const useNetworkT=()=>()=>'';` :
      a.path.endsWith('network-model') ? `export const STAGE_OPTIONS=[];export const MET_OPTIONS=[];export const industryOptionLabel=()=>'';` :
      a.path.endsWith('orbit-language-context') ? `export const useOrbitLanguage=()=>({language:'ja'});` :
      a.path.endsWith('navigation') ? `export const useRouter=()=>({push(){}});export const useSearchParams=()=>new URLSearchParams();` :
      `export default ({children,href,...props})=><a href={href} {...props}>{children}</a>;`, loader: 'tsx', resolveDir: process.cwd() }));
  } }] });
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', result.outputFiles[0].text)(req, mod, mod.exports);
  const fixture = mod.exports.nsNetworkDesignFixture();
  const people = Array.from({length:20}, (_,i) => ({...fixture.people[i % fixture.people.length], id:`person:${i}`}));
  const vm = { ...fixture, people, mobilePeople: people, paging: {...fixture.paging, mobileHasMore:true}, total: 66, many: true, tiers: { core: 2, active: 10, new: 36, dormant: 18 }, monthlyAddedBars: Array(12).fill(40) };
  const css = ['kit/tokens.css', 'kit/ui.css', 'kit/ns.css', 'kit/ns-mobile.css', 'kit/ns-ext-network.css', 'frame.css', 'product.css'].map(p => fs.readFileSync(path.resolve('app/(app)/app/orbit-ns', p), 'utf8')).join('\n');
  const browser = await chromium.launch();
  const rows = [];
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      await page.route('**/*', route => route.abort());
      const frames = {};
      for (const loading of [true, false]) {
        const html = renderToStaticMarkup(React.createElement(mod.exports.NsNetworkScreen, { fixture: vm, nowIso: '2026-12-02T00:00:00Z', loading }));
        await page.setContent(`<html data-theme="light"><style>body{margin:0}${css}.ns-root{--ns-font-inter:Arial;--ns-font-jp:sans-serif}</style>${html}</html>`);
        if (process.env.LD4_GEOMETRY_OUT) { fs.mkdirSync(process.env.LD4_GEOMETRY_OUT, { recursive: true }); await page.screenshot({ path: path.join(process.env.LD4_GEOMETRY_OUT, `${width}-${loading ? 'skeleton' : 'data'}.png`) }); }
        frames[loading ? 'before' : 'after'] = await page.evaluate(width => {
          const root = document.querySelector(width < 1024 ? '.ns-m' : '.ns-d');
          const number = root.querySelector(width < 1024 ? '.mw-hero .v>b' : '.phd .hm>b');
          const child = number.querySelector('.bone');
          const range = document.createRange();
          const slot = number.querySelector('[data-ns-loading-key]');
          if (slot) range.selectNodeContents(slot); else range.selectNode(number.firstChild);
          const box = (child ?? range).getBoundingClientRect();
          const hero = root.querySelector(width < 1024 ? '.mw-hero' : '.phd');
          const chart = root.querySelector('.mw-bars');
          return { moreRows: root.querySelectorAll('.mw-sk').length, list: root.querySelector('.card.mw-list')?.getBoundingClientRect().toJSON(), legend: [...root.querySelectorAll('.mw-leg b')].map(el => {const style=getComputedStyle(el),canvas=document.createElement('canvas'),context=canvas.getContext('2d');context.font=style.font;const range=document.createRange();range.selectNodeContents(el);const glyph=(el.querySelector('.bone')??range).getBoundingClientRect();return {height:el.getBoundingClientRect().height,font:style.font,glyph:{width:glyph.width,height:glyph.height},twoDigits:context.measureText('00').width};}), count: { width: box.width, height: box.height }, hero: { height: hero.getBoundingClientRect().height }, chart: chart ? { x: chart.getBoundingClientRect().x, width: chart.getBoundingClientRect().width } : null, columns: chart ? [...chart.children].map(el => ({ width: el.getBoundingClientRect().width, height: el.getBoundingClientRect().height })) : null };
        }, width);
        if(process.env.LD4_GEOMETRY_OUT && width===390){fs.mkdirSync(process.env.LD4_GEOMETRY_OUT,{recursive:true});await page.locator('.ns-m .mw-hero').screenshot({path:path.join(process.env.LD4_GEOMETRY_OUT,`network-${loading?'before':'after'}.png`)});}
      }
      rows.push({ width, ...frames });
      await page.close();
    }
    if (process.env.LD4_GEOMETRY_OUT) { fs.mkdirSync(process.env.LD4_GEOMETRY_OUT, { recursive: true }); fs.writeFileSync(path.join(process.env.LD4_GEOMETRY_OUT, 'network.json'), JSON.stringify(rows, null, 2)); }
    for (const { width, before, after } of rows) {
      assert.ok(Math.abs(before.count.width - after.count.width) <= 4, `${width}: number width ${before.count.width} → ${after.count.width}`);
      assert.ok(Math.abs(before.count.height - after.count.height) <= 4, `${width}: number height ${before.count.height} → ${after.count.height}`);
      assert.ok(Math.abs(before.hero.height - after.hero.height) <= 2, `${width}: hero height ${before.hero.height} → ${after.hero.height}`);
      if (width === 390) {
        before.legend.forEach((slot, i) => {assert.ok(Math.abs(slot.height - after.legend[i].height) <= 2, 'tier numbers keep the real text line box');assert.ok(Math.abs(slot.glyph.width-slot.twoDigits)<=1,'tier skeleton width uses the numeric font without label dots');assert.ok(Math.abs(slot.glyph.height-after.legend[i].glyph.height)<=4,'tier digit height');assert.ok(Math.abs(slot.glyph.width-after.legend[i].glyph.width)<=4,'one- and two-digit values retain the same reserved slot');});
        assert.equal(before.moreRows, after.moreRows, 'reserve the two pagination rows while the first page is pending');
        assert.equal(before.columns.length, 12, 'skeleton must have one column per month');
        assert.equal(after.columns.length, 12);
        assert.ok(Math.abs(before.chart.x - after.chart.x) <= 2, 'chart must not move when the count arrives');
        before.columns.forEach((column, i) => assert.ok(Math.abs(column.width - after.columns[i].width) <= 4));
      }
    }
  } finally { await browser.close(); }
});
