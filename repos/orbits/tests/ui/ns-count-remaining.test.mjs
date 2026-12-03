import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
const require=createRequire(path.resolve('package.json'));
const {build}=require('esbuild'), React=require('react'), {renderToStaticMarkup}=require('react-dom/server'), {chromium}=require('playwright');

async function presenter(area) {
 const paths={plan:'tasks/plan/NsPlanScreen.tsx',venue:'events/venue/NsVenueScreen.tsx',analysis:'analysis/NsAnalysisScreen.tsx',events:'events/NsEventsScreen.tsx',tasks:'tasks/NsTasksScreen.tsx',inbox:'inbox/NsInboxScreen.tsx',going:'events/going/NsGoingScreen.tsx',people:'events/people/NsPeopleScreen.tsx',widgets:'home/HomeWidgets.tsx',frame:'tasks/task-frame.tsx',filters:'network/NsNetworkFilters.tsx'};
 const file=path.resolve('app/(app)/app/orbit-ns',paths[area]);
 const source=readFileSync(process.env.U2_REMAINING_BEFORE?path.join('/private/tmp/orbit-U2/resume/before/source',paths[area]):file,'utf8');
 const extras={venue:'Loading,desktopView,mobileView',events:'NsEventsView,pendingEvents',tasks:'NsTasksView,PENDING_TASKS',inbox:'NsInboxView,PENDING_INBOX',people:'PeopleLoading,PeopleView'}[area];
 const bundle=await build({stdin:{contents:source+(extras?`\nexport {${extras}};`:""),loader:'tsx',resolveDir:path.dirname(file)},bundle:true,packages:'external',format:'cjs',write:false,loader:{'.css':'empty'},jsx:'automatic',logLevel:'silent',plugins:[{name:'boundaries',setup(b){
  b.onResolve({filter:/.*/},a=>{
   if(a.path.endsWith('home-widgets-model')||a.path==='zod'||a.path.includes('/copy/')||a.path.startsWith('react')||a.path.endsWith('.css')||/plan-vm$|ns-count-skeleton$|ns-loading$|ns-text(?:\.ts)?$|[a-z-]+-copy$|ev-parts$/.test(a.path))return;
   return {path:a.path,namespace:'stub'};
  });
  b.onLoad({filter:/.*/,namespace:'stub'},a=>({contents:
   a.path.endsWith('task-frame')?`export const TASK_RCOL={};export const I=()=>null;export const NsInputOverlay=()=>null;export const NsTaskHeadD=()=>null;export const NsTaskTopM=()=>null;export const go=()=>({});`:
   a.path.endsWith('review-model')?`export const splitGoalAmount=()=>({base:'',amount:null});export const joinGoalAmount=()=>'';`:
   a.path.endsWith('analysis-live')?`export const TIER_TEXT={};export const readAnalysisPeople=()=>null;export const analysisPerson=()=>null;export const useNsAnalysisLive=()=>({vm:globalThis.U2_ANALYSIS_VM??null,dormant:{pending:globalThis.U2_DORMANT_PENDING,goPage(){},more(){},hasMore:false}});`:
   a.path.endsWith('analysis-labels')?`export const useAnalysisT=()=>key=>key;`:
   a.path.endsWith('NsShell')?`export const NsShell=({main,mobile,rootClass=''})=><div className={'ns-root '+rootClass}><div className="m3 norail refined dkB dkB2 f1 ns-d"><aside className="side3"/><section className="main3">{main}</section></div><div className="m3 norail refined f1 mw dkB dkB2 ns-m"><div className="mw-v">{mobile}</div></div></div>;`:
   a.path.endsWith('ns-ui')?`import {nsText} from ${JSON.stringify(path.resolve('app/(app)/app/orbit-ns/ns-text.ts'))};export const NS_LIST_SEP={ja:'・',zh:'、',en:', '};export const useNsText=()=>(t,p)=>nsText(t,globalThis.U2_LANGUAGE??'ja',p);export const I=()=>null;export const NsT=()=>null;`:
   a.path.endsWith('orbit-language-context')?`export const useOrbitLanguage=()=>({language:'ja'});`:
   a.path==='next/navigation'?`export const useRouter=()=>({push(){}});export const useSearchParams=()=>new URLSearchParams('view=live&tab=notifications');`:
   a.path==='next/link'?`export default ({children,...props})=><a {...props}>{children}</a>;`:
   a.path.endsWith('events-live')?`export const NS_EVENTS_DEFAULT_QUERY={period:'upcoming'};export const nsEventsMatchCount=()=>0;export const useNsEventsLive=()=>({vm:null});`:
   a.path.endsWith('ns-overlay')?`export const go=()=>({});export const J=()=>null;export const useMobile=()=>false;export const useEscape=()=>{};export const NsSelect=()=>null;export const NsModal=()=>null;export const NsSheet=()=>null;`:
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
   a.path.endsWith('ns-cover')?`export const nsCoverStyle=()=>undefined;export const nsCoverImageProps=()=>({});`:
   `module.exports=new Proxy({}, {get:()=>()=>null});`,loader:'tsx',resolveDir:process.cwd()}));
 } }]});
 const mod={exports:{}};new Function('require','module','exports',bundle.outputFiles[0].text)(require,mod,mod.exports);return mod.exports;
}


const css=['kit/tokens.css','kit/ui.css','kit/ns.css','kit/ns-mobile.css','kit/ns-ext-events.css','kit/ns-ext-empty0.css','kit/ns-ext-task.css','kit/ns-ext-network.css','kit/ns-mobile-ext-mwn2.css','kit/ns-mobile-ext-mwt2.css','frame.css','product.css'].map(p=>readFileSync(path.resolve('app/(app)/app/orbit-ns',p),'utf8')).join('\n');


for (const area of ['inbox','plan','venue','analysis']) test(`${area} unknown counts reserve two digits and a typical conditional section`,async()=>{
 const mod=await presenter(area),browser=await chromium.launch();
 try {for(const width of [1440,390])for(const theme of ['light','dark'])for(const language of ['ja','zh','en']){
  globalThis.U2_LANGUAGE=language;
  let element;
  if(area==='inbox')element=React.createElement(mod.NsInboxLoading);
  if(area==='plan')element=React.createElement(mod.NsPlanScreen,{fixture:{state:'loading',designOnly:false,side:null,plan:null,none:null}});
  if(area==='venue')element=React.createElement(mod.Loading,{eventId:'fixture'});
  if(area==='analysis')element=React.createElement(mod.NsAnalysisScreen,{view:null,snapshot:null,evidenceNames:{},nowIso:'2026-12-02T00:00:00Z',initialTab:'opportunities'});
  const p=await browser.newPage({viewport:{width,height:900}});
  await p.setContent(`<html data-theme="${theme}"><style>body{margin:0}${css}</style>${renderToStaticMarkup(element)}</html>`);
  const root=p.locator(width===1440?'.ns-d':'.ns-m');
  const selector=area==='inbox'?(width===1440?'.listcard>.ch .cnt3 [data-ns-count-slot]':'.mw-sec [data-ns-count-slot]'):'[data-ns-count-slot]';
  const slots=root.locator(selector);
  assert.ok(await slots.count()>0,`${area}/${width}/${language}: pending count missing`);
  for(const slot of await slots.all()){
   assert.equal(await slot.getAttribute('aria-busy'),'true');
   assert.equal((await slot.innerText()).trim(),'','unknown count cannot appear as 0');
   const m=await slot.evaluate(el=>{const bone=el.querySelector('.bone'),r=el.getBoundingClientRect(),s=getComputedStyle(el);const probe=document.createElement('span');probe.style.font=s.font;probe.textContent='00';document.body.append(probe);const w=probe.getBoundingClientRect().width;probe.remove();return{width:r.width,probe:w,bone:!!bone,h:bone?.getBoundingClientRect().height};});
   assert.ok(m.bone&&m.h>0);assert.ok(m.width>=m.probe-1,'two digit width');
  }
  if(area==='inbox')assert.equal(await root.locator(width===1440?'.dec[aria-busy]':'.mw-nudge[aria-busy]').count(),1);
  if(area==='plan'||area==='analysis')assert.equal(await root.locator('.card[aria-busy]').count(),1);
  if(area==='venue')assert.equal(await slots.count(),2);
  await p.close();
 }}finally{delete globalThis.U2_LANGUAGE;await browser.close();}
});

test('analysis async dormant count replaces its reserved slot and an empty result removes the typical card',async()=>{
 const mod=await presenter('analysis'),browser=await chromium.launch();
 const vm={state:'open',sub:null,ctx:null,hasPlan:false,locked:null,reference:null,ai:null,tiers:null,industry:{bars:[],hint:{ja:'',zh:'',en:''},max:1,total:0,mode:'pct'},seniority:null,met:null,sample:null,needs:null,seek:null,observations:[],opp:{cards:[],todos:[],dormant:null},insight:{list:null,trends:[]}};
 try{for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:900}}),metrics={};
  for(const pending of [true,false]){
   globalThis.U2_ANALYSIS_VM={...vm,opp:{...vm.opp,dormant:pending?null:{total:4,people:[],mobilePeople:[],paging:{page:1,pages:1,from:0,to:0,total:4}}}};globalThis.U2_DORMANT_PENDING=pending;
   await p.setContent(`<style>${css}</style>${renderToStaticMarkup(React.createElement(mod.NsAnalysisScreen,{view:null,snapshot:null,evidenceNames:{},nowIso:'2026-12-02T00:00:00Z',initialTab:'opportunities'}))}`);
   const slot=p.locator(width===1440?'.ns-d .nw2-grid>.col:nth-child(2) [data-ns-count-slot]':'.ns-m .cnt3 [data-ns-count-slot]');
   assert.equal(await slot.count(),1);metrics[pending?'pending':'ready']=await slot.boundingBox();
   assert.equal(await slot.getAttribute('aria-busy'),pending?'true':null);
   if(!pending){const contentWidth=await slot.evaluate(el=>{const range=document.createRange();range.selectNodeContents(el.lastElementChild);return range.getBoundingClientRect().width;});assert.ok(Math.abs(metrics.ready.width-contentWidth)<=0.1,'resolved count width equals content width');}
  }
  assert.ok(metrics.ready.width<metrics.pending.width,'resolved single digit releases the two digit reservation');
  for(const key of ['x','y','height'])assert.ok(Math.abs(metrics.pending[key]-metrics.ready[key])<=1,`${width}/${key}: ${JSON.stringify(metrics)}`);
  globalThis.U2_ANALYSIS_VM=vm;globalThis.U2_DORMANT_PENDING=false;
  await p.setContent(renderToStaticMarkup(React.createElement(mod.NsAnalysisScreen,{view:null,snapshot:null,evidenceNames:{},nowIso:'2026-12-02T00:00:00Z',initialTab:'opportunities'})));
  assert.equal(await p.locator('[data-ns-count-slot]').count(),0,'resolved zero does not remain busy');await p.close();
 }}finally{delete globalThis.U2_ANALYSIS_VM;delete globalThis.U2_DORMANT_PENDING;await browser.close();}
});
