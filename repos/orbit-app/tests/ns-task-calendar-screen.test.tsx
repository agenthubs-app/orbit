import assert from 'node:assert/strict';
import test from 'node:test';
import type { Plugin } from 'esbuild';
import type { Browser } from 'playwright';
import { bundleScenarios, launch, openScenario } from './helpers/ui-harness';

// Always exercise the actual private business route after cutover.
const routeTest = test;

// The calendar Screen, visible-date projection, both window hooks, stack ScrollView
// and detail sheet are real. Replace only platform/session/data transport boundaries.
const fixture = `
import React, {useSyncExternalStore, useCallback, useMemo} from 'react';
const listeners=new Set();let revision=0;
export const useFixture=()=>{useSyncExternalStore(fn=>{listeners.add(fn);return()=>listeners.delete(fn);},()=>revision);return window.uiFixture;};
window.patch=patch=>{Object.assign(window.uiFixture,patch);revision++;listeners.forEach(fn=>fn());};
export const useOrbitAuthSession=()=>{const s=useFixture();return {ready:s.authReady!==false,signedIn:s.signedIn!==false,actorId:s.actor??'actor-1',cookieHeader:s.cookie??'c',notificationSessionRevision:1};};
export const useOrbitApiBaseUrl=()=>({ready:useFixture().baseReady!==false,baseUrl:'https://orbit.example'});
export const useOrbitTimeZone=()=>({timeZone:'Asia/Tokyo'});
export const useGlobalSearchParams=()=>useFixture().params??{seg:'calendar',date:'2026-11-29',mode:'week'};
export const useLocalSearchParams=useGlobalSearchParams;
export const useIsFocused=()=>useFixture().focused!==false;
export const usePathname=()=>'/task';
export const useFocusEffect=callback=>React.useEffect(callback,[callback]);
export const useRouter=()=>({canGoBack:()=>!!window.uiFixture.canGoBack,back(){window.navigation='back';},push(path){window.navigation=path;},replace(path){window.navigation=path;},setParams(patch){window.patch({params:{...useParams(),...patch}});}});
const useParams=()=>window.uiFixture.params??{seg:'calendar',date:'2026-11-29',mode:'week'};
export const Redirect=({href})=><output data-testid='redirect'>{href}</output>;
export const Stack=()=>null;
export const useOnboardingGate=()=>({status:'done'});
export const useToast=()=>({error(message){window.toast=message;}});
const series={id:'p:daily',sourceId:'p:daily',accountId:'actor-1',ownerUserId:'actor-1',kind:'personal',category:'personal',state:'upcoming',title:'Daily review',startsAt:'2026-11-23T01:00:00.000Z',endsAt:'2026-11-23T02:00:00.000Z',createdAt:'2026-11-01T00:00:00Z',updatedAt:'2026-11-01T00:00:00Z',timeZone:'Asia/Tokyo',recurrence:{frequency:'daily',until:'2026-11-29'}};
const row={id:'schedule:sunday',sourceId:'sunday',kind:'meeting',category:'meeting',state:'upcoming',title:'Sunday meeting',startsAt:'2026-11-29T01:00:00.000Z',endsAt:'2026-11-29T02:00:00.000Z'};
const gg={id:'g-sunday',titlePreview:'Sunday Google',startsAt:'2026-11-29T03:00:00.000Z',endsAt:'2026-11-29T04:00:00.000Z',allDay:false};
export const useScheduleCalendarSource=()=>{const s=useFixture();return {tasks:{kind:'ready',data:{tasks:[]}},events:{kind:'ready',data:{events:[]}},scheduleItems:{kind:'ready',data:{scheduleItems:s.recurring?[series]:[]}},offline:null,refreshing:!!s.sourceRefreshing,refresh(){(window.refreshes??=[]).push('source');}};};
export const useApiResource=(path,_empty,options)=>{const s=useFixture();(window.reads??=[]).push({path,...options});const meeting=path.startsWith('/api/schedule-items');return {kind:'success',data:meeting?{scheduleItems:[row]}:{provider:'google_calendar',connection:'connected',asOf:'2026-11-29T00:00:00Z',events:[gg]},refreshing:meeting?!!s.meetingRefreshing:!!s.externalRefreshing,refresh(){(window.refreshes??=[]).push(meeting?'meeting':'external');}};};
export const usePageCopySession=()=>({session:null,whenReady:useCallback(async()=>null,[])});
export const useOrbitApiClient=()=>useMemo(()=>({get:async(path)=>{(window.details??=[]).push(path);return {success:false,status:404,error:{code:'NOT_FOUND'}};}}),[]);
export const usePersonalScheduleItem=()=>({item:null});export const usePersonalScheduleWriteStatus=()=>({offline:false});
export const MeetingProposalSheet=()=>null;
export const TaskScreen=()=> <output data-testid='legacy-task'>legacy</output>;
export const NsTaskPlanScreen=()=> <output data-testid='ns-plan'>plan</output>;
export const NsMemoListScreen=()=> <output data-testid='ns-memo'>memo</output>;
export const NsTaskScreen=({entry})=>entry?<output data-testid='suggestions'>{entry}</output>:<output data-testid='todo-task'>todo</output>;
`;
const boundary:Plugin={name:'ns-calendar-screen-boundaries',setup(plugin){
 plugin.onResolve({filter:/^c2b-fixture$|^expo-router$|\/(ApiBaseUrlProvider|AuthSessionProvider|OrbitTimeZoneProvider|OnboardingGateProvider|schedule-calendar-source|useApiResource|usePageCopySession|useOrbitApiClient|personal-schedule-source|MeetingProposalSheet|Toast|TaskScreen|NsTaskScreen|NsTaskPlanScreen|NsMemoListScreen)$/},()=>({path:'fixture',namespace:'ns-calendar-screen'}));
 plugin.onResolve({filter:/^react-native-safe-area-context$/},()=>({path:process.cwd()+'/tests/helpers/stubs/react-native-safe-area-context.js'}));
 plugin.onLoad({filter:/.*/,namespace:'ns-calendar-screen'},()=>({contents:fixture,loader:'tsx',resolveDir:process.cwd()}));
 // RNW does not mount RefreshControl. Capture its actual ScrollView prop, then
 // expose onRefresh to exercise the same callback that a native pull invokes.
 plugin.onResolve({filter:/^react-native$/},()=>({path:'native',namespace:'ns-calendar-native'}));
 plugin.onLoad({filter:/.*/,namespace:'ns-calendar-native'},()=>({contents:`import React from 'react';import * as R from 'react-native-web';export * from 'react-native-web';export const findNodeHandle=()=>null;export const ScrollView=React.forwardRef(({refreshControl,...p},ref)=>{if(refreshControl)window.refreshControl=refreshControl.props;return <R.ScrollView {...p} ref={ref}/>;});`,loader:'tsx',resolveDir:process.cwd()}));
}};
let browser:Browser,script:string;
test.before(async()=>{
 script=await bundleScenarios(`import React from 'react';import {createRoot} from 'react-dom/client';import Route from './app/task';import {OrbitLocaleContext} from './src/i18n/OrbitLocaleContext';import {createTranslator} from './src/i18n/messages';import {useFixture} from 'c2b-fixture';function App(){useFixture();return <OrbitLocaleContext.Provider value={{language:'ja',t:createTranslator('ja')}}><Route/></OrbitLocaleContext.Provider>;}createRoot(document.getElementById('root')).render(<App/>);`,[boundary]);
 browser=await launch();
});
test.after(async()=>{await browser?.close();});
async function open(t:{after(fn:()=>Promise<void>):void},patch:Record<string,unknown>={}){const page=await openScenario(browser,script,patch);t.after(()=>page.close());page.setDefaultTimeout(2500);return page;}

routeTest('the business calendar reads and renders the final Sunday from both calendar windows',async t=>{
 const p=await open(t);await p.getByRole('button',{name:'Sunday meeting',exact:true}).waitFor();await p.getByRole('button',{name:'Sunday Google',exact:true}).waitFor();
 const reads=await p.evaluate(()=>(window as any).reads.filter((r:any)=>r.enabled));
 for(const prefix of ['/api/schedule-items?','/api/calendar/external-events?']){
  const read=reads.find((r:any)=>r.path.startsWith(prefix));assert.ok(read);const query=new URL(read.path,'https://orbit.example').searchParams;
  assert.equal(query.get('from'),'2026-11-22T15:00:00.000Z');assert.equal(query.get('to'),'2026-11-29T15:00:00.000Z');assert.equal(read.cachePolicy,'network-only');
 }
});
routeTest('pull to refresh reaches the stack ScrollView and refreshes all three business sources',async t=>{
 const p=await open(t,{meetingRefreshing:true});await p.getByTestId('ns-task-calendar').waitFor();
 // 12-06 TAB-NOANIM: a background read does not pull the page open; only the user's own pull spins.
 assert.equal(await p.evaluate(()=>(window as any).refreshControl.refreshing),false);
 await p.evaluate(()=>(window as any).refreshControl.onRefresh());assert.deepEqual(await p.evaluate(()=>(window as any).refreshes),['source','meeting','external']);
 await p.waitForFunction(()=>(window as any).refreshControl.refreshing===true);
});
routeTest('a business meeting opens the real preview, reads its detail and preserves the formal detail link',async t=>{
 const p=await open(t);await p.getByRole('button',{name:'Sunday meeting',exact:true}).click();await p.getByTestId('ns-calendar-detail-sheet').waitFor();
 assert.deepEqual(await p.evaluate(()=>(window as any).details),['/api/appointments/sunday']);
 await p.getByRole('button',{name:'面談の詳細を開く',exact:true}).click();assert.equal(await p.evaluate(()=>(window as any).navigation),'/schedule/meetings/sunday?source=appointment');
});
routeTest('a Google entry opens a read-only preview and Add retains the selected date',async t=>{
 const p=await open(t);await p.getByRole('button',{name:'Sunday Google',exact:true}).click();await p.getByTestId('ns-calendar-detail-sheet').waitFor();assert.equal(await p.getByRole('button',{name:'予定を削除',exact:true}).count(),0);
 assert.deepEqual(await p.evaluate(()=>(window as any).details??[]),[]);await p.getByTestId('ns-calendar-detail-sheet').getByRole('button',{name:'閉じる',exact:true}).last().click();
 await p.getByRole('tab',{name:'月',exact:true}).click();await p.getByRole('button',{name:'予定を追加',exact:true}).click();assert.equal(await p.evaluate(()=>(window as any).navigation),'/schedule/personal/new?date=2026-11-29');
});

for(const patch of [{focused:false},{authReady:false},{baseReady:false},{actor:''}])routeTest(`calendar route does not mount private reads when unavailable: ${JSON.stringify(patch)}`,async t=>{
 const p=await open(t,patch);assert.equal(await p.getByTestId('ns-task-calendar').count(),0);assert.deepEqual(await p.evaluate(()=>(window as any).reads??[]),[]);
});
routeTest('sign-out retains the private redirect and the full legacy query',async t=>{
 const p=await open(t,{signedIn:false});await p.getByTestId('redirect').waitFor();const redirect=decodeURIComponent(await p.getByTestId('redirect').innerText());assert.match(redirect,/account\/login/u);for(const value of ['seg=calendar','date=2026-11-29','mode=week'])assert.ok(redirect.includes(value),redirect);assert.equal(await p.getByTestId('ns-task-calendar').count(),0);
});
routeTest('calendar array parameters survive, and focus loss unmounts its selected preview',async t=>{
 const p=await open(t,{params:{seg:['calendar','memo'],date:['2026-11-29','2026-11-28'],mode:['week','day']}});await p.getByRole('button',{name:'Sunday meeting',exact:true}).click();await p.getByTestId('ns-calendar-detail-sheet').waitFor();
 await p.evaluate(()=>(window as any).patch({focused:false}));await p.getByTestId('ns-task-calendar').waitFor({state:'detached'});
 await p.evaluate(()=>(window as any).patch({focused:true}));await p.getByTestId('ns-task-calendar').waitFor();assert.equal(await p.getByTestId('ns-calendar-detail-sheet').count(),0);
});
for(const seg of ['plan','memo'])routeTest(`${seg} segment opens its NS screen (C4)`,async t=>{const p=await open(t,{params:{seg}});await p.getByTestId(`ns-${seg}`).waitFor();assert.equal(await p.getByTestId('legacy-task').count(),0);assert.equal(await p.getByTestId('ns-task-calendar').count(),0);});
routeTest('To-do and suggestion legacy parameters retain their consumers',async t=>{
 const p=await open(t,{params:{}});await p.getByTestId('todo-task').waitFor();await p.evaluate(()=>(window as any).patch({params:{entry:'draft-1',view:'suggestions'}}));await p.getByTestId('suggestions').waitFor();assert.equal(await p.getByTestId('suggestions').innerText(),'draft-1');
});

routeTest('actor replacement closes the old selected detail and binds calendar reads to the new identity',async t=>{
 const p=await open(t);await p.getByRole('button',{name:'Sunday meeting',exact:true}).click();await p.getByTestId('ns-calendar-detail-sheet').waitFor();
 await p.evaluate(()=>(window as any).patch({actor:'actor-2',cookie:'new-session'}));await p.getByTestId('ns-calendar-detail-sheet').waitFor({state:'detached'});
 const reads=await p.evaluate(()=>(window as any).reads.filter((r:any)=>r.enabled));
 for(const prefix of ['/api/schedule-items?','/api/calendar/external-events?']){
  const read=reads.findLast((r:any)=>r.path.startsWith(prefix));assert.match(read.scopeKey,/actor-2/u);assert.match(read.scopeKey,/new-session/u);
 }
});

routeTest('the business Sunday selection renders the full Monday–Sunday recurring week',async t=>{
 const p=await open(t,{recurring:true});await p.waitForFunction(()=>document.querySelectorAll('[role="button"][aria-label="Daily review"]').length===7);assert.equal(await p.getByRole('button',{name:'Daily review',exact:true}).count(),7);
});
