import assert from 'node:assert/strict';
import test from 'node:test';
import { taskTodoCopy,todoCompletionFlow,todoDraftForMove,todoDraftMailto,todoListState } from '../src/ns/pages/task-todo/ns-task-todo-model';
test('failed first sync is unknown, while an authenticated empty mirror is empty; filtered zero stays searchable',()=>{
 assert.equal(todoListState({loading:false,failed:true,count:0,filtered:false}),'failed');
 assert.equal(todoListState({loading:false,failed:false,count:null,filtered:false}),'failed');
 assert.equal(todoListState({loading:true,failed:false,count:null,filtered:false}),'loading');
 assert.equal(todoListState({loading:false,failed:false,count:0,filtered:false}),'empty');
 assert.equal(todoListState({loading:false,failed:false,count:0,filtered:true}),'ready');
});
test('draft only maps supplied subject; no fabricated recipient, body or promise',()=>{
 const d=todoDraftForMove({key:'agent_signal:s1',source:'agent_signal',sourceId:'s1',titlePreview:'Send updated material',createdAt:'2026-12-01T00:00:00Z',draftAvailable:true});
 assert.equal(d.subject,'Send updated material');assert.equal(d.to,'');assert.equal(d.body,'');assert.equal(d.person,null);assert.equal(d.tag,null);assert.equal(d.ai,false);
 assert.equal(todoDraftMailto(d),null);
 const uri=todoDraftMailto({...d,to:'a@example.test',body:'Line 1\nLine 2'});assert.ok(uri?.startsWith('mailto:a%40example.test?'));assert.equal(new URLSearchParams(uri!.split('?')[1]).get('body'),'Line 1\nLine 2');
 assert.equal(todoDraftMailto({...d,to:'a@example.test\nBcc:bad@example.test',body:'x'}),null);
 assert.equal(todoDraftMailto({...d,to:'a@example.test?bcc=bad@example.test',body:'x'}),null);
});
test('completion follows Web decisions; relation alone does not establish lifecycle membership',()=>{
 assert.equal(todoCompletionFlow({category:'relationship',relatedContactId:'c1'},true,true),'follow');
 assert.equal(todoCompletionFlow({category:'meeting',relatedContactId:'c1'},false,true),'proposal');
 assert.equal(todoCompletionFlow({category:'meeting',relatedContactId:'c1'},false,false),'note');
 assert.equal(todoCompletionFlow({category:'other',relatedContactId:'c1'},false,false),'note');
 assert.equal(todoCompletionFlow({category:'other'},false,false),'plain');
});
test('all UI copy is complete in ja/zh/en and Chinese has no Japanese middle dots',()=>{
 for(const lang of ['ja','zh','en'] as const){assert.deepEqual(Object.keys(taskTodoCopy[lang]),Object.keys(taskTodoCopy.ja));for(const [key,value] of Object.entries(taskTodoCopy[lang]))assert.ok(value.trim(),`${lang}.${key}`);}
 assert.equal(Object.values(taskTodoCopy.zh).some(s=>s.includes('・')),false);
 assert.match(taskTodoCopy.ja.unknownHead,/–/u);
});
