import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
const require=createRequire(path.resolve('package.json'));
const {build}=require('esbuild'), React=require('react'), {renderToStaticMarkup}=require('react-dom/server'), {chromium}=require('playwright');

async function presenter(area) {
 const file=path.resolve(`app/(app)/app/orbit-ns/${area}/Ns${area==='events'?'Events':area==='inbox'?'Inbox':area==='tasks'?'Tasks':'Contact'}Screen.tsx`);
 const source=process.env.LD4_NUMBERS_SOURCE_DIR&&area!=='contact'?readFileSync(path.join(process.env.LD4_NUMBERS_SOURCE_DIR,`LD4c-${path.basename(file,'.tsx')}-candidate.tsx`),'utf8'):area==='tasks'&&process.env.LD4_TASKS_SOURCE?readFileSync(process.env.LD4_TASKS_SOURCE,'utf8'):process.env.LD4_NUMBERS_BEFORE?readFileSync(`/tmp/LD4-${area}-before.tsx`,'utf8'):readFileSync(file,'utf8');
 const extras=area==='events'?'NsEventsView,pendingEvents':area==='inbox'?'NsInboxView,PENDING_INBOX':area==='tasks'?'NsTasksView,PENDING_TASKS':'Nums,MobileLoading,NsContactView';
 const bundle=await build({stdin:{contents:source+`\nexport {${extras}};`,loader:'tsx',resolveDir:path.dirname(file)},bundle:true,packages:'external',format:'cjs',write:false,loader:{'.css':'empty'},jsx:'automatic',logLevel:'silent',plugins:[{name:'boundaries',setup(b){
  b.onResolve({filter:/.*/},a=>{
   if(a.path.startsWith('react')||a.path.endsWith('.css')||/ns-count-skeleton$|ns-loading$|ns-text(?:\.ts)?$|events-copy$|contact-copy$/.test(a.path))return;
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
   a.path.endsWith('ContactDrawer')?`export const useNetworkT=()=>key=>key;`:
   a.path.endsWith('NsNetworkActions')?`export const useNsNetworkActions=()=>({});export const NsNetworkActions=({children})=>children;export const stashNsDeleted=()=>{};`:
   a.path.endsWith('NsContactOverlays')?`export const useNsContactOverlays=()=>({start(){}});`:
   a.path.endsWith('ns-avatar')?`export const Av=()=>null;`:
   a.path.endsWith('inbox-source-live')?`export const useInboxSourceUnavailable=()=>false;`:
   a.path.endsWith('bounded-contact-messages-view-model')?`export const filterMessageCards=(items)=>items;`:
   a.path.endsWith('tasks-live')?`export const NS_TASKS_PAGE_SIZE=20;export const nsTaskClock=()=>({today:'2026-12-02'});export const nsTasksMatchCount=()=>0;export const useNsTasksLive=()=>({});`:
   a.path.endsWith('todo-overlays-live')?`export const useNsTodoOverlays=()=>({layers:()=>({})});`:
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
  const mod=await presenter(area);for(const width of (area==='inbox'?[390,1440]:[1440])){for(const fontSize of (width<1024?[12]:[14,50])){const page=await browser.newPage({viewport:{width,height:900}}),frames={};
  for(const loading of [true,false]){
   let element;
   if(area==='events') {const query={period:'upcoming'};const vm={...mod.pendingEvents(query),head:{going:14,attended:2,next:null},cards:[],mobileCards:[]};element=React.createElement(mod.NsEventsView,{vm,loading,live:true,query,setQuery(){},search:'',setSearch(){}});}
   else {const vm={...mod.PENDING_INBOX,unread:14,threads:[]};element=React.createElement(mod.NsInboxView,{vm,loading,live:null,initialTab:'msg',initialSheet:null,initialThread:false});}
   await page.setContent(`<html data-theme="light"><style>body{margin:0}${css}.ns-root{--ns-font-inter:Arial;--ns-font-jp:sans-serif}html body .ns-root .m3.ns-d .main3 > .phd .hm b{font-size:${fontSize}px!important;line-height:${fontSize+8}px!important}</style>${renderToStaticMarkup(element)}</html>`);
   frames[loading?'before':'after']=await page.evaluate(width=>{const b=document.querySelector(width<1024?'.ns-m .mw-sub b':'.ns-d .hm>b')??document.querySelector('.ns-m .mw-sub'),bone=b.querySelector('.bone'),range=document.createRange();range.selectNodeContents(b);const r=(bone??range).getBoundingClientRect();return {width:r.width,height:r.height,y:r.y,font:getComputedStyle(b).font,headerHeight:document.querySelector(width<1024?'.ns-m .mw-sub':'.ns-d .phd').getBoundingClientRect().height};},width);
  }
  rows.push({page:area,width,fontSize,...frames});await page.close();}}
 }
 if(process.env.LD4_GEOMETRY_OUT){mkdirSync(process.env.LD4_GEOMETRY_OUT,{recursive:true});writeFileSync(path.join(process.env.LD4_GEOMETRY_OUT,'page-numbers.json'),JSON.stringify(rows,null,2));}
 for(const {page,before,after} of rows){assert.ok(Math.abs(before.width-after.width)<=4,`${page}: width ${before.width} → ${after.width}`);assert.ok(Math.abs(before.height-after.height)<=4,`${page}: height`);assert.ok(Math.abs(before.y-after.y)<=2,`${page}: digit baseline`);assert.ok(Math.abs(before.headerHeight-after.headerHeight)<=2,`${page}: header height`);}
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


test('task today count keeps the two-digit line box instead of a two-em block', async () => {
 const mod=await presenter('tasks');
 const css=['kit/tokens.css','kit/ui.css','kit/ns.css','kit/ns-mobile.css','frame.css','product.css'].map(p=>readFileSync(path.resolve('app/(app)/app/orbit-ns',p),'utf8')).join('\n');
 const browser=await chromium.launch();
 try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const cases=[];
  for(const fontSize of [14,50]) {
  const frames={};
  for(const loading of [true,false]) {
   const vm={...mod.PENDING_TASKS,head:{today:14,overdue:0,todayOnly:14,doneWeek:null},rows:[]};
   const element=React.createElement(mod.NsTasksView,{vm,loading,live:null,scope:'all',setScope(){},search:'',setSearch(){},initialSheet:null,initialAdd:false});
   await page.setContent(`<html><style>body{margin:0}${css}.ns-root{--ns-font-inter:Arial;--ns-font-jp:sans-serif}html body .ns-root .m3.ns-d .main3 > .phd .hm b{font-size:${fontSize}px!important;line-height:${fontSize+8}px!important}</style>${renderToStaticMarkup(element)}</html>`);
   frames[loading?'before':'after']=await page.evaluate(()=>{
    const header=document.querySelector('.ns-d .phd'),count=header.querySelector('.hm>b'),bone=count.querySelector('.bone'),range=document.createRange();range.selectNodeContents(count);const rect=(bone??range).getBoundingClientRect(),unit=header.querySelector('.u').getBoundingClientRect();
    return {width:rect.width,height:rect.height,y:rect.y,unitX:unit.x,headerHeight:header.getBoundingClientRect().height};
   });
  }
  cases.push({fontSize,...frames});
  if(process.env.LD4_GEOMETRY_OUT){mkdirSync(process.env.LD4_GEOMETRY_OUT,{recursive:true});writeFileSync(path.join(process.env.LD4_GEOMETRY_OUT,'task-number.json'),JSON.stringify(cases,null,2));}
  assert.ok(Math.abs(frames.before.width-frames.after.width)<=4,`task count width ${frames.before.width} → ${frames.after.width}`);
  assert.ok(Math.abs(frames.before.height-frames.after.height)<=4,'task count height');
  assert.ok(Math.abs(frames.before.y-frames.after.y)<=2,'task digit baseline');
  assert.ok(Math.abs(frames.before.unitX-frames.after.unitX)<=2,'task count unit must stay in place');
  assert.ok(Math.abs(frames.before.headerHeight-frames.after.headerHeight)<=2,'task header height');
  }
 }finally{await browser.close();}
});


test('contact desktop cold read shows the fixed profile and timeline instead of an empty shell', async () => {
 const mod=await presenter('contact');
 const html=renderToStaticMarkup(React.createElement(mod.NsContactView,{vm:null,state:'loading',live:null,initialSheet:null,initialToast:null}));
 const browser=await chromium.launch();
 try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const css=['kit/tokens.css','kit/ui.css','kit/ns.css','kit/ns-mobile.css','frame.css','product.css'].map(p=>readFileSync(path.resolve('app/(app)/app/orbit-ns',p),'utf8')).join('\n');
  await page.setContent(`<style>body{margin:0}${css}</style>${html}`);
  const read=await page.evaluate(()=>{const root=document.querySelector('.ns-d'),profile=root.querySelector('.card.pf'),avatar=profile?.querySelector('.avM.xl'),title=root.querySelector('.grid .ch b');return{profile:profile?.getBoundingClientRect().toJSON(),avatar:avatar?.getBoundingClientRect().toJSON(),title:title?.textContent,bones:root.querySelectorAll('.bone').length};});
  assert.ok(read.profile?.height>0,'profile frame is present before the read completes');
  assert.equal(read.avatar.width,read.avatar.height,'profile avatar stays circular');
  assert.ok(read.bones>0,'the fixed profile contains skeleton data slots');
  assert.equal(read.title,'やりとり','timeline title is real text in the first frame');
 } finally {await browser.close();}
});
