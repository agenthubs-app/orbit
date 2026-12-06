import assert from 'node:assert/strict';import test from 'node:test';import React from 'react';
import {createRequire} from 'node:module';
const {renderToHtml}=createRequire(import.meta.url)('./helpers/render.tsx') as {renderToHtml:(element:React.ReactElement)=>string};
import {NotificationInboxList} from '../src/screens/inbox/NotificationInboxList';
import {notificationInboxData,notificationDetailData} from '../src/api/inbox-notifications';

// Sprint 0104: an App build must keep its inbox usable when the server starts
// sending a notification type it does not know yet (0100: read_cost_alert).
const at='2026-09-27T02:00:00.000Z';
const row=(id:string,title:string,readAt:string|null=null)=>({id,actorId:'a',revision:1,kind:'reminder',origin:'user',semanticKey:'s-'+id,title,reason:'来自已保存的记录',sources:[{sourceKind:'note',sourceId:'note-'+id,sourceRevision:'1',occurredAt:at,readAt:at}],target:{kind:'source',id:'note-'+id,href:'/notes/note-'+id,status:'available'},actions:['read'],occurredAt:at,updatedAt:at,readAt,disposition:'open'});
const futureSource={...row('future','未来来源类型'),sources:[{sourceKind:'future_source_kind',sourceId:'x',sourceRevision:'1',occurredAt:at,readAt:at}]};
const futureKind={...row('kind','未来通知分类'),kind:'digest'};
const malformed={id:'broken',actorId:'a',readAt:null};

test('an unknown source kind, an unknown notification kind and a malformed item are skipped; the rest render',()=>{
 const data=notificationInboxData({enabled:true,items:[row('n1','发送报价资料'),futureSource,futureKind,malformed,row('n2','准备约谈问题',at)],unreadCount:4,nextCursor:'next',asOf:at},'a');
 assert.ok(data,'the page must not fail as a whole');
 assert.deepEqual(data.items.map(item=>item.id),['n1','n2']);
 assert.equal(data.nextCursor,'next','paging continues past skipped items');
 const html=renderToHtml(React.createElement(NotificationInboxList,{data,onOpen:()=>{},onRefresh:()=>{},onMore:()=>{},onFilter:()=>{},filter:'all',busy:false,error:''}));
 assert.ok(html.includes('发送报价资料'));assert.ok(html.includes('准备约谈问题'));
 assert.ok(!html.includes('未来来源类型'));assert.ok(!html.includes('未来通知分类'));
});

// Sprint 0122 (Codex 104-B): the server's unreadCount is a global total over
// active, available notifications. Whether a skipped item contributed to it
// cannot be read from readAt alone (dismissed, scheduled or unavailable rows do
// not), and the client only sees one page. The App keeps the server total as is,
// the same on every page, including types this build cannot show.
test('the unread count stays the server total: a skipped dismissed, scheduled or unavailable row is never subtracted',()=>{
 const future='2099-01-01T00:00:00.000Z';
 for(const [label,skipped] of [
  ['dismissed',{...futureKind,disposition:'dismissed'}],
  ['scheduled',{...futureKind,scheduledFor:future}],
  ['unavailable',{...futureSource,target:{...futureSource.target,status:'unavailable'}}],
 ] as const){
  const data=notificationInboxData({enabled:true,items:[row('n1','发送报价资料'),skipped],unreadCount:1,nextCursor:null,asOf:at},'a');
  assert.deepEqual(data?.items.map(item=>item.id),['n1'],label+': the known unread item is kept');
  assert.equal(data?.unreadCount,1,label+': one known unread item, server total 1');
 }
});
test('every page of one inbox reports the same global unread total, whatever it skips',()=>{
 const first=notificationInboxData({enabled:true,items:[row('n1','发送报价资料'),futureKind],unreadCount:3,nextCursor:'p2',asOf:at},'a');
 const second=notificationInboxData({enabled:true,items:[futureSource,malformed,row('n2','准备约谈问题')],unreadCount:3,nextCursor:null,asOf:at},'a');
 assert.equal(first?.unreadCount,3);assert.equal(second?.unreadCount,3);
 assert.deepEqual(second?.items.map(item=>item.id),['n2']);
});

test('a foreign-account item or an invalid envelope still rejects the whole response',()=>{
 assert.equal(notificationInboxData({enabled:true,items:[row('n1','发送报价资料'),{...futureSource,actorId:'b'}],unreadCount:2,nextCursor:null,asOf:at},'a'),null);
 assert.equal(notificationInboxData({enabled:true,items:'nope',unreadCount:0,nextCursor:null,asOf:at},'a'),null);
 assert.equal(notificationInboxData({items:[],unreadCount:0,nextCursor:null,asOf:at},'a'),null);
});

test('D-16 mail summaries stay hidden in both the list and a direct detail link',()=>{
 const dormant={...row('mail','メール要約'),sources:[{sourceKind:'mail_summary',sourceId:'mail-1',sourceRevision:'1',occurredAt:at,readAt:at}]};
 const mixed={...row('mixed','混合通知'),sources:[row('mixed','混合通知').sources[0],dormant.sources[0]]};
 const page=notificationInboxData({enabled:true,items:[dormant,mixed,row('n1','準備する')],unreadCount:3,nextCursor:null,asOf:at},'a');
 assert.deepEqual(page?.items.map(item=>item.id),['n1']);
 assert.equal(notificationDetailData(dormant,'a','mail'),null);
 assert.equal(notificationDetailData(mixed,'a','mixed'),null);
 assert.equal(notificationDetailData(row('n1','準備する'),'a','n1')?.id,'n1');
});

// Sprint 0129: business-card exchange notifications (source kind
// event_contact_request) render and open the live page's person sheet or the
// new contact; a build that predates the kind skips them as above.
test('an exchange notification renders and carries the live-page or contact link',()=>{
 const exchange=(id:string,title:string,href:string,transition:string)=>({...row(id,title),kind:'update',origin:'business',sources:[{sourceKind:'event_contact_request',sourceId:'event-contact-request:1',sourceRevision:'1:'+transition,objectId:'event_1',occurredAt:at,readAt:at}],target:{kind:'event',id:'event_1',href,status:'available'},actions:['read','dismiss','handle']});
 const data=notificationInboxData({enabled:true,items:[
  exchange('x1','Avery Lin 想和你交换名片','/events/event_1/live?participant=p_avery','created'),
  exchange('x2','佐藤 葵 接受了你的名片交换','/contacts/contact%3Aevent-consent%3A1?eventId=event_1','accepted'),
 ],unreadCount:2,nextCursor:null,asOf:at},'a');
 assert.deepEqual(data?.items.map(item=>[item.id,item.target.href]),[['x1','/events/event_1/live?participant=p_avery'],['x2','/contacts/contact%3Aevent-consent%3A1?eventId=event_1']]);
 const html=renderToHtml(React.createElement(NotificationInboxList,{data:data!,onOpen:()=>{},onRefresh:()=>{},onMore:()=>{},onFilter:()=>{},filter:'all',busy:false,error:''}));
 assert.ok(html.includes('Avery Lin 想和你交换名片'));assert.ok(html.includes('佐藤 葵 接受了你的名片交换'));
});

// PF-APP2 (12-06 会后加人脈, design #57): the server's event_after_add reminder must survive the
// tolerant read (it used to be dropped as an unknown source kind) and render in the list.
test('a post-event add-people reminder (event_after_add) is kept and renders',()=>{
 const afterAdd={...row('aa','会った人を人脈に追加'),kind:'reminder',origin:'business',sources:[{sourceKind:'event_after_add',sourceId:'event_1',sourceRevision:'2026-12-06T23:00:00.000Z',objectId:'event_1',occurredAt:at,readAt:at}],target:{kind:'event',id:'event_1',href:'/events/event_1/after?add=1',status:'available'},actions:['read','dismiss']};
 const data=notificationInboxData({enabled:true,items:[afterAdd,row('n1','发送报价资料')],unreadCount:2,nextCursor:null,asOf:at},'a');
 assert.deepEqual(data?.items.map(item=>item.id),['aa','n1']);
 assert.equal(data?.items[0]?.sources[0]?.sourceKind,'event_after_add');
 const html=renderToHtml(React.createElement(NotificationInboxList,{data:data!,onOpen:()=>{},onRefresh:()=>{},onMore:()=>{},onFilter:()=>{},filter:'all',busy:false,error:''}));
 assert.ok(html.includes('会った人を人脈に追加'));
 assert.equal(notificationDetailData(afterAdd,'a','aa')?.id,'aa','a direct detail link opens it too');
});
