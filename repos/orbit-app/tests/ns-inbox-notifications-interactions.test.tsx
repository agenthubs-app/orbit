import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer,type Server } from 'node:http';
import test from 'node:test';
import { build } from 'esbuild';
import { chromium,type Browser,type Page } from 'playwright';
import { nativeUiStubs } from './helpers/native-ui-stubs';
const require=createRequire(import.meta.url);
let browser:Browser,server:Server,origin:string;
const fixture=`
import React from 'react';
import {View} from 'react-native-web';
const n={id:'n:1',actorId:'actor',revision:3,kind:'suggestion',origin:'automation',semanticKey:'n',title:'提案の件名',reason:'記録された理由',sources:[{sourceKind:'note',sourceId:'note:1',sourceRevision:'2',occurredAt:'2026-12-01T00:00:00Z',readAt:'2026-12-01T00:00:00Z'}],target:{kind:'event',id:'e:1',href:'/app/events/e:1',status:'available'},actions:['dismiss','accept','snooze'],occurredAt:'2026-12-01T00:00:00Z',updatedAt:'2026-12-01T00:00:00Z',readAt:'2026-12-01T01:00:00Z',disposition:'open'};
const prefs={actorId:'actor',revision:5,messageEnabled:true,reminderEnabled:true,suggestionEnabled:true,updateEnabled:false,lockScreenContent:'private',quietHoursEnabled:true,timeZone:'Asia/Tokyo',mutedConversationIds:[],quietStart:'22:00',quietEnd:'07:30',dailyCap:3,meetingException:true};
const cfg=window.cfg??{};
const current=()=>!window.changed;
window.calls=[];window.navigation=[];
const get=async(path)=>{window.calls.push({method:'GET',path});if(path.includes('/delivery/preferences'))return {success:true,status:200,data:prefs};if(path.includes('/notifications/'))return {success:true,status:200,data:n};if(path.includes('/notes/'))return {success:true,status:200,data:{note:{id:'note:1',ownerUserId:'actor',accountId:cfg.wrongOwner?'other':'actor',version:cfg.stale?3:2,title:'検証済み原文',body:'権限と版を確認した本文'}}};return {success:false,status:404};};
const post=async(path,body)=>{window.calls.push({method:'POST',path,body});if(cfg.defer)await new Promise(r=>window.release=r);if(cfg.failOnce&&!window.failed){window.failed=true;return {success:false,status:503};}if(path.includes('/delivery/preferences'))return {success:true,status:200,data:{...prefs,...body,revision:prefs.revision+1}};return {success:true,status:200,data:{notification:{...n,disposition:'dismissed',revision:4,actions:[]}}};};
export const useInboxRequests=()=>({clientGet:get,clientPost:post,isCurrent:current});
export const firstParam=v=>Array.isArray(v)?v[0]??'':v??'';
export const useOrbitAuthSession=()=>({actorId:'actor',cookieHeader:'cookie',offline:!!cfg.offline,ready:true,signedIn:true});
export const useOrbitApiBaseUrl=()=>({baseUrl:'http://test.local',ready:true});
export const useLocalSearchParams=()=>({id:['n:1'],filter:['secretary']});
export const useRouter=()=>({canGoBack:()=>false,back(){},replace(href){window.navigation.push(href)},push(href){window.navigation.push(href)},setParams(){}});
export const useIsFocused=()=>true;export const usePathname=()=>'/inbox/notifications/n:1';export const useFocusEffect=()=>{};
export const randomUUID=()=>String(window.calls.length)+'-request';
export const useLocalInbox=()=>({available:!!cfg.offline,freshness:{readable:!!cfg.offline,offline:!!cfg.offline,loading:false,lastSyncedAt:'2026-12-01T00:00:00Z'},rows:cfg.offline?[{...n,sourceState:'available'}]:[],refresh:async()=>{}});
export const useSafeAreaInsets=()=>({top:0,bottom:0,left:0,right:0});export const SafeAreaView=View;
export const AgentEntryDetail=()=>null;export const agentEntryKind=()=>null;
export const emitMessageStateInvalidation=()=>{};export const subscribeMessageStateInvalidation=()=>()=>{};
`;
test.before(async()=>{
 const r=await build({stdin:{contents:`import React from 'react';import {createRoot} from 'react-dom/client';import {NsNotificationDetailScreen,NsNotificationSourceScreen} from './src/ns/pages/inbox/NsNotificationScreens';import {NsNotificationPreferences} from './src/ns/pages/inbox/NsNotificationPreferences';const root=createRoot(document.getElementById('root'));root.render(window.cfg?.screen==='source'?<NsNotificationSourceScreen/>:window.cfg?.screen==='preferences'?<NsNotificationPreferences onBack={()=>{}}/>:<NsNotificationDetailScreen/>);`,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,format:'iife',jsx:'automatic',resolveExtensions:['.web.tsx','.web.ts','.web.js','.tsx','.ts','.jsx','.js','.json'],loader:{'.png':'dataurl','.jpg':'dataurl','.ttf':'dataurl'},define:{'process.env.NODE_ENV':'"test"','process.env':'{}',__DEV__:'false'},plugins:[nativeUiStubs,{name:'notification-boundaries',setup(p){
 p.onResolve({filter:/^react-native$/},()=>({path:require.resolve('react-native-web')}));
 p.onResolve({filter:/^(expo-router|expo-crypto)$|^react-native-safe-area-context$|\/(AuthSessionProvider|ApiBaseUrlProvider|useLocalInbox|inbox-requests|AgentEntryDetail|AgentInboxEntries|message-state)$/},()=>({path:'fixture',namespace:'notifications-test'}));
 p.onLoad({filter:/.*/,namespace:'notifications-test'},()=>({contents:fixture,loader:'tsx',resolveDir:process.cwd()}));
 }}]});const js=r.outputFiles[0]!.text;
 server=createServer((req,res)=>{res.setHeader('content-type',req.url==='/bundle.js'?'text/javascript':'text/html');res.end(req.url==='/bundle.js'?js:'<div id="root" style="height:844px;display:flex;flex-direction:column"></div><script src="/bundle.js"></script>');});await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));origin=`http://127.0.0.1:${(server.address() as {port:number}).port}`;browser=await chromium.launch();
});
test.after(async()=>{await browser?.close();await new Promise<void>(resolve=>server?.close(()=>resolve()));});
async function open(t:{after:(fn:()=>Promise<void>)=>void},cfg:Record<string,unknown>={}){const page=await browser.newPage();t.after(()=>page.close());await page.addInitScript(v=>{(window as any).cfg=v;(window as any).global=window;},cfg);await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());await page.goto(origin);return page;}
const calls=(p:Page)=>p.evaluate(()=>(window as any).calls as {method:string;path:string;body?:Record<string,unknown>}[]);
test('detail preserves array id/filter, source link and revisioned same-key action retry',async t=>{const p=await open(t,{failOnce:true});await p.getByText('提案の件名',{exact:true}).waitFor();await p.getByRole('button',{name:'不要',exact:true}).click();await p.getByRole('button',{name:'再試行',exact:true}).waitFor();assert.equal(await p.getByRole('button',{name:'タスクに追加',exact:true}).getAttribute('aria-disabled'),'true');await p.getByRole('button',{name:'再試行',exact:true}).click();await p.waitForFunction(()=>(window as any).calls.filter((c:any)=>c.method==='POST').length===2);const writes=(await calls(p)).filter(c=>c.method==='POST');assert.deepEqual(writes[0]?.body,writes[1]?.body);assert.equal(writes[0]?.body?.expectedRevision,3);await p.getByRole('button',{name:'受信箱',exact:true}).click();assert.deepEqual(await p.evaluate(()=>(window as any).navigation),['/inbox?tab=notifications&filter=secretary']);});
test('source refuses changed revision and wrong owner without exposing original text',async t=>{for(const cfg of [{stale:true},{wrongOwner:true}]){const p=await open(t,{...cfg,screen:'source'});await p.getByText('参照元が変更されたか利用できません。通知を更新してください。',{exact:true}).waitFor();assert.equal(await p.getByText('権限と版を確認した本文',{exact:true}).count(),0);assert.equal((await calls(p)).filter(c=>c.method==='POST').length,0);}});
test('source exposes verified original and original-note navigation; missing event preview stays absent',async t=>{const p=await open(t,{screen:'source'});await p.getByText('権限と版を確認した本文',{exact:true}).waitFor();await p.getByRole('button',{name:'メモを開く ›',exact:true}).click();assert.deepEqual(await p.evaluate(()=>(window as any).navigation),['/notes/note%3A1']);assert.equal(await p.getByRole('button',{name:'イベントを開く',exact:true}).count(),0);});
test('notification preference toggle writes expected revision and locks concurrent taps',async t=>{const p=await open(t,{screen:'preferences',defer:true});const sw=p.getByRole('switch',{name:'連絡先のメッセージ',exact:true});await sw.waitFor();await sw.click();await p.waitForFunction(()=>(window as any).calls.some((c:any)=>c.method==='POST'));assert.equal(await sw.getAttribute('aria-disabled'),'true');const writes=(await calls(p)).filter(c=>c.method==='POST');assert.equal(writes.length,1);assert.deepEqual(writes[0]?.body,{messageEnabled:false,expectedRevision:5});await p.evaluate(()=>(window as any).release());await p.waitForFunction(()=>document.querySelector('[role="switch"][aria-label="連絡先のメッセージ"]')?.getAttribute('aria-disabled')!=='true');await sw.click();await p.waitForFunction(()=>(window as any).calls.filter((c:any)=>c.method==='POST').length===2);const second=(await calls(p)).filter(c=>c.method==='POST')[1];assert.deepEqual(second?.body,{messageEnabled:true,expectedRevision:6});await p.evaluate(()=>(window as any).release());});

test('detail source navigation preserves the secretary filter and encoded id',async t=>{const p=await open(t);await p.getByRole('button',{name:'元の情報を開く ›',exact:true}).click();assert.deepEqual(await p.evaluate(()=>(window as any).navigation),['/inbox/sources/n%3A1?filter=secretary']);});

test('new detail reads the device notification offline and disables writes with the network label',async t=>{const p=await open(t,{offline:true});await p.getByRole('heading',{name:'提案の件名',exact:true}).waitFor();const dismiss=p.getByRole('button',{name:/不要 · /});await dismiss.waitFor();assert.equal(await dismiss.isDisabled(),true);assert.equal((await calls(p)).filter(c=>c.path.includes('/api/inbox/notifications')).length,0);assert.equal((await calls(p)).filter(c=>c.method==='POST').length,0);});
