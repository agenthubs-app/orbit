import assert from 'node:assert/strict';
import test from 'node:test';
import { fixtureValue,requestsOf,startOfflinePageHarness } from './helpers/offline-page-harness';
import { todoHandoffStorageKey } from '../src/screens/todo/todo-handoff-state';
let h:Awaited<ReturnType<typeof startOfflinePageHarness>>;
test.before(async()=>{h=await startOfflinePageHarness([{name:'follow-route',importPath:'./src/ns/pages/task-todo/NsTaskFollowRoute',exportName:'NsTaskFollowRoute'},{name:'follow',importPath:'./tests/helpers/ns-todo-session-fixture',exportName:'NsTodoFollowFixture'},{name:'proposal',importPath:'./tests/helpers/ns-todo-session-fixture',exportName:'NsTodoProposalFixture'},{name:'draft',importPath:'./tests/helpers/ns-todo-session-fixture',exportName:'NsTodoDraftFixture'},{name:'note',importPath:'./tests/helpers/ns-todo-session-fixture',exportName:'NsTodoNoteFixture'},{name:'move',importPath:'./tests/helpers/ns-todo-session-fixture',exportName:'NsTodoMoveFixture'}]);});
test.after(async()=>h?.close());
const at='2026-12-01T00:00:00.000Z';
const identity={actorId:'account:one',connectionId:'connection:1',contactId:'contact:1',version:1,createdAt:at,updatedAt:at};
const snapshot={connection:{...identity,stage:'needs_follow_up',activeGoal:null},tasks:[{...identity,taskId:'task:1',title:'Follow up on the proposal',dueAt:at,status:'open',purpose:'follow_up'}]};
const path='/api/connections/connection%3A1/lifecycle';
test('follow completion reuses both CAS versions and keeps the draft on a rejected receipt',async t=>{
 const p=await h.open(t,{screen:'follow-route',language:'ja',params:{id:'connection:1',taskId:'task:1',contactId:'contact:1'},responses:{[path]:{snapshot}}});
 await p.getByRole('radio',{name:'推進中へ',exact:true}).click();await p.getByRole('textbox',{name:'推進中へ',exact:true}).fill('Partnership review');
 await p.getByRole('button',{name:'完了して次へ',exact:true}).click();await p.getByText('保存できませんでした',{exact:true}).waitFor();
 const writes=await fixtureValue<Array<{path:string;body:any}>>(p,'postBodies');assert.equal(writes[0]?.body.expectedConnectionVersion,1);assert.equal(writes[0]?.body.expectedTaskVersion,1);assert.deepEqual(writes[0]?.body.outcome,{kind:'active',activeGoal:'Partnership review'});
 assert.equal(await p.getByRole('textbox',{name:'推進中へ',exact:true}).inputValue(),'Partnership review');
});
test('offline lifecycle copy is readable and cannot complete or capture a note',async t=>{
 const p=await h.open(t,{screen:'follow',language:'ja',platform:'ios',online:false,params:{taskId:'task:1',contactId:'contact:1'},copies:{'relationship-lifecycle|connection:1':{data:{snapshot},syncedAt:at}}});
 const complete=p.getByRole('button',{name:'完了して次へ',exact:true});await complete.waitFor();assert.equal(await complete.isDisabled(),true);
 await p.getByRole('textbox',{name:'ひとこと（任意）',exact:true}).fill('Keep this note');await p.getByRole('button',{name:'メモを保存',exact:true}).click();
 assert.deepEqual((await requestsOf(p)).filter(x=>x.startsWith('post:')),[]);
});
test('wrong contact target never displays another relationship task',async t=>{
 const p=await h.open(t,{screen:'follow',language:'ja',params:{taskId:'task:1',contactId:'other'},responses:{[path]:{snapshot}}});await p.getByRole('button',{name:'再読み込み',exact:true}).waitFor();assert.equal(await p.getByText(snapshot.tasks[0]!.title,{exact:true}).count(),0);assert.equal(await p.getByRole('button',{name:'完了して次へ',exact:true}).count(),0);
});
test('a later contact mirror read updates its preview without replacing an edited outcome',async t=>{
 const p=await h.open(t,{screen:'follow',language:'ja',responses:{[path]:{snapshot}}});
 await p.getByRole('radio',{name:'推進中へ',exact:true}).click();
 await p.getByRole('textbox',{name:'推進中へ',exact:true}).fill('Keep this goal');
 const record={id:'mirror:contact:1',payload:{id:'mirror:contact:1',tags:[],search:{text:'Maya',occurredAt:at,updatedAt:at,error:null},detail:null,card:{id:'contact:1',displayName:'Maya',organization:'Late Organization',role:'',sourceType:'manual',status:'active',pendingInitialization:false,nextActionPreview:'',updatedAt:at}}};
 await p.evaluate(record=>(window as any).fixture.bump({records:{contact:[record.payload]}}),record);
 await p.getByText(/Late Organization/u).waitFor({timeout:3000});
 assert.equal(await p.getByRole('textbox',{name:'推進中へ',exact:true}).inputValue(),'Keep this goal');
});
test('proposal availability failure exposes a working retry and never sends',async t=>{
 const p=await h.open(t,{screen:'proposal',language:'ja',responses:{}});const retry=p.getByRole('button',{name:'再読み込み',exact:true});await retry.waitFor();const before=(await requestsOf(p)).length;await retry.click();await p.waitForFunction(n=>(window as any).fixture.requests.length>n,before);assert.deepEqual((await requestsOf(p)).filter(x=>x.startsWith('post:')),[]);
});
test('reopening a handed-off draft restores confirmation without persisting its body',async t=>{
 const now=new Date().toISOString(),timeZone='Asia/Tokyo';
 const date=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const item={key:'agent_signal:signal-1',source:'agent_signal',sourceId:'signal-1',titlePreview:'Follow up',createdAt:now,draftAvailable:false,contactId:'c1'};
 const todo={date,timeZone,asOf:now,counts:{decisions:0,nextMoves:1,followups:0,overdue:0},countsCapped:{decisions:false,nextMoves:false},decisions:{items:[],next:{}},nextMoves:{items:[item],next:{}},followups:{items:[],next:{}},sources:{agent_signal:'ok',task:'ok'}};
 const p=await h.open(t,{screen:'draft',language:'ja',echoEncounter:true,responses:{'/api/todo/page?':todo}});
 await p.getByRole('textbox',{name:'本文',exact:true}).fill('Private manual text');
 await p.getByRole('button',{name:'下書きを保存',exact:true}).click();
 assert.deepEqual((await requestsOf(p)).filter(x=>/^(post|patch):/u.test(x)),[]);
 await p.evaluate(()=>(window as any).fixture.openDraft(false));
 await p.getByRole('textbox',{name:'本文',exact:true}).waitFor({state:'detached'});
 await p.evaluate(()=>(window as any).fixture.openDraft(true));
 await p.getByRole('textbox',{name:'本文',exact:true}).waitFor();
 assert.equal(await p.getByRole('textbox',{name:'本文',exact:true}).inputValue(),'Private manual text');
 const key=todoHandoffStorageKey('account:one','http://fixture')!;
 await p.evaluate(({key,now})=>localStorage.setItem(key,JSON.stringify([{sourceId:'signal-1',handedOffAt:now}])),{key,now});
 await p.reload();
 await p.getByRole('button',{name:'はい、送った',exact:true}).waitFor({timeout:3000});
 await p.getByRole('button',{name:'はい、送った',exact:true}).click();
 await p.waitForFunction(()=>(window as any).fixture.encounterRequests?.length===1);
 assert.deepEqual((await requestsOf(p)).filter(x=>x.startsWith('patch:')),[]);
 assert.equal(await p.evaluate(key=>localStorage.getItem(key),key),'[]');
});
test('a rejected contact note retains the typed text and does not report success',async t=>{
 const p=await h.open(t,{screen:'note',language:'ja',writeFailure:409});
 await p.getByRole('textbox',{name:'ひとこと（任意）',exact:true}).fill('Keep this note');
 await p.getByRole('button',{name:'記録する',exact:true}).click();
 await p.waitForFunction(()=>(window as any).fixture.requests.includes('patch:/api/contacts/c1'));
 assert.equal(await p.getByRole('textbox',{name:'ひとこと（任意）',exact:true}).inputValue(),'Keep this note');
 assert.equal(await fixtureValue(p,'recorded'),undefined);
 assert.equal((await requestsOf(p)).filter(x=>x==='patch:/api/contacts/c1').length,1);
});

test('moving overdue tasks rechecks only this page and refuses a foreign target',async t=>{
 const task={id:'task:1',accountId:'account:one',ownerUserId:'account:one',title:'Old task',status:'open',category:'other',priority:'normal',source:'manual',plannedDate:'2026-11-20',createdAt:at,updatedAt:at};
 const p=await h.open(t,{screen:'move',language:'ja',responses:{'/api/tasks/task%3A1':{task},'/api/tasks/task%3A2':{task:{...task,id:'task:2',ownerUserId:'foreign'}}}});
 await p.getByRole('button',{name:'明日へ変更',exact:true}).click();
 await p.waitForFunction(()=>(window as any).fixture.refreshed===true);
 const requests=await requestsOf(p);
 assert.deepEqual(requests.filter(x=>/^(get|patch):\/api\/tasks\//u.test(x)),['get:/api/tasks/task%3A1','patch:/api/tasks/task%3A1','get:/api/tasks/task%3A2']);
 assert.equal(await fixtureValue(p,'closed'),undefined);
 assert.match(await p.locator('body').innerText(),/変更できませんでした/u);
});

test('repeated task identifiers remain invalid through the candidate route adapter',async t=>{
 const p=await h.open(t,{screen:'follow-route',language:'ja',params:{id:'connection:1',taskId:['task:1','other']},responses:{[path]:{snapshot}}});
 await p.getByRole('button',{name:'再読み込み',exact:true}).waitFor();
 assert.equal(await p.getByRole('button',{name:'完了して次へ',exact:true}).count(),0);
 assert.deepEqual((await requestsOf(p)).filter(x=>/^(post|patch):/u.test(x)),[]);
});
test('a connection-only link retains the existing multi-task picker',async t=>{
 const second={...snapshot.tasks[0]!,taskId:'task:2',title:'Second follow-up'};
 const p=await h.open(t,{screen:'follow-route',language:'ja',params:{id:'connection:1'},responses:{[path]:{snapshot:{...snapshot,tasks:[...snapshot.tasks,second]}}}});
 await p.getByRole('radio',{name:'Second follow-up',exact:true}).waitFor();
 assert.equal(await p.getByText('今回やったこと',{exact:true}).count(),0);
});

test('a completed task disappearing from nextMoves does not strand its durable encounter retry',async t=>{
 const now=new Date().toISOString(),date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const todo={date,timeZone:'Asia/Tokyo',asOf:now,counts:{decisions:0,nextMoves:0,followups:0,overdue:0},countsCapped:{decisions:false,nextMoves:false},decisions:{items:[],next:{}},nextMoves:{items:[],next:{}},followups:{items:[],next:{}},sources:{agent_signal:'ok',task:'ok'}};
 const p=await h.open(t,{screen:'draft',language:'ja',echoEncounter:true,responses:{'/api/todo/page?':todo}});
 const key=todoHandoffStorageKey('account:one','http://fixture')!;
 const record={sourceId:'signal-1',handedOffAt:now,confirmation:{contactId:'c1',taskId:'task-1',idempotencyKey:'original-retry',observedAt:now,taskCompleted:true}};
 await p.evaluate(({key,record})=>localStorage.setItem(key,JSON.stringify([record])),{key,record});await p.reload();
 await p.getByRole('button',{name:'記録をもう一度試す',exact:true}).click();await p.waitForFunction(()=>(window as any).fixture.encounterRequests?.length===1);
 assert.equal((await requestsOf(p)).some(x=>x.startsWith('patch:')),false);
 const requests=await fixtureValue<any[]>(p,'encounterRequests');assert.equal(requests[0].headers['Idempotency-Key'],'original-retry');assert.equal(await p.evaluate(key=>localStorage.getItem(key),key),'[]');
});
