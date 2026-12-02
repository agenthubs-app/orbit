import assert from 'node:assert/strict';
import test from 'node:test';
import { localParts } from '../src/time/date-time';
import { fixtureValue, requestsOf, startOfflinePageHarness } from './helpers/offline-page-harness';
let harness:Awaited<ReturnType<typeof startOfflinePageHarness>>;
test.before(async()=>{harness=await startOfflinePageHarness([{name:'calendar-add',importPath:'./src/ns/pages/task-calendar/NsPersonalScheduleScreen',exportName:'NsPersonalScheduleScreen'}]);});
test.after(async()=>{await harness?.close();});
const offline={platform:'ios',scheduleOutbox:true,online:false,syncStatus:'stale',screen:'calendar-add',params:{date:'2026-12-20'},records:{personal_schedule:[]}};
test('NS Add queues an offline create under a temporary id and sends no HTTP mutation',async t=>{
 const p=await harness.open(t,offline);const title=p.getByRole('textbox',{name:'日程标题',exact:true});await title.waitFor();
 await title.evaluate((element)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(element,'Offline calendar event');element.dispatchEvent(new Event('input',{bubbles:true}));});
 await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await p.getByRole('button',{name:'保存',exact:true}).dispatchEvent('click');
 await p.waitForFunction(()=>((window as any).fixture.enqueuedSchedules??[]).length===1);
 const rows=await fixtureValue<Array<{operation:string;id:string;requestJson:string}>>(p,'enqueuedSchedules');assert.equal(rows[0]?.operation,'create');assert.ok(rows[0]?.id.startsWith('local:'));
 const body=JSON.parse(rows[0]!.requestJson);assert.equal(body.title,'Offline calendar event');assert.equal(localParts(body.startsAt,'Asia/Tokyo').date,'2026-12-20');
 assert.deepEqual((await requestsOf(p)).filter(r=>!r.startsWith('get:')&&!r.startsWith('resource:')),[]);
});
test('opening and cancelling an untouched offline Add preserves the queue',async t=>{
 const p=await harness.open(t,offline);await p.getByRole('textbox',{name:'日程标题',exact:true}).waitFor();
 await p.getByRole('button',{name:'取消',exact:true}).dispatchEvent('click');
 assert.deepEqual((await fixtureValue(p,'enqueuedSchedules'))??[],[]);
});
