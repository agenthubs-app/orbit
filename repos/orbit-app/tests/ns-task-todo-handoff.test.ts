import assert from 'node:assert/strict';
import test from 'node:test';
import { confirmNsTodoHandoff } from '../src/ns/pages/task-todo/ns-task-todo-handoff';
import { markTodoHandoff,type TodoHandoffRecord } from '../src/screens/todo/todo-handoff-state';
const now='2026-12-02T10:00:00.000Z';
const item={key:'agent_signal:s1',source:'agent_signal' as const,sourceId:'s1',titlePreview:'Follow up',createdAt:now,draftAvailable:false,contactId:'c1',taskId:'t1'};
const task={id:'t1',accountId:'a1',ownerUserId:'a1',title:'Follow up',status:'open',category:'relationship',priority:'normal',source:'manual',relatedContactId:'c1',createdAt:now,updatedAt:now};
const ok=(data:unknown)=>({success:true,status:200,data});
test('lost encounter acknowledgement retries original identity after task checkpoint, without completing twice',async()=>{
 let rows:TodoHandoffRecord[]=markTodoHandoff([],item,now),posts=0,patches=0;const keys:string[]=[];
 const client={get:async()=>ok({task}),patch:async()=>{patches++;return ok({task:{...task,status:'completed',completedBy:'a1'},activity:{type:'completed',taskId:'t1',accountId:'a1',ownerUserId:'a1',taskSnapshot:{relatedContactId:'c1'}}});},post:async(_path:string,options:any)=>{posts++;keys.push(options.headers['Idempotency-Key']);return ok(posts===1?{}:{encounterId:'encounter:e1',contactId:'c1',observedAt:now,privacy:'private',talked:'uncertain'});}};
 const run=(key:string)=>confirmNsTodoHandoff({client:client as any,item,actorId:'a1',now,key,signal:new AbortController().signal,records:()=>rows,currentItem:()=>item,update:async f=>{const next=f(rows);if(!next)return false;rows=next;return true;}});
 assert.equal(await run('original'),false);assert.equal(rows[0]?.confirmation?.taskCompleted,true);assert.equal(await run('replacement'),true);assert.equal(patches,1);assert.equal(posts,2);assert.deepEqual(keys,['original','original']);assert.deepEqual(rows,[]);
});
test('foreign task target and cancelled scope make no mutation',async()=>{
 const rows=markTodoHandoff([],item,now);let writes=0;const client={get:async()=>ok({task:{...task,ownerUserId:'other'}}),patch:async()=>{writes++;return ok({});},post:async()=>{writes++;return ok({});}};
 const args={client:client as any,item,actorId:'a1',now,key:'k',records:()=>rows,currentItem:()=>item,update:async()=>true};
 assert.equal(await confirmNsTodoHandoff({...args,signal:new AbortController().signal}),false);const controller=new AbortController();controller.abort();assert.equal(await confirmNsTodoHandoff({...args,signal:controller.signal}),false);assert.equal(writes,0);
});
test('unconfirmed receipt never clears its durable checkpoint',async()=>{
 let rows=markTodoHandoff([],{...item,taskId:undefined} as any,now);const client={get:async()=>ok({}),patch:async()=>ok({}),post:async()=>ok({encounterId:'encounter:e1',contactId:'wrong',observedAt:now,privacy:'private',talked:'uncertain'})};
 assert.equal(await confirmNsTodoHandoff({client:client as any,item:{...item,taskId:undefined} as any,actorId:'a1',now,key:'k',signal:new AbortController().signal,records:()=>rows,currentItem:()=>({...item,taskId:undefined} as any),update:async f=>{const next=f(rows);if(!next)return false;rows=next;return true;}}),false);assert.equal(rows[0]?.confirmation?.idempotencyKey,'k');
});
