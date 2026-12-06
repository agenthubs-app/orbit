import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import type {PlanDraftView,PlanReviewView} from '../src/api/contract/plan-v2';
import {reviewPremiseEdits,reviewRowChanges,reviewVM,sinceText,type ReviewInput} from '../src/ns/pages/task-plan-flow/ns-plan-review-model';
import {nsPlanReviewFixture} from '../fixtures/ns-task-plan-review-mobile';
const data=JSON.parse(readFileSync(new URL('./fixtures/plan-draft-v3-mock.json',import.meta.url),'utf8')).fundraising as {draft:PlanDraftView};
function view(patch:Partial<PlanDraftView>={},left=2):PlanReviewView{
 const draft={...structuredClone(data.draft),kind:'review',status:'open',turns:[],manualEditAvailable:true,...patch} as PlanDraftView;
 return {draft,premiseMarks:[],reviewLeftThisMonth:left,reviewMonthlyLimit:3,resetsAt:'2026-12-31T15:00:00Z',sinceConfirmed:{talked:5,events:2,stepsCompleted:1},lastConfirmedAt:'2026-10-04T03:00:00Z'};
}
const input=(v:PlanReviewView,p:Partial<ReviewInput>={}):ReviewInput=>({view:v,language:'ja',earned:38,planPremise:v.draft.premise,edits:{},editing:null,text:'',busy:false,again:false,notice:null,now:new Date('2026-11-29T03:00:00Z'),...p});

test('send stage (58): nothing to send until a premise row or the note changes; used up locks it',()=>{
 const v=view();assert.equal(reviewVM(input(v)).stage,'send');assert.equal(reviewVM(input(v)).send?.canSend,false);
 assert.equal(reviewVM(input(v,{text:'CVC にも'})).send?.canSend,true);
 const row=v.draft.premise[0]!;assert.deepEqual(reviewPremiseEdits(v.draft.premise,{[row.key]:row.value}),[]);
 assert.equal(reviewVM(input(v,{edits:{[row.key]:row.value+'!'}})).send?.canSend,true);
 const used=reviewVM(input(view({},0),{text:'x'}));assert.equal(used.send?.canSend,false);assert.ok(used.send?.usedUp);
 assert.equal(sinceText(v.lastConfirmedAt,'ja',new Date('2026-11-29T03:00:00Z')),'前回の確定（10/04）から 8週間です。');
});
test('turn stage (59): changed types first with ✓ / ✕, toggling a row picks only its changes',()=>{
 const base=view(),types=base.draft.content.personTypes,b=types[1]!;
 const content=structuredClone(base.draft.content);content.personTypes[1]!.allocation=b.allocation-5;content.personTypes[0]!.allocation+=5;
 const turn={n:1,input:'',changes:[{id:'c1',path:`personTypes.${b.key}.allocation`,label:b.shortLabel,before:String(b.allocation),after:String(b.allocation-5)},{id:'c2',path:'conclusion',label:'結論',before:'a',after:'b'}],unchanged:['ステージ'],noChangeReason:null,at:'2026-11-29T00:00:00Z'};
 const v=view({content,originContent:base.draft.content,turns:[turn]} as Partial<PlanDraftView>);
 const vm=reviewVM(input(v));assert.equal(vm.stage,'turn');
 assert.equal(vm.turn!.rows[0]!.key,b.key);assert.deepEqual(vm.turn!.rows[0]!.toggle,{accepted:true});
 assert.ok(vm.turn!.rows.some(r=>r.key==='chg:c2'));assert.equal(vm.turn!.canConfirm,true);
 assert.deepEqual(reviewRowChanges(v.draft,b.key).map(c=>c.id),['c1']);assert.deepEqual(reviewRowChanges(v.draft,'chg:c2').map(c=>c.id),['c2']);
 assert.equal(reviewVM(input(v,{again:true})).stage,'send');
});
test('done stage (61): confirmed draft stays on the page with the 見直し log row only',()=>{
 const vm=reviewVM(input(view({status:'confirmed'}),{}));assert.equal(vm.stage,'done');assert.equal(vm.done!.title,'方案を更新しました');assert.equal(vm.done!.log.length,1);
 assert.equal(nsPlanReviewFixture(61).done!.log.length,2);assert.equal(nsPlanReviewFixture(58).send!.rows.filter(r=>r.mark).length,2);
});
