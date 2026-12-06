import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import type {PlanDraftView,PlanReviewView} from '../src/api/contract/plan-v2';
import {premiseLogRow,resetsText,reviewPremiseEdits,reviewRowChanges,reviewStartVM,reviewVM,sentPremiseLabels,sinceShort,sinceText,type ReviewInput} from '../src/ns/pages/task-plan-flow/ns-plan-review-model';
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
test('done stage (61 / 76): confirmed draft stays on the page; no change = 方案はそのままです, premise sent as-is',()=>{
 const vm=reviewVM(input(view({status:'confirmed'}),{}));assert.equal(vm.stage,'done');assert.equal(vm.done!.title,'方案はそのままです');
 assert.deepEqual(vm.done!.log.map(r=>[r.label,r.value]),[['前提','そのまま送った'],['見直し','今月 1 回目 · あと 2 回']]);
 assert.equal(nsPlanReviewFixture(61).done!.log.length,2);assert.equal(nsPlanReviewFixture(58).send!.rows.filter(r=>r.mark).length,2);
});
test('done stage (77): premise rows changed are read back from each turn input; the last own words show as ほかに',()=>{
 const base=view(),b=base.draft.content.personTypes[1]!;
 const content=structuredClone(base.draft.content);content.personTypes[1]!.targetCount=b.targetCount+1;
 const turns=[
  {n:1,input:'投資家：条件の話まで進んでいる / 時期：3か月以内\nCVC にも',userText:'CVC にも',changes:[],unchanged:[],noChangeReason:null,at:'2026-11-29T00:00:00Z'},
  {n:2,input:'リードに：事業会社とのつながり / 投資家：条件の話まで\nCVC にも並行で当たりたい',userText:'CVC にも並行で当たりたい',changes:[],unchanged:[],noChangeReason:null,at:'2026-11-29T01:00:00Z'},
 ];
 assert.deepEqual(sentPremiseLabels(turns),['投資家','時期','リードに']);
 const vm=reviewVM(input(view({status:'confirmed',content,originContent:base.draft.content,turns} as Partial<PlanDraftView>,1)));
 assert.equal(vm.done!.title,'方案を更新しました');
 assert.deepEqual(vm.done!.log,[{label:'前提',value:'3 行を直した',sub:'投資家 · 時期 · リードに'},{label:'ほかに',value:'CVC にも並行で当たりたい'},{label:'見直し',value:'今月 2 回目 · あと 1 回'}]);
 // 只有原话（没直前提）/ 多于 4 项
 assert.deepEqual(sentPremiseLabels([{input:'ただのメモ',userText:'ただのメモ'}]),[]);
 assert.deepEqual(premiseLogRow(['a','b','c','d','e','f'],'ja'),{label:'前提',value:'6 行を直した',sub:'a · b · c · d ほか 2 項目'});
 assert.deepEqual(premiseLogRow([],'ja'),{label:'前提',value:'そのまま送った'});
});
test('start page (73 / 74): object row from the plan, used up shows the reset day',()=>{
 const now=new Date('2026-11-29T03:00:00Z');
 const s=reviewStartVM({language:'ja',goal:'シリーズA の資金調達',score:52,confirmedAt:'2026-10-02T00:00:00Z',left:2,limit:3,since:{talked:5,events:2,steps:1},now});
 assert.deepEqual(s.object,{title:'シリーズA の資金調達',sub:'前回の確定（10/02）から 8週間',score:52});
 assert.equal(s.usedUp,null);assert.deepEqual(s.data.map(r=>r.value),['5人','2回','1']);
 const u=reviewStartVM({language:'ja',goal:'g',score:0,confirmedAt:null,left:0,limit:3,since:null,now});
 assert.deepEqual(u.usedUp,{title:'今月の見直しは使い切りました',resets:'12月1日に戻ります（あと 2日）',pips:true});assert.equal(u.object.sub,'');assert.equal(u.data.length,0);
 assert.equal(reviewStartVM({language:'ja',goal:'g',score:0,confirmedAt:null,left:0,limit:3,reason:'ai_budget',since:null,now}).usedUp!.pips,false);
 assert.equal(resetsText('ja',new Date('2026-12-31T16:00:00Z')),'2月1日に戻ります（あと 31日）');
 assert.equal(sinceShort(new Date(now.getTime()-3600_000).toISOString(),'ja',now),'前回の確定は今日です');
 assert.equal(nsPlanReviewFixture(73).stage,'start');assert.equal(nsPlanReviewFixture(74).start!.usedUp!.pips,true);assert.equal(nsPlanReviewFixture(70).stage,'failed');
});
test('offline (72): sending / confirming are off',()=>{
 assert.equal(reviewVM(input(view(),{text:'x',offline:true})).send!.canSend,false);
 assert.equal(nsPlanReviewFixture(72).offline,true);assert.equal(nsPlanReviewFixture(71).notice!.action,'retry');
});
