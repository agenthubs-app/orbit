import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
const require=createRequire(path.resolve('package.json'));
const {build}=require('esbuild'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{chromium}=require('playwright');
async function presenter(sourceFile) {
 const file=path.resolve('app/(app)/app/orbit-ns/settings/plan/NsPlanScreen.tsx');
 const result=await build({stdin:{contents:readFileSync(sourceFile??file,'utf8')+`\nexport {nsSettingsPlanFixture} from ${JSON.stringify(path.resolve('shared/mock/ns-design/settings-plan.ts'))};`,resolveDir:path.dirname(file),loader:'tsx'},bundle:true,packages:'external',format:'cjs',write:false,jsx:'automatic',loader:{'.css':'empty'},logLevel:'silent',plugins:[{name:'boundaries',setup(b){
 b.onResolve({filter:/(?:NsSettingsFrame|ns-ui|ns-overlay|PlanSettings|orbit-language-context|next\/navigation)$/},a=>({path:a.path,namespace:'stub'}));
 b.onLoad({filter:/.*/,namespace:'stub'},a=>({loader:'tsx',resolveDir:process.cwd(),contents:
 a.path.endsWith('NsSettingsFrame')?`export const NsSettingsPage=({body,mobile})=><div className="ns-root ns-x-settings ns-x-mwg"><div className="m3 norail refined dkB dkB2 f1 ns-d"><section className="main3"><div className="st2-main">{body}</div></section></div><div className="m3 norail refined f1 mw dkB dkB2 ns-m"><div className="mw-v">{mobile}</div></div></div>;`:
 a.path.endsWith('ns-ui')?`import {nsText} from ${JSON.stringify(path.resolve('app/(app)/app/orbit-ns/ns-text.ts'))};export const useNsText=()=>(t,p)=>nsText(t,'ja',p);export const I=()=>null;`:
 a.path.endsWith('ns-overlay')?`export const go=()=>({});`:
 a.path.endsWith('PlanSettings')?`export const usePlanUsage=()=>({state:'loading'});`:
 a.path.endsWith('orbit-language-context')?`export const useOrbitLanguage=()=>({language:'ja'});`:
 `export const useRouter=()=>({push(){}});`}));
 }}]});const mod={exports:{}};new Function('require','module','exports',result.outputFiles[0].text)(require,mod,mod.exports);return mod.exports;
}
test('plan cold read reserves every comparison row and the real usage digit line',async()=>{
 const mod=await presenter(process.env.LD4_PLAN_SOURCE),css=['kit/tokens.css','kit/ui.css','kit/ns.css','kit/ns-mobile.css','kit/ns-ext-settings.css','kit/ns-mobile-ext-mwg.css','frame.css','product.css'].map(p=>readFileSync(path.resolve('app/(app)/app/orbit-ns',p),'utf8')).join('\n');
 const browser=await chromium.launch();try {for(const width of [390,1440]){const page=await browser.newPage({viewport:{width,height:900}}),frames={};for(const loading of [true,false]){const fixture=mod.nsSettingsPlanFixture('free');fixture.usage.items.forEach(v=>v.used=14);await page.setContent(`<style>body{margin:0}${css}.ns-root{--ns-font-inter:Arial;--ns-font-jp:sans-serif}</style>${renderToStaticMarkup(React.createElement(mod.NsPlanScreen,{load:loading?{state:'loading'}:{state:'ready',usage:fixture.usage}}))}`);frames[loading?'before':'after']=await page.evaluate(width=>{const root=document.querySelector(width<1024?'.ns-m':'.ns-d'),slots=[...root.querySelectorAll('[data-ns-loading-key]')];return{comparisonRows:root.querySelectorAll(width<1024?'.mw-sw':'.st2-tbl tbody tr').length,numbers:slots.map(b=>{const bone=b.querySelector('.bone'),range=document.createRange();range.selectNodeContents(b);const r=(bone??range).getBoundingClientRect();return{height:r.height,width:r.width,y:r.y};})};},width);}
 assert.ok(frames.before.comparisonRows>0,'fixed comparison rows exist before data');assert.equal(frames.before.comparisonRows,frames.after.comparisonRows);assert.equal(frames.before.numbers.length,3);frames.before.numbers.forEach((b,i)=>{assert.ok(Math.abs(b.height-frames.after.numbers[i].height)<=4,'digit height');assert.ok(Math.abs(b.width-frames.after.numbers[i].width)<=4,'two-digit width');});await page.close();}}finally{await browser.close();}
});
