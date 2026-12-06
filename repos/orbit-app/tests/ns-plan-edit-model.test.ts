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

// PF-APP3（画板 64–69 · 75）
import {allocationTotal,canRemoveType,isKnownGoalKind,removeType,unusedTemplateSlots} from '../src/screens/plan/plan-model';
import {addDefaults,addSheetVM,addTypeWith,removeSheetVM} from '../src/ns/pages/task-plan-flow/ns-plan-edit-model';
const kind=isKnownGoalKind(data.draft.goalKind)?data.draft.goalKind:null;
/** 模板 6 枠都在用：先外す「弁護士」空出一枠。 */
const freeOne=()=>{const r=removeType(manualEditStateOf(data.draft.content),kind,'lawyer');assert.ok(r.ok);return r.ok?r.state:manualEditStateOf(data.draft.content);};

test('65: adding a type uses the chosen points — reflowed from the highest types, total stays 100 (bug: was added at 0)',()=>{
 const state=freeOne(),slot=unusedTemplateSlots(state,kind)[0];
 assert.equal(slot?.slot,'lawyer');
 const r=addTypeWith(state,kind,slot!.slot,slot!.targetCount,10,'ja');
 assert.ok(r.ok);if(!r.ok)return;
 const added=r.state.types.find(x=>x.slot===slot!.slot)!;
 assert.equal(added.allocation,10);assert.equal(allocationTotal(r.state),100);
 // 扣分的是原来配点最高的类型（5 点ずつ）
 const lost=state.types.filter(x=>r.state.types.find(y=>y.key===x.key)!.allocation<x.allocation);
 assert.deepEqual(lost.map(x=>[x.key,x.allocation-r.state.types.find(y=>y.key===x.key)!.allocation]),[['funded_founder',5],['vc_partner',5]]);
 // 人数也按选的
 const r2=addTypeWith(state,kind,slot!.slot,slot!.targetCount+2,5,'ja');assert.ok(r2.ok);if(r2.ok)assert.equal(r2.state.types.find(x=>x.slot===slot!.slot)!.targetCount,slot!.targetCount+2);
 // 0 点 = 原样加入
 const r0=addTypeWith(state,kind,slot!.slot,slot!.targetCount,0,'ja');assert.ok(r0.ok);if(r0.ok)assert.equal(r0.state.types.find(x=>x.slot===slot!.slot)!.allocation,0);
 // 面板：默认 10 点 · 旧 → 新的行 = 被扣的类型 · 能确定
 const d=addDefaults(state,kind,'ja')!;assert.equal(d.points,10);assert.equal(d.slot,slot!.slot);
 const sheet=addSheetVM(state,kind,d,'ja');assert.equal(sheet.kind,'add');
 if(sheet.kind==='add'){assert.equal(sheet.canAdd,true);assert.equal(sheet.rows.length,lost.length+(r.state.event.allocation!==state.event.allocation?1:0));assert.ok(sheet.rows.every(x=>x.to<x.from));assert.match(sheet.options[0]!.sub,/おすすめ \d+人/u);}
});
test('66: no free template slot → the add sheet says so',()=>{
 const state=manualEditStateOf(data.draft.content);assert.equal(unusedTemplateSlots(state,kind).length,0);
 assert.equal(addDefaults(state,kind,'ja'),null);assert.deepEqual(addSheetVM(state,kind,null,'ja'),{kind:'addNone'});
});
test('64: remove sheet previews the reflow (object · rows · unchanged line · effect with Step numbers)',()=>{
 const state=manualEditStateOf(data.draft.content);
 const type=state.types.find(x=>x.allocation>0&&canRemoveType(state,x.slot))!;
 const sheet=removeSheetVM(state,kind,type.key,'ja');assert.ok(sheet);if(!sheet)return;
 assert.equal(sheet.title,`${type.shortLabel}を外しますか？`);assert.match(sheet.sub,new RegExp(`^配点 ${type.allocation} · 目標 ${type.targetCount}人`,'u'));
 assert.equal(sheet.body,`${type.allocation}点を 5点ずつ、配点の高いタイプから順に配り直します。`);
 assert.equal(sheet.rows.reduce((a,r)=>a+r.to-r.from,0),type.allocation);
 assert.ok(sheet.keep===null||sheet.keep.endsWith('合計 100'));
 const steps=state.steps.flatMap((s,i)=>s.personTypeKeys.includes(type.key)?[i+1]:[]);
 assert.equal(sheet.effect.includes('chip からも外れます'),steps.length>0);
 assert.equal(removeSheetVM({...state,types:[state.types[0]!]},kind,state.types[0]!.key,'ja'),null);
});
test('75: change rows carry the left square — step number / type letter / event, removed ones gone',()=>{
 const origin=manualEditStateOf(data.draft.content);
 const extra={...origin.types[0]!,key:'extra',slot:'extra',shortLabel:'追加タイプ',targetCount:1,allocation:0,isNew:true};
 const state={...origin,steps:origin.steps.slice(1),types:[...origin.types.slice(1),extra],event:{...origin.event,targetCount:origin.event.targetCount+1}};
 const ch=editChanges(origin,state,'ja');
 const removedStep=ch.find(c=>c.lead.kind==='step'&&c.gone)!;assert.deepEqual(removedStep.lead,{kind:'step',n:1});assert.equal(removedStep.tag,'削除');
 const removedType=ch.find(c=>c.lead.kind==='type'&&c.gone)!;assert.equal(removedType.lead.kind==='type'&&removedType.lead.letter,'A');assert.equal(removedType.text,origin.types[0]!.shortLabel);
 const added=ch.find(c=>c.lead.kind==='type'&&c.tag==='追加')!;assert.equal(added.text,'追加タイプ · 1人 · 0点');
 assert.equal(ch.at(-1)!.lead.kind,'event');assert.equal(ch.at(-1)!.tag,'人数');
 // 顺序：Step → 类型 → イベント
 const order=ch.map(c=>c.lead.kind);assert.ok(order.lastIndexOf('step')<order.indexOf('type'));
});
test('69: offline keeps editing but cannot save; 67 failed has no rows',()=>{
 const origin=manualEditStateOf(data.draft.content),state={...origin,steps:origin.steps.map((s,i)=>i===0?{...s,title:'x'}:s)};
 assert.equal(editVM({...base(),origin,state}).canStart,true);
 assert.equal(editVM({...base(),origin,state,offline:true}).canStart,false);
 const failed=editVM({...base(),origin:null,state:null,failed:true});assert.equal(failed.failed,true);assert.equal(failed.steps.length,0);
 assert.equal(nsPlanEditFixture(75).changes.length,10);assert.equal(nsPlanEditFixture(64).sheet?.kind,'remove');assert.equal(nsPlanEditFixture(66).sheet?.kind,'addNone');
});
