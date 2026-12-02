import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
const require=createRequire(path.resolve('package.json'));
const {build}=require('esbuild'), React=require('react'), {act,create}=require('react-test-renderer');

async function load(){
 const file=path.resolve('app/(app)/app/orbit-ns/events/NsEventsScreen.tsx');
 const out=await build({stdin:{contents:readFileSync(file,'utf8')+'\nexport {NsEventsLiveScreen,queryFrom,queryUrl};',loader:'tsx',resolveDir:path.dirname(file)},bundle:true,packages:'external',format:'cjs',write:false,jsx:'automatic',loader:{'.css':'empty'},plugins:[{name:'event-boundaries',setup(b){
  b.onResolve({filter:/.*/},a=>{if(a.path.startsWith('react')||a.path.endsWith('.css')||/ns-text(?:\.ts)?$|ns-count-skeleton$|ns-loading$|events-copy$/.test(a.path))return;return{path:a.path,namespace:'fixture'};});
  b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:
   a.path==='next/navigation'?`const router={push(){},replace(url){globalThis.e1Url=url;}};export const useRouter=()=>router;export const useSearchParams=()=>new URLSearchParams(globalThis.e1Search??'');`:
   a.path.endsWith('NsShell')?`export const NsShell=({main,mobile,mobileOverlay})=><div>{main}{mobile}{mobileOverlay}</div>;`:
   a.path.endsWith('ns-ui')?`import {nsText} from ${JSON.stringify(path.resolve('app/(app)/app/orbit-ns/ns-text.ts'))};export const NS_LIST_SEP={ja:'・',zh:'、',en:', '};export const useNsText=()=>(x,p)=>nsText(x,'ja',p);export const I=()=>null;`:
   a.path.endsWith('orbit-language-context')?`export const useOrbitLanguage=()=>({language:'ja'});`:
   a.path.endsWith('events-live')?`export const NS_EVENTS_DEFAULT_QUERY={period:'upcoming'};export const nsEventsMatchCount=async()=>5;export const useNsEventsLive=(query,search,all)=>{globalThis.e1Read={query,search,all};return{vm:null}};`:
   a.path.endsWith('ns-overlay')?`export const useMobile=()=>false;export const useEscape=()=>{};export const NsSelect=()=>null;`:
   a.path==='next/link'?`export default ({children,...p})=><a {...p}>{children}</a>;`:
   a.path.endsWith('NsNetworkFilters')?`export const usePlace=()=>{};export const useDismiss=()=>{};`:
   a.path.endsWith('ns-cover')?`export const nsCoverStyle=()=>undefined;`:
   `module.exports=new Proxy({}, {get:()=>()=>null});`,loader:'tsx',resolveDir:process.cwd()}));
 }}]});
 const mod={exports:{}};new Function('require','module','exports',out.outputFiles[0].text)(require,mod,mod.exports);return mod.exports;
}

// 12-02 用户定：默认すべて；默认的底层 discover 仍是 upcoming + 回答中的 past。
test('route loading highlights the same period as the resolved page (12-02 user decision)',async()=>{
 const mod=await load(),oldWindow=globalThis.window;let tree;globalThis.window={setTimeout,clearTimeout,addEventListener(){},removeEventListener(){}};
 try{for(const [search,label] of [['','すべて'],['period=all','すべて'],['period=upcoming','これから'],['period=past','開催済み']]){
  globalThis.e1Search=search;
  act(()=>{tree=create(React.createElement(mod.NsEventsLoading));});
  const selected=tree.root.findAll(n=>['tab','button'].includes(n.props.role)&&(n.props['aria-selected']||n.props['aria-pressed'])&&['これから','開催済み','すべて'].includes(n.props.children));
  assert.equal(selected.length,2);assert.ok(selected.every(n=>n.props.children===label));
  act(()=>tree.unmount());tree=undefined;
 }}finally{if(tree)act(()=>tree.unmount());globalThis.window=oldWindow;delete globalThis.e1Search;}
});

test('default and explicit periods round-trip; desktop/mobile chips and sheet clear preserve all semantics',async()=>{
 const mod=await load(),oldWindow=globalThis.window;globalThis.window={setTimeout,clearTimeout,addEventListener(){},removeEventListener(){}};
 let tree;
 try{
  for(const [search,all,period] of [['',true,'upcoming'],['period=all',true,'upcoming'],['period=upcoming',false,'upcoming'],['period=past',false,'past']]){
   globalThis.e1Search=search;act(()=>{tree=create(React.createElement(mod.NsEventsLiveScreen));});
   assert.equal(globalThis.e1Read.all,all);assert.equal(globalThis.e1Read.query.period,period);
   const url=mod.queryUrl(globalThis.e1Read.query,'',all);
   assert.equal(url,all?'/app/events':`/app/events?period=${period}`);
   act(()=>tree.unmount());
  }
  globalThis.e1Search='';act(()=>{tree=create(React.createElement(mod.NsEventsLiveScreen));});
  const tabs=()=>tree.root.findAll(n=>['tab','button'].includes(n.props.role)&&['これから','開催済み','すべて'].includes(n.props.children));
  assert.equal(tabs().filter(n=>(n.props['aria-selected']||n.props['aria-pressed'])).every(n=>n.props.children==='すべて'),true);
  for(const index of [0,1]){
   act(()=>tabs().filter(n=>n.props.children==='開催済み')[index].props.onClick());
   assert.equal(globalThis.e1Read.all,false);assert.equal(globalThis.e1Read.query.period,'past');
   act(()=>tabs().filter(n=>n.props.children==='すべて')[index].props.onClick());
   assert.equal(globalThis.e1Read.all,true);assert.equal(globalThis.e1Read.query.period,'upcoming');
  }
  act(()=>tree.root.findAll(n=>n.props['aria-label']==='絞り込み')[0].props.onClick());
  const periodChip=()=>tree.root.findAll(n=>n.props.role==='checkbox'&&n.props.children==='これから')[0];
  assert.equal(periodChip().props['aria-checked'],false);
  act(()=>periodChip().props.onClick());
  const apply=()=>tree.root.findAll(n=>n.type==='span'&&n.props.className==='btnP'&&typeof n.props.children==='string'&&n.props.children.endsWith('件を表示'))[0];
  act(()=>apply().props.onClick());assert.equal(globalThis.e1Read.all,false);
  act(()=>tree.root.findAll(n=>n.props['aria-label']==='絞り込み')[0].props.onClick());
  act(()=>tree.root.findAll(n=>n.type==='span'&&n.props.children==='クリア')[0].props.onClick());
  act(()=>apply().props.onClick());assert.equal(globalThis.e1Read.all,true);
  await act(async()=>{await new Promise(r=>setTimeout(r,350));});assert.equal(globalThis.e1Url,'/app/events');
  act(()=>tree.unmount());
  globalThis.e1Search='period=upcoming&areas=tokyo';act(()=>{tree=create(React.createElement(mod.NsEventsLiveScreen));});
  assert.equal(globalThis.e1Read.all,false);assert.deepEqual(globalThis.e1Read.query.areas,['tokyo']);
 }finally{if(tree)act(()=>tree.unmount());globalThis.window=oldWindow;for(const k of ['e1Search','e1Read','e1Url'])delete globalThis[k];}
});

test('real live mapper includes past cards without a recent-ended divider in All',async()=>{
 const file=path.resolve('app/(app)/app/orbit-ns/events/events-live.ts');
 const result=await build({entryPoints:[file],bundle:true,packages:'external',format:'cjs',write:false,plugins:[{name:'live-read-boundaries',setup(b){
  b.onResolve({filter:/(?:use-home-resource|orbit-language-context|events-model|journey-api)$/},a=>({path:a.path,namespace:'live-test'}));
  b.onLoad({filter:/.*/,namespace:'live-test'},a=>({contents:
   a.path.endsWith('use-home-resource')?`export const useHomeResource=path=>({kind:'ready',data:path.includes('/discover')?globalThis.e1Discover:path.includes('/mine')?{items:[],upcomingCount:0}:null});`:
   a.path.endsWith('orbit-language-context')?`export const useOrbitLanguage=()=>({language:'ja'});`:
   a.path.endsWith('events-model')?`export const nextGoing=()=>null;`:
   `export const discoverQueryString=q=>new URLSearchParams(q).toString();`,loader:'ts'}));
 }}]});
 const mod={exports:{}};new Function('require','module','exports',result.outputFiles[0].text)(require,mod,mod.exports);
 const {renderToStaticMarkup}=require('react-dom/server');
 globalThis.e1Discover={all:[],past:Array.from({length:4},(_,i)=>({eventId:`old-${i}`,title:`Old ${i}`,href:`/events/old-${i}`,startsAt:'2026-10-01T00:00:00Z'})),total:0,pastTotal:4,community:[]};
 try{
  let vm;
  function Probe({all}){vm=mod.exports.useNsEventsLive({period:'upcoming'},'',all).vm;return null;}
  renderToStaticMarkup(React.createElement(Probe,{all:true}));
  assert.equal(vm.empty,null);assert.equal(vm.cards.length,4);assert.equal(vm.mobileCards.length,4);assert.equal(vm.recentPast,null);assert.equal(vm.total,4);
  renderToStaticMarkup(React.createElement(Probe,{all:false}));
  assert.equal(vm.cards.length,0);assert.equal(vm.recentPast.cards.length,3);
 }finally{delete globalThis.e1Discover;}
});
