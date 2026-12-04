import type { OrbitLanguage } from '../../../api/contract/language';
import type { PlanDraftView, PlanGoalKind, PlanIntakeView, PlanPremiseRow } from '../../../api/contract/plan-v2';
import { PLAN_GOAL_KIND_COPY, PLAN_QUESTION_COPY, planCopy } from '../../../api/compute/plan-template-copy';
import { PLAN_GOAL_TEMPLATES } from '../../../api/compute/plan-templates';
import { activeMembers, capabilityLabel, isKnownGoalKind, teamDraftOf, teamGaps } from '../../../screens/plan/plan-model';
import { adjustTotals, draftAdjustStateOf, summarySegments, type DraftAdjustState } from '../../../screens/plan/plan-draft-v3-model';
import {plan as jaPlan} from '../../../i18n/ja/plan';
import {plan as zhPlan} from '../../../i18n/zh/plan';
import {plan as enPlan} from '../../../i18n/en/plan';
import { taskPlanFlowNsText as ja } from '../../../i18n/ja/taskPlanFlowNs';
import { taskPlanFlowNsText as zh } from '../../../i18n/zh/taskPlanFlowNs';
import { taskPlanFlowNsText as en } from '../../../i18n/en/taskPlanFlowNs';
export type FlowCopyKey = keyof typeof ja;
export const flowCopy = {ja,zh,en};
export function flowText(language:OrbitLanguage,key:FlowCopyKey,p:Record<string,string|number>={}) {return flowCopy[language][key].replace(/\{(\w+)\}/gu,(m,k:string)=>p[k]===undefined?m:String(p[k]));}
export const FLOW_GOAL_KINDS = ['fundraising','launch','sales','hiring','partnership','career'] as const;
export const flowKindLabel=(kind:PlanGoalKind,language:OrbitLanguage)=>planCopy(PLAN_GOAL_KIND_COPY[kind],language);
export const FLOW_KIND_ICONS = ['wallet','chart','users','user','link','route'] as const;
export type AnswerDraft = {values:string[];text:string;touched:boolean};
export function flowAnswers(intake:PlanIntakeView):Record<string,AnswerDraft>{return Object.fromEntries((intake.questions??[]).map(q=>[q.id,{values:[...(q.guess?.values??[])],text:q.guess?.text??'',touched:false}]))}
export function flowQuestions(intake:PlanIntakeView,language:OrbitLanguage){
 if(!isKnownGoalKind(intake.goalKind))return [];
 const template=PLAN_GOAL_TEMPLATES[intake.goalKind];
 return (intake.questions??[]).flatMap(q=>{const source=template.questions.find(s=>s.id===q.id),copy=PLAN_QUESTION_COPY[q.id];if(!source||!copy)return [];return [{id:q.id,title:planCopy(copy.prompt,language),why:q.why,multi:source.type==='multi',guess:Boolean(q.guess),options:source.options.map(value=>({value,label:copy.options[value]?planCopy(copy.options[value]!,language):value}))}];});
}
export type KnownRow = {label:string;value:string;state:'done'|'checking'|'asking'|'later'};
export function flowKnown(intake:PlanIntakeView,language:OrbitLanguage):KnownRow[]{
 const t=(key:FlowCopyKey,p?:Record<string,string|number>)=>flowText(language,key,p),{me,team,purpose}=intake.background;
 const members=activeMembers(team.value.mode,team.value.members),gaps=isKnownGoalKind(intake.goalKind)?teamGaps(intake.goalKind,team.value.mode,team.value.members,teamDraftOf(team.value.members)).map(k=>capabilityLabel(k,language)):[];
 const level=purpose.value.selectedLevel??purpose.value.suggestedLevel;
 const stance=me.value.stance?t(({owner:'stanceOwner',cofounder:'stanceCofounder',employee:'stanceEmployee',individual:'stanceIndividual'} as const)[me.value.stance]):'';
 const state=(at:string|null)=>at?'done' as const:'checking' as const;
 return [{label:t('me'),value:[stance,me.value.headline].filter(Boolean).join(' · '),state:state(me.confirmedAt)},{label:t('wants'),value:me.value.wants,state:state(me.confirmedAt)},{label:t('team'),value:t('teamCount',{n:members.length})+(members.filter(m=>!m.isSelf).length?`（${members.filter(m=>!m.isSelf).map(m=>m.name).join('、')}）`:''),state:state(team.confirmedAt)},{label:t('gaps'),value:gaps.join(' · '),state:state(team.confirmedAt)},{label:t('purpose'),value:purpose.confirmedAt?(purpose.value.rungs.find(r=>r.level===level)?.text??''):t('checking'),state:state(purpose.confirmedAt)},{label:t('premise'),value:intake.premise?.map(r=>r.value).join(' · ')??(purpose.confirmedAt?t('premiseLater'):'—'),state:intake.premise?'done':purpose.confirmedAt?'asking':'later'}];
}
export type DraftTypeVM={key:string;letter:string;name:string;sub:string;count:number;points:number;on:boolean;changed:boolean;revised:boolean;countChanged:boolean;pointsChanged:boolean;label:string};
export type DraftVM={conclusion:string;summary:{text:string;bold?:boolean;ref?:number}[];verdict:string|null;verdictDetail:string|null;confidence:string|null;answerCount:number;sourceCount:number;types:DraftTypeVM[];event:{count:number;points:number};total:number;valid:boolean;people:number;stages:{key:string;title:string;done:string;letters:string[]}[];sources:{id:string;n:number;title:string;sub:string;url:string}[];premise:readonly PlanPremiseRow[];used:number;limit:number;turns:PlanDraftView['turns'];};
export function flowDraft(draft:PlanDraftView,language:OrbitLanguage,state:DraftAdjustState=draftAdjustStateOf(draft.content)):DraftVM{
 const content=draft.content,totals=adjustTotals(content,state),t=(k:FlowCopyKey,p?:Record<string,string|number>)=>flowText(language,k,p);
 const verdict=content.verdict?t(({feasible:'verdictFeasible',conditional:'verdictConditional',not_recommended:'verdictNotRecommended'} as const)[content.verdict]):null;
 const confidence=content.confidence?t(({high:'confidenceHigh',mid:'confidenceMid',low:'confidenceLow'} as const)[content.confidence.level]):null;
 const confidenceLabel=confidence?t('confidence',{level:confidence}):null;
 const types=content.personTypes.map((v,i)=>{const a=state.types[v.key]!,stage=content.steps.findIndex(s=>s.personTypeKeys.includes(v.key)),prefix=`personTypes.${v.slot}`;const revised=draft.turns.at(-1)?.changes.some(change=>change.accepted!==false&&change.before!==change.after&&(change.path===prefix||change.path.startsWith(prefix+'.')))??false;const countChanged=a.targetCount!==v.targetCount,pointsChanged=a.allocation!==v.allocation;return {key:v.key,letter:String.fromCharCode(65+i),name:v.shortLabel,sub:[stage>=0?t('stageTitle',{n:stage+1,title:''}).replace(/ · $/u,''):null,v.roleSituation].filter(Boolean).join(' · '),label:v.shortLabel,count:a.targetCount,points:a.allocation,on:a.on,revised,countChanged,pointsChanged,changed:revised||countChanged||pointsChanged};});
 const segments=content.summary?summarySegments(content.summary, content.sources??[], draft.premise):[];
 return {conclusion:content.conclusion,summary:(segments.length?segments.map(s=>s.kind==='text'?{text:s.text,bold:s.bold}:s.kind==='source'?{text:'',ref:s.n}:{text:t('guess')}):content.diagnosis?[{text:content.diagnosis}]:[]),verdict,verdictDetail:content.verdict?t(content.verdict==='feasible'?'feasibleDetail':content.verdict==='conditional'?'conditionalDetail':'notRecommendedDetail'):null,confidence:confidenceLabel,answerCount:new Set(draft.premise.filter(r=>/^q[1-5]$/u.test(r.source)).map(r=>r.source)).size,sourceCount:content.sources?.length??draft.citations.length,types,event:{count:state.event.targetCount,points:state.event.allocation},total:totals.total,valid:totals.ok,people:totals.peopleCount,stages:content.steps.map((s,i)=>({key:s.key,title:t('stageTitle',{n:i+1,title:s.title}),done:s.doneCriteria,letters:types.filter(v=>s.personTypeKeys.includes(v.key)).map(v=>v.letter)})),sources:content.sources?.flatMap((source,i)=>{if(source.kind==='web'){let host='';try{host=new URL(source.url).hostname;}catch{}return [{id:source.id,n:i+1,title:source.title,sub:[host,Number.isFinite(Date.parse(source.fetchedAt))?planCopy({ja:jaPlan['plan.v3.sourceFetched'],zh:zhPlan['plan.v3.sourceFetched'],en:enPlan['plan.v3.sourceFetched']},language).replace('{date}',new Date(source.fetchedAt).toLocaleDateString(language==='en'?'en-US':language==='zh'?'zh-CN':'ja-JP',{month:'numeric',day:'numeric'})):''].filter(Boolean).join(' · '),url:source.url}];}const c=draft.citations.find(c=>c.id===source.landscapeId);return c?[{id:source.id,n:i+1,title:c.title,sub:[c.sourceLabel,c.updatedOn].filter(Boolean).join(' · '),url:c.sourceUrl}]:[];})??draft.citations.map((s,i)=>({id:s.id,n:i+1,title:s.title,sub:[s.sourceLabel,s.updatedOn].filter(Boolean).join(' · '),url:s.sourceUrl})),premise:draft.premise,used:draft.aiFixUsed,limit:draft.aiFixLimit,turns:draft.turns};
}
