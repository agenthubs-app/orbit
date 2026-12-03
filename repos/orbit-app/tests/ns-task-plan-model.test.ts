import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import type {PlanV2Detail} from '../src/api/contract/plan-v2';
import {nsPlanBody,nsPlanGoalEditSeed,nsPlanGoalText,planText,PX} from '../src/ns/pages/task-plan/ns-task-plan-model';
const mock=JSON.parse(readFileSync(new URL('./fixtures/plan-home-v3-mock.json',import.meta.url),'utf8')) as Record<string,PlanV2Detail>;
const detail=()=>structuredClone(mock.fund!);
test('v2 has no fabricated first actions, prep, confirmation date or talked count',()=>{const d=detail();delete d.home;const b=nsPlanBody(d,[],new Date('2026-11-29'));assert.equal(b.actionsState,'none');assert.deepEqual(b.actions,[]);assert.equal(b.confirmedOn,null);assert.equal(b.talkedPeople,null);assert.equal(b.score,d.score.total);});
test('pending and failed home never retain actionable rows',()=>{for(const state of ['pending','failed'] as const){const d=detail();d.home={...d.home!,state};const b=nsPlanBody(d,[]);assert.equal(b.actionsState,state);assert.equal(b.actions.length,0);}});
test('mapped type routes keep item ids and skipped types do not inflate the people target',()=>{const d=detail();const b=nsPlanBody(d,[]);assert.deepEqual(b.types.map(t=>t.itemId),d.content.personTypes.map(t=>t.itemId));assert.equal(b.types[0]!.letter,'A');assert.equal(b.need,d.content.personTypes.filter(t=>!t.skipped).reduce((n,t)=>n+t.targetCount,0));});
test('candidate provenance is network date, not invented business-card origin',()=>{const d=detail();d.pending=[{id:'candidate-x',kind:'candidate',itemId:d.content.personTypes[0]!.itemId,title:'Type',detail:'Person',contactId:'c1',createdAt:'2026-11-27T00:00:00Z'} as NonNullable<PlanV2Detail['pending']>[number]];const b=nsPlanBody(d,[]);assert.match(planText(b.decisions[0]!.src,'ja'),/^人脈/);assert.match(b.decisions[0]!.href!,/^\/plans\//);});
test('three language copy resolves parameters and nested source messages',()=>{for(const l of ['ja','zh','en'] as const){assert.ok(planText(PX.progress,l));assert.equal(planText({j:['a',{t:PX.pts,p:{n:7}}]},l).includes('7'),true);}});

test('the goal-edit seed keeps the existing fundraising amount on note-only edits',()=>{const d=detail();d.goalKind='fundraising';d.goal='シリーズA（3億円）';const seed=nsPlanGoalEditSeed(d);assert.equal(seed.amount,'3億円');assert.equal(seed.was,'3億円');assert.equal(seed.goal,d.goal);});

test('spaced fundraising amounts are found and never appended twice',()=>{const d=detail();d.goalKind='fundraising';d.goal='シリーズA（3 億円）';assert.equal(nsPlanGoalEditSeed(d).amount,'3 億円');assert.equal(nsPlanGoalText('シリーズA で 5 億円を調達する','5 億円','3 億円',d.goal),'シリーズA で 5 億円を調達する');});
test('a note-only goal save keeps exact currency spacing and an explicitly cleared amount is removed',()=>{const original='シリーズA（3 億円）';assert.equal(nsPlanGoalText(original,'3億円','3 億円',original),original);assert.equal(nsPlanGoalText(original,'','3 億円',original),'シリーズA');});
