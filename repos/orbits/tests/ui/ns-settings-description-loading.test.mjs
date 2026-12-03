import {createRequire} from 'node:module';
import path from 'node:path';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const require=createRequire(path.resolve('package.json'));
const {build}=require('esbuild'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{chromium}=require('playwright');
async function frame() {
 const file=path.resolve('app/(app)/app/orbit-ns/settings/NsSettingsFrame.tsx');
 const result=await build({stdin:{contents:readFileSync(process.env.LD4_FRAME_SOURCE??file,'utf8'),resolveDir:path.dirname(file),loader:'tsx'},bundle:true,packages:'external',format:'cjs',write:false,jsx:'automatic',loader:{'.css':'empty'},logLevel:'silent',plugins:[{name:'boundaries',setup(b){
  b.onResolve({filter:/(?:NsShell|ns-ui|ns-avatar|ns-overlay|PlanSettings|Basics|orbit-appearance-sync|orbit-sign-out)$|^next\/(?:link|navigation)$/},a=>({path:a.path,namespace:'stub'}));
  b.onLoad({filter:/.*/,namespace:'stub'},a=>({loader:'tsx',resolveDir:process.cwd(),contents:
   a.path.endsWith('NsShell')?`export const NsShell=({main,mobile})=><div className="ns-root ns-x-settings ns-x-mwg"><div className="m3 norail refined dkB dkB2 f1 ns-d"><section className="main3">{main}</section></div><div className="m3 norail refined f1 mw dkB dkB2 ns-m"><div className="mw-v">{mobile}</div></div></div>;`:
   a.path.endsWith('ns-ui')?`import {nsText} from ${JSON.stringify(path.resolve('app/(app)/app/orbit-ns/ns-text.ts'))};export const useNsText=()=>(t,p)=>nsText(t,globalThis.__ld4Language,p);export const I=()=>null;export const nsCanGoBack=()=>false;`:
   a.path.endsWith('ns-avatar')?`export const Av=()=>null;`:
   a.path.endsWith('ns-overlay')?`export const go=()=>({});`:
   a.path.endsWith('PlanSettings')?`export const usePlanUsage=()=>({state:'loading'});`:
   a.path.endsWith('Basics')?`export const initials=()=>'';`:
   a.path.endsWith('orbit-appearance-sync')?`export const useAccountAppearanceRefresh=()=>{};`:
   a.path.endsWith('orbit-sign-out')?`export const signOutAndForget=()=>{};`:
   a.path.endsWith('navigation')?`export const useRouter=()=>({push(){},back(){}});`:
   `export default ({children,href,...props})=><a href={href} {...props}>{children}</a>;`}));
 }}]});const mod={exports:{}};new Function('require','module','exports',result.outputFiles[0].text)(require,mod,mod.exports);return mod.exports.NsSettingsPage;
}
test('settings data description reserves the same desktop and mobile line in all languages',async()=>{
 const Frame=await frame(),css=['kit/tokens.css','kit/ui.css','kit/ns.css','kit/ns-mobile.css','kit/ns-ext-settings.css','kit/ns-mobile-ext-mwg.css','frame.css','product.css'].map(p=>readFileSync(path.resolve('app/(app)/app/orbit-ns',p),'utf8')).join('\n');
 const browser=await chromium.launch();
 try {for(const language of ['ja','zh','en'])for(const width of [390,1440]){
  globalThis.__ld4Language=language;const page=await browser.newPage({viewport:{width,height:900}}),frames=[];
  for(const loading of [true,false]){
   const title={ja:'プラン',zh:'套餐',en:'Plan'},description={ja:'現在のプラン · Free',zh:'当前套餐 · Free',en:'Current plan · Free'};
   const body=React.createElement('div',{'data-content':true},'Content');
   const element=React.createElement(Frame,{on:'plan',title,desc:loading?undefined:description,pendingDesc:loading?React.createElement(React.Fragment,null,description[language].replace('Free',''),React.createElement('span',{style:{position:'relative'}},React.createElement('span',{'aria-hidden':true,style:{visibility:'hidden'}},'Free'),React.createElement('span',{className:'bone',style:{position:'absolute',inset:0}}))):undefined,body,mobile:body,me:{name:'QA',email:'qa@orbit.test',seed:null,tier:'Free'}});
   await page.setContent(`<style>body{margin:0}${css}.ns-root{--ns-font-inter:Arial;--ns-font-jp:sans-serif}</style>${renderToStaticMarkup(element)}`);
   frames.push(await page.evaluate(width=>{const root=document.querySelector(width<1024?'.ns-m':'.ns-d'),description=root.querySelector(width<1024?'.mw-sub':'.st2-hd p');return{title:root.querySelector('h2').textContent,description:!!description,y:root.querySelector('[data-content]').getBoundingClientRect().y};},width));
  }
  assert.equal(frames[0].title,frames[1].title);assert.equal(frames[0].description,true,'description must exist before the tier arrives');assert.ok(Math.abs(frames[0].y-frames[1].y)<=2,`${language}/${width}: content moved ${frames[1].y-frames[0].y}px`);await page.close();
 }}finally{delete globalThis.__ld4Language;await browser.close();}
});
