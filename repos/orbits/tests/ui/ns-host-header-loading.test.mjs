import {createRequire} from 'node:module';
import path from 'node:path';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const require=createRequire(path.resolve('package.json'));
const {build}=require('esbuild'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{chromium}=require('playwright');
async function presenter(){
 const file=path.resolve('app/(app)/app/orbit-ns/host/host-parts.tsx');
 const result=await build({stdin:{contents:readFileSync(process.env.LD4_HEADER_SOURCE??file,'utf8'),resolveDir:path.dirname(file),loader:'tsx'},bundle:true,packages:'external',format:'cjs',write:false,jsx:'automatic',plugins:[{name:'boundaries',setup(b){
  b.onResolve({filter:/(?:ns-ui|ns-overlay)$/},a=>({path:a.path,namespace:'stub'}));
  b.onLoad({filter:/.*/,namespace:'stub'},a=>({loader:'tsx',resolveDir:process.cwd(),contents:a.path.endsWith('ns-ui')?`import {nsText} from ${JSON.stringify(path.resolve('app/(app)/app/orbit-ns/ns-text.ts'))};export const useNsText=()=>(t,p)=>nsText(t,'ja',p);export const I=()=>null;`:`export const go=()=>({});`}));
 }}]});const mod={exports:{}};new Function('require','module','exports',result.outputFiles[0].text)(require,mod,mod.exports);return mod.exports.HostHeader;
}
test('host header reserves all four overview metrics before their read completes',async()=>{
 const Header=await presenter(),css=['kit/tokens.css','kit/ui.css','kit/ns.css','kit/ns-mobile.css','kit/ns-ext-host.css','kit/ns-mobile-ext-mwh.css','frame.css','product.css'].map(p=>readFileSync(path.resolve('app/(app)/app/orbit-ns',p),'utf8')).join('\n');
 const browser=await chromium.launch();try{for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:900}}),frames=[];
  for(const loading of [true,false]){
   const head={title:loading?'':'テストイベント',when:loading?'':'12/2 · 18:00',cover:null,tone:'plain',status:'公開中',numbers:loading?[]:Array.from({length:4},()=>({label:'参加者',value:'14',unit:'名'}))};
   const html=renderToStaticMarkup(React.createElement(Header,{head,mobile:width<1024,onMenu(){},onCohosts(){}}));
   await page.setContent(`<style>body{margin:0}${css}.ns-root{--ns-font-inter:Arial;--ns-font-jp:sans-serif}</style><div class="ns-root ns-x-host ns-x-mwh"><div class="m3 norail refined dkB dkB2 f1 ${width<1024?'mw ns-m':'ns-d'}">${width<1024?'':'<aside class="side3"></aside>'}<section class="${width<1024?'mw-v':'main3'}">${html}<div data-following>Next</div></section></div></div>`);
   frames.push(await page.evaluate(()=>{const row=document.querySelector('.mw-nums,.hs3-hd .nums');return{count:row.children.length,rect:row.getBoundingClientRect().toJSON(),parts:[...document.querySelectorAll('h2,.mw-p,.mw-nums,.mw-nums>div,.nums,.nums>div')].map(e=>({cls:e.className,tag:e.tagName,text:e.textContent,r:e.getBoundingClientRect().toJSON(),font:getComputedStyle(e).font})),next:document.querySelector('[data-following]').getBoundingClientRect().y};}));
  }
  assert.equal(frames[0].count,4,'loading must not omit the overview metric row');assert.equal(frames[1].count,4);assert.ok(Math.abs(frames[0].next-frames[1].next)<=2,`${width}: following content moved ${frames[1].next-frames[0].next}px ${JSON.stringify(frames)}`);await page.close();
 }}finally{await browser.close();}
});
