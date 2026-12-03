import test from "node:test";
import assert from "node:assert/strict";
import { readNsInboxCounts } from "./inbox-counts-reader";

const summary={actorId:'a',messagesUnread:2,notificationsUnread:3,notificationMode:'typed',notificationRead:'ready',asOf:'2026-12-02T00:00:00.000Z'};
test('category counts are optional for older or legacy summaries, never made up from a loaded page',async()=>{
 const readers={actor:async()=> 'a',request:async()=>summary};
 assert.deepEqual(await readNsInboxCounts('a',readers),{threads:2,alerts:3});
 const byKind={all:3,secretary:0,reminder:1,suggestion:1,update:1,history:3};
 assert.deepEqual(await readNsInboxCounts('a',{...readers,request:async()=>({...summary,notificationUnreadByKind:byKind})}),{threads:2,alerts:3,byKind});
});
test('wrong owners, a mid-read account switch and malformed counts reject the read',async()=>{
 await assert.rejects(readNsInboxCounts('a',{actor:async()=> 'b',request:async()=>{throw Error('must not read');}}),/Account changed/);
 let n=0;await assert.rejects(readNsInboxCounts('a',{actor:async()=>++n===1?'a':'b',request:async()=>summary}),/Account changed/);
 await assert.rejects(readNsInboxCounts('a',{actor:async()=> 'a',request:async()=>({...summary,actorId:'b'})}),/Account changed/);
 await assert.rejects(readNsInboxCounts('a',{actor:async()=> 'a',request:async()=>({...summary,notificationsUnread:-1})}));
});
