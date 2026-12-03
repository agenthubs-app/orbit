import assert from 'node:assert/strict';
import test from 'node:test';
import { verifiedNotificationNote, notificationIndependentHref, nsNotificationDetail, notificationFilterCounts } from '../src/ns/pages/inbox/NsNotificationModel';
import type { InboxNotificationDTO } from '../src/api/contract/inbox-notifications';
const notification = (patch: Partial<InboxNotificationDTO> = {}): InboxNotificationDTO => ({id:'n:1',actorId:'actor',revision:3,kind:'suggestion',origin:'automation',semanticKey:'n',title:'A',reason:'B',sources:[{sourceKind:'note',sourceId:'note:1',sourceRevision:'2',occurredAt:'2026-12-01T00:00:00Z',readAt:'2026-12-01T00:00:00Z'}],target:{kind:'event',id:'e',href:'/app/events/e',status:'available'},actions:['read','dismiss','accept','snooze'],occurredAt:'2026-12-01T00:00:00Z',updatedAt:'2026-12-01T00:00:00Z',readAt:null,disposition:'open',...patch});
const note={id:'note:1',ownerUserId:'actor',accountId:'actor',version:2,title:'Original',body:'Evidence'};
test('source verifies both owners, id and exact source revision before exposing text',()=>{
 assert.deepEqual(verifiedNotificationNote({note},notification()),{title:'Original',body:'Evidence'});
 for(const patch of [{ownerUserId:'other'},{accountId:'other'},{id:'other'},{version:3},{body:null}]) assert.equal(verifiedNotificationNote({note:{...note,...patch}},notification()),null);
 assert.equal(verifiedNotificationNote({note},notification({sources:[]})),null);
});
test('stale source does not grant a stale target; valid independent event stays available',()=>{
 assert.equal(notificationIndependentHref(notification()),'/events/e');
 for(const href of ['/\\evil.test','/app/events/e\n']) assert.equal(notificationIndependentHref(notification({target:{kind:'event',id:'e',href,status:'available'}})),null);
 assert.equal(notificationIndependentHref(notification({target:{kind:'event',id:'e',href:'//evil.test',status:'available'}})),null);
 assert.equal(notificationIndependentHref(notification({target:{kind:'event',id:'e',href:'/app/events/e',status:'changed'}})),null);
});
test('detail only exposes supplied object/source facts and advertised actions',()=>{
 const value=nsNotificationDetail(notification(),'ja');
 assert.equal(value.object,undefined);assert.equal(value.draft,undefined);
 assert.equal(value.sourceHref,'/inbox/sources/n%3A1');
 assert.deepEqual(value.buttons.map(b=>b.key),['dismiss','snooze','accept','open']);
 assert.equal(nsNotificationDetail(notification({target:{kind:'event',id:'e',href:null,status:'unavailable'},actions:['dismiss']}),'ja').buttons.some(b=>b.key==='accept'||b.key==='open'),false);
});
test('complete device records produce unread counts; history includes all unread records',()=>{
 const counts=notificationFilterCounts([notification(),notification({id:'r',kind:'reminder',readAt:'2026-12-01T01:00:00Z'}),notification({id:'u',kind:'update'})]);
 assert.equal(counts.all,2);assert.equal(counts.suggestion,1);assert.equal(counts.reminder,0);assert.equal(counts.update,1);assert.equal(counts.history,2);
});
