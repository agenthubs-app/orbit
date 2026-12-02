import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
const require=createRequire(path.resolve('package.json'));
const {build}=require('esbuild'), React=require('react'), {renderToStaticMarkup}=require('react-dom/server'), {chromium}=require('playwright');

async function presenter(area) {
 const file=path.resolve(`app/(app)/app/orbit-ns/${area}/Ns${area==='events'?'Events':area==='inbox'?'Inbox':'Contact'}Screen.tsx`);
 const source=process.env.LD4_NUMBERS_BEFORE?readFileSync(`/tmp/LD4-${area}-before.tsx`,'utf8'):readFileSync(file,'utf8');
 const extras=area==='events'?'NsEventsView,pendingEvents':area==='inbox'?'NsInboxView,PENDING_INBOX':'Nums,MobileLoading';
 const bundle=await build({stdin:{contents:source+`\nexport {${extras}};`,loader:'tsx',resolveDir:path.dirname(file)},bundle:true,packages:'external',format:'cjs',write:false,loader:{'.css':'empty'},jsx:'automatic',logLevel:'silent',plugins:[{name:'boundaries',setup(b){
  b.onResolve({filter:/.*/},a=>{
   if(a.path.startsWith('react')||a.path.endsWith('.css')||/ns-loading$|ns-text(?:\.ts)?$|events-copy$|contact-copy$/.test(a.path))return;
   return {path:a.path,namespace:'stub'};
  });
  b.onLoad({filter:/.*/,namespace:'stub'},a=>({contents:
   a.path.endsWith('NsShell')?`export const NsShell=({main,mobile,rootClass=''})=><div className={'ns-root '+rootClass}><div className="m3 norail refined dkB dkB2 f1 ns-d"><aside className="side3"/><section className="main3">{main}</section></div><div className="m3 norail refined f1 mw dkB dkB2 ns-m"><div className="mw-v">{mobile}</div></div></div>;`:
   a.path.endsWith('ns-ui')?`import {nsText} from ${JSON.stringify(path.resolve('app/(app)/app/orbit-ns/ns-text.ts'))};export const NS_LIST_SEP={ja:'・',zh:'、',en:', '};export const useNsText=()=>(t,p)=>nsText(t,'ja',p);export const I=()=>null;`:
   a.path.endsWith('orbit-language-context')?`export const useOrbitLanguage=()=>({language:'ja'});`:
   a.path==='next/navigation'?`export const useRouter=()=>({push(){}});export const useSearchParams=()=>new URLSearchParams();`:
   a.path==='next/link'?`export default ({children,...props})=><a {...props}>{children}</a>;`:
   a.path.endsWith('events-live')?`export const NS_EVENTS_DEFAULT_QUERY={period:'upcoming'};export const nsEventsMatchCount=()=>0;export const useNsEventsLive=()=>({vm:null});`:
   a.path.endsWith('ns-overlay')?`export const J=()=>null;export const useMobile=()=>false;export const NsModal=()=>null;export const NsSheet=()=>null;`:
   a.path.endsWith('ns-avatar')?`export const Av=()=>null;`:
   a.path.endsWith('inbox-source-live')?`export const useInboxSourceUnavailable=()=>false;`:
   a.path.endsWith('bounded-contact-messages-view-model')?`export const filterMessageCards=(items)=>items;`:
   a.path.endsWith('NsNetworkFilters')?`export const useDismiss=()=>{};export const usePlace=()=>{};`:
   a.path.endsWith('ns-cover')?`export const nsCoverStyle=()=>undefined;`:
   `module.exports=new Proxy({}, {get:()=>()=>null});`,loader:'tsx',resolveDir:process.cwd()}));
 } }]});
 const mod={exports:{}};new Function('require','module','exports',bundle.outputFiles[0].text)(require,mod,mod.exports);return mod.exports;
}

test('events and inbox numeric placeholders use two digit widths in the actual header presenter',async()=>{
 const css=['kit/tokens.css','kit/ui.css','kit/ns.css','kit/ns-mobile.css','kit/ns-ext-events.css','kit/ns-ext-empty0.css','kit/ns-ext-global.css','kit/ns-mobile-ext-mwg.css','frame.css','product.css'].map(p=>readFileSync(path.resolve('app/(app)/app/orbit-ns',p),'utf8')).join('\n');
 const browser=await chromium.launch();const rows=[];
 try {for(const area of ['events','inbox']){
  const mod=await presenter(area);for(const width of (area==='inbox'?[390,1440]:[1440])){const page=await browser.newPage({viewport:{width,height:900}}),frames={};
  for(const loading of [true,false]){
   let element;
   if(area==='events') {const query={period:'upcoming'};const vm={...mod.pendingEvents(query),head:{going:14,attended:2,next:null},cards:[],mobileCards:[]};element=React.createElement(mod.NsEventsView,{vm,loading,live:true,query,setQuery(){},search:'',setSearch(){}});}
   else {const vm={...mod.PENDING_INBOX,unread:14,threads:[]};element=React.createElement(mod.NsInboxView,{vm,loading,live:null,initialTab:'msg',initialSheet:null,initialThread:false});}
   await page.setContent(`<html data-theme="light"><style>body{margin:0}${css}.ns-root{--ns-font-inter:Arial;--ns-font-jp:sans-serif}</style>${renderToStaticMarkup(element)}</html>`);
   frames[loading?'before':'after']=await page.evaluate(width=>{const b=document.querySelector(width<1024?'.ns-m .mw-sub b':'.ns-d .hm>b')??document.querySelector('.ns-m .mw-sub'),bone=b.querySelector('.bone'),range=document.createRange();range.selectNodeContents(b);const r=(bone??range).getBoundingClientRect();return {width:r.width,height:r.height,headerHeight:document.querySelector(width<1024?'.ns-m .mw-sub':'.ns-d .phd').getBoundingClientRect().height};},width);
  }
  rows.push({page:area,width,...frames});await page.close();}
 }
 if(process.env.LD4_GEOMETRY_OUT){mkdirSync(process.env.LD4_GEOMETRY_OUT,{recursive:true});writeFileSync(path.join(process.env.LD4_GEOMETRY_OUT,'page-numbers.json'),JSON.stringify(rows,null,2));}
 for(const {page,before,after} of rows){assert.ok(Math.abs(before.width-after.width)<=4,`${page}: width ${before.width} → ${after.width}`);assert.ok(Math.abs(before.height-after.height)<=4,`${page}: height`);assert.ok(Math.abs(before.headerHeight-after.headerHeight)<=2,`${page}: header height`);}
 } finally {await browser.close();}
});


test('contact pending statistics reuse their real labels, digit lines and strength dots',async()=>{
 const mod=await presenter('contact');
 const css=['kit/tokens.css','kit/ui.css','kit/ns.css','kit/ns-mobile.css','kit/ns-ext-network.css','frame.css','product.css'].map(p=>readFileSync(path.resolve('app/(app)/app/orbit-ns',p),'utf8')).join('\n');
 const browser=await chromium.launch();const rows=[];
 try {const page=await browser.newPage({viewport:{width:390,height:844}}),frames={};
  for(const loading of [true,false]){
   const html=loading?renderToStaticMarkup(React.createElement(mod.MobileLoading,{backLink:React.createElement('a',{},'Back')})):renderToStaticMarkup(React.createElement(mod.Nums,{vm:{interactions:3,mutual:2,strength:2}}));
   await page.setContent(`<html><style>body{margin:0}${css}.ns-root{--ns-font-inter:Arial;--ns-font-jp:sans-serif}</style><div class="ns-root"><div class="m3 norail refined f1 mw dkB dkB2 ns-m"><div class="mw-v"><div class="card mw-hd c">${html}</div></div></div></div></html>`);
   frames[loading?'before':'after']=await page.evaluate(()=>{const root=document.querySelector('.mw-nums');return {height:root.getBoundingClientRect().height,labels:[...root.querySelectorAll(':scope>div>span:first-child')].map(el=>el.textContent),numbers:[...root.querySelectorAll(':scope>div>b')].map(el=>{const bone=el.querySelector('.bone'),range=document.createRange();range.selectNodeContents(el.querySelector('[data-ns-loading-key]')??el);const r=(bone??range).getBoundingClientRect();return {width:r.width,height:r.height};}),dots:[...root.querySelectorAll('.mw-pips>i')].map(el=>el.getBoundingClientRect().toJSON())};});
   if(process.env.LD4_GEOMETRY_OUT){mkdirSync(process.env.LD4_GEOMETRY_OUT,{recursive:true});await page.locator('.mw-nums').screenshot({path:path.join(process.env.LD4_GEOMETRY_OUT,`contact-${loading?'skeleton':'data'}.png`)});}
  }
  rows.push(frames);if(process.env.LD4_GEOMETRY_OUT)writeFileSync(path.join(process.env.LD4_GEOMETRY_OUT,'contact.json'),JSON.stringify(rows,null,2));
  assert.deepEqual(frames.before.labels,frames.after.labels,'fixed labels appear immediately');
  assert.equal(frames.before.numbers.length,2);assert.equal(frames.before.dots.length,3);
  assert.ok(Math.abs(frames.before.height-frames.after.height)<=2,'statistics height');
  frames.before.numbers.forEach((n,i)=>{assert.ok(Math.abs(n.width-frames.after.numbers[i].width)<=4,'digit width');assert.ok(Math.abs(n.height-frames.after.numbers[i].height)<=4,'digit height');});
  frames.before.dots.forEach((dot,i)=>{assert.equal(dot.width,frames.after.dots[i].width);assert.equal(dot.height,frames.after.dots[i].height);});
 }finally{await browser.close();}
});
