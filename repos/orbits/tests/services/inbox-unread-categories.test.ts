import assert from 'node:assert/strict';
import test from 'node:test';
import { countAuthorizedUnread, countAuthorizedUnreadByKind } from '../../features/notifications/inbox-bounded-list';
import { createPostgresInboxReadWindow } from '../../features/notifications/storage/inbox-read-window';
import { createInboxSummaryGetHandler } from '../../app/api/inbox/summary/handler';
import type { InboxReadWindow } from '../../features/notifications/storage/inbox-record-repository';
import type { InboxNotificationSource } from '../../shared/contract/inbox-notifications';

const at='2026-12-02T00:00:00.000Z';
const source=(sourceId:string,sourceKind:InboxNotificationSource['sourceKind']='note'):InboxNotificationSource=>({sourceId,sourceKind,sourceRevision:'1',occurredAt:at,readAt:at});
test('global categories use the badge authorization across keyset pages, with overlapping secretary/history filters',async()=>{
 const rows=Array.from({length:53},(_,i)=>({id:String(i),occurredAt:at,kind:(i%2?'suggestion':'reminder') as 'suggestion'|'reminder',sources:[source(String(i),i<2?'event_pick':'note')]}));
 const pages:string[]=[];
 const window:InboxReadWindow={invalidIds:async()=>[],page:async()=>[],unreadPage:async q=>{pages.push(q.actorId);return q.before?rows.slice(50):rows.slice(0,50);}};
 const input={window,actorId:'actor',asOf:at,now:at,access:async(_a:string,s:InboxNotificationSource)=>s.sourceId==='0'?'changed' as const:s.sourceId==='52'?'unavailable' as const:'available' as const};
 const result=await countAuthorizedUnreadByKind(input);
 assert.deepEqual(result,{all:51,secretary:1,reminder:25,suggestion:26,update:0,history:51});
 assert.equal(await countAuthorizedUnread(input),result.all);assert.deepEqual(pages,['actor','actor','actor','actor']);
 await assert.rejects(countAuthorizedUnreadByKind({...input,accessBatch:async()=>[]}),/Incomplete/);
});
test('database unread projection includes kind, never copy or receipts, with actor and lifecycle filters before LIMIT',async()=>{
 let statement='',values:readonly unknown[]=[];
 const window=createPostgresInboxReadWindow({workspaceId:'w',client:{async query<T>(sql:string,args?:readonly unknown[]){statement=sql;values=args??[];return {rows:[] as T[]};}}});
 await window.unreadPage({actorId:'actor',asOf:at,now:at,limit:50});
 assert.match(statement,/notification'->>'kind' as kind/);assert.match(statement,/user_id=\$2/);assert.match(statement,/readAt' is null/);assert.match(statement,/expiresAt/);assert.doesNotMatch(statement,/select payload(?:\s|,)/);assert.equal(values[1],'actor');
});
test('summary appends optional categories and derives the badge from the same read',async()=>{
 const counts={all:9,secretary:2,reminder:4,suggestion:3,update:2,history:9};let reads=0;
 const response=await createInboxSummaryGetHandler({resolveActor:async()=>({id:'a',accountId:'a',userId:'u',workspaceId:'w',name:'A',email:'a@example.test'}),typedEnabled:()=>true,readMessages:async()=>2,readTypedByKind:async()=>{reads++;return counts;},now:()=>at})();
 const body=await response.json();assert.equal(response.status,200);assert.equal(reads,1);assert.equal(body.data.notificationsUnread,counts.all);assert.deepEqual(body.data.notificationUnreadByKind,counts);
});
