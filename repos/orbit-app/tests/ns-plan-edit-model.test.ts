import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import type {PlanDraftView} from '../src/api/contract/plan-v2';
import {editTargetCount,manualEditStateOf} from '../src/screens/plan/plan-model';
import {editChanges,editVM,unitsText} from '../src/ns/pages/task-plan-flow/ns-plan-edit-model';
import {nsPlanEditFixture} from '../fixtures/ns-task-plan-edit-mobile';
const data=JSON.parse(readFileSync(new URL('./fixtures/plan-draft-v3-mock.json',import.meta.url),'utf8')).fundraising as {draft:PlanDraftView};
const base=(used=false)=>({language:'ja' as const,review:false,purpose:'p',used,open:null,canAddType:true,busy:false,notice:null,sheet:null});

test('62: no changes until edited; rename / added step / count change are listed with the shared copy',()=>{
 const origin=manualEditStateOf(data.draft.content),vm0=editVM({...base(),origin,state:origin});
 assert.equal(vm0.changes.length,0);assert.equal(vm0.canReset,false);assert.equal(vm0.total,100);assert.equal(vm0.types.at(-1)!.isEvent,true);
 let state={...origin,steps:origin.steps.map((s,i)=>i===0?{...s,title:'新しい名前'}:s)};
 state={...state,steps:[...state.steps,{id:'n1',key:null,title:'追加',doneCriteria:'x',personTypeKeys:[],originalTitle:null}]};
 const key=state.types[0]!.key,r=editTargetCount(state,null,key,state.types[0]!.targetCount+1);assert.ok(r.ok);if(r.ok)state=r.state;
 const ch=editChanges(origin,state,'ja');
 assert.ok(ch.some(c=>c.tag==='名前'&&c.text.includes('新しい名前')));assert.ok(ch.some(c=>c.tag==='追加'&&c.text.includes('追加')));assert.ok(ch.some(c=>c.tag==='人数'));
 const vm=editVM({...base(),origin,state});assert.equal(vm.steps[0]!.mode,'rename');assert.equal(vm.steps.at(-1)!.mode,'new');assert.equal(vm.canReset,true);
});
test('63: used drafts cannot be saved; units text splits 5-point units',()=>{
 const origin=manualEditStateOf(data.draft.content);assert.equal(editVM({...base(true),origin,state:origin}).canStart,false);
 assert.equal(unitsText(20,2,'ja'),'1人 10点');assert.equal(unitsText(15,2,'ja'),'5点 + 最後の1人 10点');
 assert.equal(nsPlanEditFixture(62).changes.length,5);assert.equal(nsPlanEditFixture(63).used,true);
});
