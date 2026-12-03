import assert from 'node:assert/strict';
import test from 'node:test';
import type { Plugin } from 'esbuild';
import type { Browser } from 'playwright';
import { bundleScenarios, launch, openScenario } from './helpers/ui-harness';

// Run the actual business route and Screen. Only identity, device mirrors and
// transport are replaced; completion dispatch, forms and receipt checks are real.
const fixture = `
import React from 'react';
const listeners=new Set();let version=0;
export const useFixture=()=>{React.useSyncExternalStore(fn=>{listeners.add(fn);return()=>listeners.delete(fn);},()=>version);return window.uiFixture;};
window.patch=patch=>{Object.assign(window.uiFixture,patch);version++;listeners.forEach(fn=>fn());};
export const useOrbitAuthSession=()=>{const f=useFixture();return {ready:true,signedIn:true,actorId:f.actor??'account:one',cookieHeader:'cookie',offline:f.offline??false,user:{name:'QA'}};};
export const useOrbitApiBaseUrl=()=>({ready:true,baseUrl:'http://fixture'});
export const useOnboardingGate=()=>({status:'done'});
export const useIsFocused=()=>useFixture().focused!==false;
export const useGlobalSearchParams=()=>useFixture().params??{};
export const useLocalSearchParams=useGlobalSearchParams;
export const usePathname=()=>'/task';
export const useFocusEffect=fn=>React.useEffect(fn,[fn]);
export const useRouter=()=>({canGoBack:()=>false,back(){},push(href){(window.navigation??=[]).push(href);},replace(href){(window.navigation??=[]).push('replace:'+href);},setParams(p){window.patch({params:{...window.uiFixture.params,...p}});}});
export const Redirect=()=>null;
export const Stack={Screen:()=>null};
export const useOrbitTimeZone=()=>({timeZone:'Asia/Tokyo',canSave:true});
export const useToast=()=>({error(text){(window.errors??=[]).push(text);},success(text){window.toast=text;},info(){}});
const empty=[];
export const useSyncedCollection=()=>{const f=useFixture();return {records:(f.tasks??empty).map(t=>({id:t.id,revision:'1',deletedAt:null,payload:t})),refresh:async()=>{},status:'fresh'};};
export const useOfflineTaskOutbox=()=>({queuedMutations:empty,enqueueOfflineMutation:async()=>{}});
export const mirrorTaskListSource=()=>({loading:false,failure:null,canonical:window.uiFixture.tasks??empty,offline:window.uiFixture.offline?{}:null,confirmMutation:async()=>!window.uiFixture.unconfirmed,refresh(){},enqueueOfflineMutation:async()=>{}});
const page={date:'2026-12-03',timeZone:'Asia/Tokyo',asOf:'2026-12-03T00:00:00Z',counts:{decisions:0,nextMoves:0,followups:0,overdue:0},countsCapped:{decisions:false,nextMoves:false},decisions:{items:[],next:{}},nextMoves:{items:[],next:{}},followups:{items:[],next:{}},sources:{task:'ok'}};
export const useTodoPage=()=>({page:{...page,nextMoves:{items:window.uiFixture.moves??empty,next:{}}},state:{kind:'success'},staleDay:false,refresh(){},mirror:{refresh:async()=>{}}});
export const useNsTaskFollowups=()=>({items:window.uiFixture.followups??empty,total:(window.uiFixture.followups??empty).length,hasMore:false,refresh(){}});
export const useContactLabels=()=>({items:[{id:'c1',name:'Maya',organization:'Sora'}]});
export const useLocalContacts=()=>({available:true,freshness:{readable:true},rows:empty});
export const useNsSelfAvatar=()=>null;
export const useRelationshipInboxBadgeCount=()=>undefined;
export const useApiResource=()=>({kind:'failure',refresh(){}});
export const usePageCopyResource=(path)=>({kind:'success',data:window.uiFixture.responses?.[path],refresh(){}});
const client={
 async get(path){(window.reads??=[]).push(path);const data=window.uiFixture.responses?.[path];return data?{success:true,status:200,data}:{success:false,status:404,error:{code:'NOT_FOUND'}};},
 async patch(path,options){(window.writes??=[]).push({path,body:options.body});const task=window.uiFixture.tasks?.find(t=>path==='/api/tasks/'+encodeURIComponent(t.id));if(!task||window.uiFixture.reject)return {success:false,status:409,error:{code:'CONFLICT'}};return {success:true,status:200,data:{task:{...task,status:options.body.action==='reopen'?'open':'completed',updatedAt:'2026-12-04T00:00:00Z'}}};},
 async post(path,options){(window.writes??=[]).push({path,body:options.body});if(path==='/api/encounters')return {success:true,status:201,data:{encounterId:'encounter:1',contactId:options.body.contactId,observedAt:options.body.observedAt,privacy:'private',talked:'uncertain'}};return {success:false,status:409,error:{code:'CONFLICT'}};}
};
export const useOrbitApiClient=()=>client;
export default {async getItem(key){return window.stored?.[key]??null;},async setItem(key,value){(window.stored??={})[key]=value;}};
export const TaskScreen=()=> <output data-testid='legacy-segment'/>;
export const TodoSuggestionsPage=()=> <output data-testid='legacy-suggestions'/>;
export const NsTaskCalendarScreen=()=> <output data-testid='calendar'/>;
export const randomUUID=()=>Math.random().toString(36).slice(2);
export const setStringAsync=async()=>{};
`;
const boundary:Plugin={name:'c3-cutover-boundaries',setup(plugin){
 plugin.onResolve({filter:/^@react-native-async-storage\/async-storage$|^c3-fixture$|^expo-router$|^expo-crypto$|^expo-clipboard$|\/(AuthSessionProvider|ApiBaseUrlProvider|OnboardingGateProvider|OrbitTimeZoneProvider|Toast|useSyncedCollection|useOfflineTaskOutbox|task-list-source-mirror|useTodoPage|useNsTaskFollowups|useContactLabels|useLocalContacts|self-avatar|useRelationshipInboxBadgeCount|useApiResource|usePageCopyResource|useOrbitApiClient|TaskScreen|TodoScreen|NsTaskCalendarScreen)$/},()=>({path:'fixture',namespace:'c3-cutover'}));
 plugin.onLoad({filter:/.*/,namespace:'c3-cutover'},()=>({contents:fixture,loader:'tsx',resolveDir:process.cwd()}));
 plugin.onResolve({filter:/^react-native-safe-area-context$/},()=>({path:process.cwd()+'/tests/helpers/stubs/react-native-safe-area-context.js'}));
}};
let browser:Browser,script:string;
test.before(async()=>{script=await bundleScenarios(`import React from 'react';import {Linking} from 'react-native';Linking.openURL=async href=>{window.handoff=href;};import {createRoot} from 'react-dom/client';import Route from './app/task';import {useFixture} from 'c3-fixture';import {OrbitLocaleContext} from './src/i18n/OrbitLocaleContext';import {createTranslator} from './src/i18n/messages';function App(){useFixture();return <OrbitLocaleContext.Provider value={{language:'ja',t:createTranslator('ja')}}><Route/></OrbitLocaleContext.Provider>;}createRoot(document.getElementById('root')).render(<App/>);`,[boundary]);browser=await launch();});
test.after(async()=>browser?.close());
const task={id:'task-1',accountId:'account:one',ownerUserId:'account:one',title:'Send materials',category:'other',status:'open',priority:'normal',source:'manual',createdAt:'2026-12-01T00:00:00Z',updatedAt:'2026-12-01T00:00:00Z'};
async function open(t:{after(fn:()=>Promise<void>):void},patch:Record<string,unknown>={}){const p=await openScenario(browser,script,{tasks:[task],...patch});p.setDefaultTimeout(2000);t.after(()=>p.close());return p;}
const writes=(p:any)=>p.evaluate(()=>(window as any).writes??[]);
test('old suggestion and decision addresses render the new Task page',{skip:'C3 route cutover awaits the required Home gate; see task-todo-report.json'},async t=>{
 for(const params of [{view:'suggestions'},{section:'decisions'}]){const p=await open(t,{params});await p.getByTestId('ns-task').waitFor();assert.equal(await p.getByTestId('legacy-suggestions').count(),0);}
});
test('entry opens a new manual draft; close and reopen retain only this page session',{skip:'C3 route cutover awaits the required Home gate; see task-todo-report.json'},async t=>{
 const move={key:'agent_signal:s1',source:'agent_signal',sourceId:'s1',titlePreview:'Write an email',createdAt:task.createdAt,draftAvailable:false};
 const p=await open(t,{params:{entry:move.key},moves:[move]});await p.getByRole('textbox',{name:'本文',exact:true}).fill('Keep my draft');await p.getByRole('button',{name:'下書きを保存',exact:true}).click();
 await p.getByRole('button',{name:/Task/u}).first().click();await p.getByRole('button',{name:'下書きを開く',exact:true}).click();assert.equal(await p.getByRole('textbox',{name:'本文',exact:true}).inputValue(),'Keep my draft');assert.deepEqual(await writes(p),[]);
});
test('related tasks open a note only after confirmed completion and skip keeps undo',async t=>{
 const p=await open(t,{tasks:[{...task,relatedContactId:'c1'}]});await p.getByRole('checkbox',{name:'完了 Send materials',exact:true}).click();await p.getByRole('textbox',{name:'ひとこと（任意）',exact:true}).waitFor();assert.equal((await writes(p))[0]?.body.action,'complete');
 await p.getByRole('button',{name:'スキップ',exact:true}).click();await p.getByRole('button',{name:'元に戻す',exact:true}).click();await p.waitForFunction(()=>(window as any).writes?.length===2);assert.equal((await writes(p))[1]?.body.action,'reopen');
});
test('a rejected completion never opens the note sheet',async t=>{
 const p=await open(t,{tasks:[{...task,relatedContactId:'c1'}],reject:true});await p.getByRole('checkbox',{name:'完了 Send materials',exact:true}).click();await p.waitForFunction(()=>(window as any).writes?.length===1);assert.equal(await p.getByRole('textbox',{name:'ひとこと（任意）',exact:true}).count(),0);
});
test('eligible meeting tasks open the proposal without completing the task',async t=>{
 const p=await open(t,{tasks:[{...task,category:'meeting',relatedContactId:'c1'}],responses:{'/api/appointments/initial-proposal?contactId=c1':{contactId:'c1',available:true}}});await p.getByRole('checkbox',{name:'完了 Send materials',exact:true}).click();await p.getByText('面談の日程提案',{exact:true}).waitFor();assert.deepEqual(await writes(p),[]);
});
test('lifecycle rows open the follow form without PATCHing a normal task',async t=>{
 const at=task.createdAt,identity={actorId:'account:one',connectionId:'conn:1',contactId:'c1',version:1,createdAt:at,updatedAt:at};
 const p=await open(t,{tasks:[],followups:[{itemKey:'f1',connectionId:'conn:1',taskId:'follow:1',contactId:'c1',contactNamePreview:'Maya',titlePreview:'Follow Maya',dueAt:at,status:'open'}],responses:{'/api/connections/conn%3A1/lifecycle':{snapshot:{connection:{...identity,stage:'needs_follow_up',activeGoal:null},tasks:[{...identity,taskId:'follow:1',title:'Follow Maya',dueAt:at,status:'open',purpose:'follow_up'}]}}}});
 await p.getByRole('checkbox',{name:'完了 Follow Maya',exact:true}).click();await p.getByRole('button',{name:'完了して次へ',exact:true}).waitFor();assert.deepEqual(await writes(p),[]);
});
test('unfocused task routes mount neither the page nor a draft',{skip:'C3 route cutover awaits the required Home gate; see task-todo-report.json'},async t=>{
 const p=await open(t,{focused:false,params:{entry:'agent_signal:s1'}});assert.equal(await p.getByTestId('ns-task').count(),0);assert.equal(await p.getByTestId('legacy-suggestions').count(),0);assert.deepEqual(await writes(p),[]);
});

test('manual mail returns to the in-place confirmation; No retains the draft and Yes records once',async t=>{
 const move={key:'agent_signal:s1',source:'agent_signal',sourceId:'s1',titlePreview:'Write an email',createdAt:task.createdAt,draftAvailable:false,contactId:'c1',contactNamePreview:'Maya'};
 const p=await open(t,{moves:[move]});await p.getByRole('button',{name:'下書きを開く',exact:true}).click();
 await p.getByRole('textbox',{name:'宛先',exact:true}).fill('maya@example.test');await p.getByRole('textbox',{name:'本文',exact:true}).fill('Manual private message');
 await p.getByRole('button',{name:'メールアプリで開く',exact:true}).click();await p.getByRole('button',{name:'はい、送った',exact:true}).waitFor();assert.equal(await p.getByRole('textbox',{name:'本文',exact:true}).count(),0);assert.deepEqual(await writes(p),[]);
 assert.equal(new URLSearchParams((await p.evaluate(()=>(window as any).handoff)).split('?')[1]).get('body'),'Manual private message');assert.equal(await p.evaluate(()=>JSON.stringify((window as any).stored).includes('Manual private message')),false);
 await p.getByRole('button',{name:'まだ',exact:true}).click();await p.getByRole('button',{name:'下書きを開く',exact:true}).click();assert.equal(await p.getByRole('textbox',{name:'本文',exact:true}).inputValue(),'Manual private message');
 await p.getByRole('button',{name:'メールアプリで開く',exact:true}).click();await p.getByRole('button',{name:'はい、送った',exact:true}).click();await p.waitForFunction(()=>(window as any).writes?.length===1);await p.getByRole('button',{name:'はい、送った',exact:true}).waitFor({state:'detached'});await p.waitForFunction(()=>Object.values((window as any).stored??{}).every(value=>value==='[]'));assert.equal((await writes(p))[0].path,'/api/encounters');assert.equal(await p.getByRole('textbox',{name:'本文',exact:true}).count(),0);
});
