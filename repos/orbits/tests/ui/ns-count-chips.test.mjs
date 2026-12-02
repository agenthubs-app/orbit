import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
const require=createRequire(path.resolve('package.json'));
const {build}=require('esbuild'), React=require('react'), {renderToStaticMarkup}=require('react-dom/server'), {chromium}=require('playwright');

async function presenter(area) {
 const paths={count:'ns-count-skeleton.tsx',events:'events/NsEventsScreen.tsx',tasks:'tasks/NsTasksScreen.tsx',inbox:'inbox/NsInboxScreen.tsx',going:'events/going/NsGoingScreen.tsx',people:'events/people/NsPeopleScreen.tsx',widgets:'home/HomeWidgets.tsx',frame:'tasks/task-frame.tsx',filters:'network/NsNetworkFilters.tsx'};
 const file=path.resolve('app/(app)/app/orbit-ns',paths[area]);
 const source=process.env.U2_BEFORE?readFileSync(`/private/tmp/orbit-U2/before/${area}.tsx`,'utf8'):readFileSync(file,'utf8');
 const extras={events:'NsEventsView,pendingEvents',tasks:'NsTasksView,PENDING_TASKS',inbox:'NsInboxView,PENDING_INBOX',people:'PeopleLoading,PeopleView'}[area];
 const bundle=await build({stdin:{contents:source+(extras?`\nexport {${extras}};`:""),loader:'tsx',resolveDir:path.dirname(file)},bundle:true,packages:'external',format:'cjs',write:false,loader:{'.css':'empty'},jsx:'automatic',logLevel:'silent',plugins:[{name:'boundaries',setup(b){
  b.onResolve({filter:/.*/},a=>{
   if(a.path.endsWith('home-widgets-model')||a.path==='zod'||a.path.includes('/copy/')||a.path.startsWith('react')||a.path.endsWith('.css')||/ns-count-skeleton$|ns-loading$|ns-text(?:\.ts)?$|[a-z-]+-copy$|ev-parts$/.test(a.path))return;
   return {path:a.path,namespace:'stub'};
  });
  b.onLoad({filter:/.*/,namespace:'stub'},a=>({contents:
   a.path.endsWith('NsShell')?`export const NsShell=({main,mobile,rootClass=''})=><div className={'ns-root '+rootClass}><div className="m3 norail refined dkB dkB2 f1 ns-d"><aside className="side3"/><section className="main3">{main}</section></div><div className="m3 norail refined f1 mw dkB dkB2 ns-m"><div className="mw-v">{mobile}</div></div></div>;`:
   a.path.endsWith('ns-ui')?`import {nsText} from ${JSON.stringify(path.resolve('app/(app)/app/orbit-ns/ns-text.ts'))};export const NS_LIST_SEP={ja:'・',zh:'、',en:', '};export const useNsText=()=>(t,p)=>nsText(t,globalThis.U2_LANGUAGE??'ja',p);export const I=()=>null;`:
   a.path.endsWith('orbit-language-context')?`export const useOrbitLanguage=()=>({language:'ja'});`:
   a.path==='next/navigation'?`export const useRouter=()=>({push(){}});export const useSearchParams=()=>new URLSearchParams();`:
   a.path==='next/link'?`export default ({children,...props})=><a {...props}>{children}</a>;`:
   a.path.endsWith('events-live')?`export const NS_EVENTS_DEFAULT_QUERY={period:'upcoming'};export const nsEventsMatchCount=()=>0;export const useNsEventsLive=()=>({vm:null});`:
   a.path.endsWith('ns-overlay')?`export const go=()=>({});export const J=()=>null;export const useMobile=()=>false;export const NsModal=()=>null;export const NsSheet=()=>null;`:
   a.path.endsWith('network-model')?`export const STAGE_OPTIONS=[],MET_OPTIONS=[],DENSITY_OPTIONS=[],TOP_INDUSTRIES=[];export const topFacetOptions=()=>[{key:'x',count:4}];export const industryOptionLabel=()=> 'Industry';export const toggle=()=>[];`:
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


const css=['kit/tokens.css','kit/ui.css','kit/ns.css','kit/ns-mobile.css','kit/ns-ext-events.css','kit/ns-ext-empty0.css','kit/ns-ext-task.css','frame.css','product.css'].map(p=>readFileSync(path.resolve('app/(app)/app/orbit-ns',p),'utf8')).join('\n');

test('event attended pill and tab count occupy their resolved slots while reads are pending',async()=>{
 const mod=await presenter('events'),browser=await chromium.launch();
 try{for(const theme of ['light','dark']){const page=await browser.newPage({viewport:{width:1440,height:900}});const frames={};
 for(const loading of [true,false]){
  /* 12-02 用户定：页面默认すべて；底层 discover 仍用 upcoming。 */ const query={period:'upcoming'},vm=loading?mod.pendingEvents(query):{...mod.pendingEvents(query),head:{going:14,attended:4,next:null},tabCount:4,cards:[],mobileCards:[]};
  const element=React.createElement(mod.NsEventsView,{vm,loading,live:true,all:true,query,setQuery(){},search:'',setSearch(){}});
  await page.setContent(`<html data-theme="${theme}"><style>body{margin:0}${css}</style>${renderToStaticMarkup(element)}</html>`);
  frames[loading?'pending':'ready']=await page.evaluate(()=>['.ns-d .hm>.pill','.ns-d .seg3>span:nth-child(2)>i','.ns-d .seg3>span:nth-child(3)'].map(selector=>{const el=document.querySelector(selector);return el?{selector,x:el.getBoundingClientRect().x,y:el.getBoundingClientRect().y,width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,bone:!!el.querySelector('.bone')}:null;}));
 }
 assert.ok(frames.pending.every(Boolean),'both chips must already exist during loading');
 for(let i=0;i<3;i++){for(const key of ['x','y','width','height'])assert.ok(Math.abs(frames.pending[i][key]-frames.ready[i][key])<=1,`${theme} slot ${i} ${key}: ${frames.pending[i][key]} -> ${frames.ready[i][key]}`);if(i<2)assert.ok(frames.pending[i].bone);}
 await page.close();}
 }finally{await browser.close();}
});

test('task completion pill is a skeleton rather than a fabricated zero during loading',async()=>{
 const mod=await presenter('tasks'),browser=await chromium.launch();
 try{const page=await browser.newPage({viewport:{width:1440,height:900}});
 const vm={...mod.PENDING_TASKS,rows:[]};const element=React.createElement(mod.NsTasksView,{vm,loading:true,live:null,scope:'all',setScope(){},search:'',setSearch(){},initialSheet:null,initialAdd:false});
 await page.setContent(`<style>${css}</style>${renderToStaticMarkup(element)}`);
 const pill=page.locator('.ns-d .hm>.pill');assert.equal(await pill.count(),1);assert.equal(await pill.locator('.bone').count(),1);assert.equal((await pill.innerText()).trim(),'');
 }finally{await browser.close();}
});


test('secondary Task header and inbox week pill reserve counts during loading',async()=>{
 const frame=await presenter('frame'),inbox=await presenter('inbox'),browser=await chromium.launch();
 try{const p=await browser.newPage();
 for(const element of [React.createElement(frame.NsTaskHeadD,{tab:'calendar',head:null,openTotal:null}),React.createElement(inbox.NsInboxView,{vm:inbox.PENDING_INBOX,loading:true,live:null,initialTab:'msg',initialSheet:null,initialThread:false})]){
  await p.setContent(`<style>${css}</style><div class="ns-root"><div class="m3 ns-d">${renderToStaticMarkup(element)}</div></div>`);
  assert.ok(await p.locator('.hm>.pill .bone').count()>0);assert.ok(await p.locator('.seg3 i .bone').count()>0);
 }
 }finally{await browser.close();}
});

test('home optional count slots resolve to content width on desktop and mobile in three languages',async()=>{
 const {HomeWidgetCard}=await presenter('widgets'),browser=await chromium.launch();
 try{for(const mobile of [false,true])for(const language of ['ja','zh','en'])for(const theme of ['light','dark']){
  globalThis.U2_LANGUAGE=language;const p=await browser.newPage({viewport:{width:mobile?390:1440,height:900}}),frames={};
  for(const loading of [true,false]){
   const value={key:'pending',total:4,items:[{key:'x',title:'Fixture',icon:'sparkle',mobileIcon:'sparkle',src:'source'}]};
   const element=React.createElement(HomeWidgetCard,{widget:'pending',mobile,state:loading?{kind:'loading'}:{kind:'ready',value},retry(){},actions:{}});
   await p.setContent(`<html data-theme="${theme}"><style>${css}</style><div class="ns-root"><div class="m3 ${mobile?'mw':''}" style="display:block;width:100%">${renderToStaticMarkup(element)}</div></div></html>`);
   frames[loading?'pending':'ready']=await p.locator('[data-ns-count-slot]').evaluate(el=>{const range=document.createRange();range.selectNodeContents(el.lastElementChild);return {rect:el.getBoundingClientRect().toJSON(),contentWidth:range.getBoundingClientRect().width,bone:!!el.querySelector('.bone')};});
  }
  assert.ok(frames.pending.bone);assert.ok(Math.abs(frames.ready.rect.width-frames.ready.contentWidth)<=0.1,`resolved content width: ${JSON.stringify(frames.ready)}`);for(const key of ['x','y','height'])assert.ok(Math.abs(frames.pending.rect[key]-frames.ready.rect[key])<=1,`${mobile}/${language}/${theme}/${key}: ${JSON.stringify(frames)}`);
  await p.close();
 }
 }finally{delete globalThis.U2_LANGUAGE;await browser.close();}
});

test('people filter chips render their real labels and skeleton counts before the roster arrives',async()=>{
 const {PeopleLoading}=await presenter('people'),browser=await chromium.launch();
 try{for(const width of [1440,390]){const p=await browser.newPage({viewport:{width,height:900}});
 await p.setContent(`<style>${css}</style>${renderToStaticMarkup(React.createElement(PeopleLoading,{back:'Events',eventId:'e'}))}`);
 assert.equal(await p.locator(width===1440?'.ns-d .seg3 i .bone':'.ns-m .mw-choice .bone').count(),3);await p.close();}
 }finally{await browser.close();}
});


test('network filters use the explicit pending flag for desktop, mobile and source counts',async()=>{
 const mod=await presenter('filters'),browser=await chromium.launch();
 const applied={statuses:[],industries:[],mets:[],densities:[],tiers:[],chips:[]};
 const props={open:true,onClose(){},applied,onApply(){},summary:null,total:4,query:'',tab:'all',live:false,tr:v=>typeof v==='string'?v:v.ja,loading:true,anchor:{current:null}};
 try{const p=await browser.newPage();for(const element of [React.createElement(mod.NsFilterPopover,props),React.createElement(mod.NsFilterSheet,{...props,tabs:{all:4,goal:4,follow:4},onTab(){}}),React.createElement(mod.NsSourceMenu,{...props,value:null,onChange(){},allLabel:'All'})]){
  await p.setContent(`<style>${css}</style><div class="ns-root"><div class="m3 mw">${renderToStaticMarkup(element)}</div></div>`);
  assert.ok(await p.locator('em [data-ns-count-slot][aria-busy="true"] .bone').count()>0);
 }
 }finally{await browser.close();}
});


test('count sample reserves width only while loading and resolved width equals content width',async()=>{
 const {NsCountSkeleton}=await presenter('count'),browser=await chromium.launch();
 try{for(const width of [1440,390])for(const theme of ['light','dark']){
  const p=await browser.newPage({viewport:{width,height:900}});
  for(const [sample,content] of [['00',0],['00',8],['00',48],['00',128],['00',''],['00件','4件'],['00 人','4 人'],['00 items','4 items']]){
   for(const loading of [true,false,true]){
    const element=React.createElement(NsCountSkeleton,{loading,sample},content);
    await p.setContent(`<html data-theme="${theme}"><style>${css}</style><div class="ns-root"><div class="m3"><div class="ptabs"><span class="seg3"><span>Count <i>${renderToStaticMarkup(element)}</i></span><span>Next</span></span></div></div></div></html>`);
    const slot=p.locator('[data-ns-count-slot]');
    const metrics=await slot.evaluate(el=>{const range=document.createRange();range.selectNodeContents(el.lastElementChild);return {width:el.getBoundingClientRect().width,contentWidth:range.getBoundingClientRect().width,boneWidth:el.querySelector('.bone')?.getBoundingClientRect().width};});
    assert.equal(await slot.getAttribute('aria-busy'),loading?'true':null);
    if(loading){
     assert.equal((await slot.innerText()).trim(),'');
     assert.ok(metrics.width>0&&Math.abs(metrics.width-metrics.boneWidth)<=0.1,'loading sample still fills the reserved width');
    }else{
     assert.equal(await slot.innerText(),String(content));
     assert.ok(Math.abs(metrics.width-metrics.contentWidth)<=0.1,`${width}/${theme}/${sample}/${content}: ${JSON.stringify(metrics)}`);
     assert.equal(await slot.locator('.bone').count(),0);
    }
   }
  }
  await p.close();
 }}finally{await browser.close();}
});
