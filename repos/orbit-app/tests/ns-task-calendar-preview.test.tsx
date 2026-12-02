import assert from 'node:assert/strict';
import test from 'node:test';
import { fixtureValue, requestsOf, startOfflinePageHarness } from './helpers/offline-page-harness';
let h:Awaited<ReturnType<typeof startOfflinePageHarness>>;
test.before(async()=>{h=await startOfflinePageHarness([{name:'preview',importPath:'./tests/helpers/ns-calendar-preview-fixture',exportName:'NsCalendarPreviewFixture'}]);});
test.after(async()=>{await h?.close();});
const updated='2026-12-01T00:00:00.000Z';
const personal={id:'personal:one',sourceId:'personal:one',accountId:'account:one',ownerUserId:'account:one',kind:'personal',category:'personal',state:'upcoming',title:'Preview event',startsAt:'2026-12-20T04:00:00.000Z',endsAt:'2026-12-20T05:00:00.000Z',timeZone:'Asia/Tokyo',createdAt:updated,updatedAt:updated};
const meeting={appointmentId:'a1',confirmed:{durationMinutes:60,medium:{kind:'video',provider:'other',joinUrl:'https://example.test/meeting'},startsAtUtc:'2026-12-20T04:00:00.000Z',timezone:'Asia/Tokyo'},contactId:'c1',details:'Discuss the proposal',detailsUpdatedAt:null,detailsUpdatedBy:null,eventId:null,proposals:[],status:'confirmed',title:'Meeting',updatedAt:updated,version:3,visibility:'participants'};
const params={id:'schedule:a1',kind:'mt',href:'/schedule/meetings/a1?source=appointment'};
const mutations=async(p:Parameters<typeof requestsOf>[0])=>(await requestsOf(p)).filter(r=>!r.startsWith('get:')&&!r.startsWith('resource:'));
test('Google preview is read-only and performs no private read or mutation',async t=>{
 const p=await h.open(t,{screen:'preview',params:{id:'google:g1',kind:'gg'}});await p.getByTestId('ns-calendar-detail-sheet').waitFor();
 assert.equal(await p.getByRole('button',{name:'编辑日程',exact:true}).count(),0);assert.equal(await p.getByRole('button',{name:'删除日程',exact:true}).count(),0);assert.deepEqual(await requestsOf(p),[]);
});
test('personal preview deletion keeps its version and queues offline without HTTP writes',async t=>{
 const p=await h.open(t,{screen:'preview',platform:'ios',online:false,syncStatus:'stale',scheduleOutbox:true,confirmNext:true,params:{id:'personal:one',kind:'pv'},records:{personal_schedule:[personal]}});
 const remove=p.getByRole('button',{name:'删除日程',exact:true});await remove.waitFor();await remove.dispatchEvent('click');
 await p.waitForFunction(()=>((window as any).fixture.enqueuedSchedules??[]).length===1,{},{timeout:5000});const rows=await fixtureValue<Array<{operation:string;requestJson:string;baseRevision:string|null}>>(p,'enqueuedSchedules');assert.equal(rows[0]?.operation,'delete');assert.equal(rows[0]?.baseRevision,'1');assert.equal(JSON.parse(rows[0]!.requestJson).expectedUpdatedAt,updated);assert.deepEqual(await mutations(p),[]);await p.getByTestId('preview-closed').waitFor({state:'attached'});
});
test('a rejected delete receipt keeps the preview open and reports failure',async t=>{
 const p=await h.open(t,{screen:'preview',confirmNext:true,params:{id:'personal:one',kind:'pv'},records:{personal_schedule:[personal]},responses:{'/api/schedule-items/personal%3Aone':{scheduleItem:personal}}});
 await p.getByRole('button',{name:'删除日程',exact:true}).dispatchEvent('click');await p.getByRole('alert').waitFor();assert.equal(await p.getByTestId('preview-closed').count(),0);assert.ok((await requestsOf(p)).includes('delete:/api/schedule-items/personal%3Aone'));
});
test('meeting preview uses the confirmed person and sends a versioned cancel through the existing command',async t=>{
 const p=await h.open(t,{screen:'preview',params,confirmNext:true,responses:{'/api/appointments/a1':meeting,'/api/contacts/c1':{contact:{id:'c1',displayName:'Maya Chen',organization:'Sora'}}},postDelays:[{prefix:'/api/appointments/a1/commands',response:{...meeting,status:'cancelled',version:4,updatedAt:'2026-12-02T00:00:00.000Z',replayed:false}}]});
 await p.getByText('Maya Chen · Sora',{exact:true}).waitFor({timeout:5000});await p.getByRole('button',{name:'取消会面',exact:true}).dispatchEvent('click');await p.getByTestId('preview-closed').waitFor({state:'attached'});
 const writes=await fixtureValue<Array<{path:string;body:unknown}>>(p,'postBodies');assert.deepEqual(writes[0],{path:'/api/appointments/a1/commands',body:{command:'cancel',expectedVersion:3}});
});
test('an offline meeting copy disables cancellation and rescheduling',async t=>{
 const p=await h.open(t,{screen:'preview',platform:'ios',online:false,params,copies:{'meeting-details|appointment:a1':{data:meeting,syncedAt:updated}}});
 const cancel=p.getByRole('button',{name:'取消会面',exact:true});await cancel.waitFor();assert.equal(await cancel.isDisabled(),true);assert.equal(await p.getByRole('button',{name:'调整会面',exact:true}).isDisabled(),true);assert.deepEqual(await mutations(p),[]);
});
