import type { OrbitLanguage } from '../../../api/contract/language';
import type { PlanDraftView, PlanGoalKind, PlanIntakeView, PlanPremiseRow, PlanStance } from '../../../api/contract/plan-v2';
import type { BgVM, PlannedVM } from './NsPlanFlowParts';
import { PLAN_GOAL_KIND_COPY, PLAN_QUESTION_COPY, planCopy } from '../../../api/compute/plan-template-copy';
import { PLAN_GOAL_TEMPLATES } from '../../../api/compute/plan-templates';
import { activeMembers, capabilityLabel, currentBlock, isKnownGoalKind, teamDraftOf, teamGaps, type TeamMemberDraft } from '../../../screens/plan/plan-model';
import { adjustTotals, draftAdjustStateOf, isDraftV3, summarySegments, type DraftAdjustState } from '../../../screens/plan/plan-draft-v3-model';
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
 const t=(key:FlowCopyKey,p?:Record<string,string|number>)=>flowText(language,key,p),{me,team,purpose}=intake.background,current=currentBlock(intake);
 const members=activeMembers(team.value.mode,team.value.members),gaps=isKnownGoalKind(intake.goalKind)?teamGaps(intake.goalKind,team.value.mode,team.value.members,teamDraftOf(team.value.members)).map(k=>capabilityLabel(k,language)):[];
 const level=purpose.value.selectedLevel??purpose.value.suggestedLevel;
 const stance=me.value.stance?t(STANCE_CHIP[me.value.stance]):'';
 const state=(at:string|null,block:'me'|'team'|'purpose')=>at?'done' as const:current===block?'checking' as const:'later' as const;
 const teamState=state(team.confirmedAt,'team'),purposeState=state(purpose.confirmedAt,'purpose');
 const premise=intake.premise,guessed=premise?.filter(r=>r.guessed).length??0;
 return [{label:t('me'),value:[stance,me.value.headline].filter(Boolean).join(' · '),state:state(me.confirmedAt,'me')},{label:t('wants'),value:me.value.wants,state:state(me.confirmedAt,'me')},{label:t('team'),value:teamState==='later'?'—':t('teamCount',{n:members.length})+(members.filter(m=>!m.isSelf).length?`（${members.filter(m=>!m.isSelf).map(m=>m.name).join('、')}）`:''),state:teamState},{label:t('gaps'),value:teamState==='later'?'—':gaps.join(' · ')||'—',state:teamState},{label:t('purpose'),value:purposeState==='later'?'—':purpose.confirmedAt?(purpose.value.rungs.find(r=>r.level===level)?.text??''):t('checking'),state:purposeState},{label:t('premise'),value:premise?(guessed?t('premiseCount',{n:premise.length,g:guessed}):t('premiseCountPlain',{n:premise.length})):purpose.confirmedAt?t('premiseLater'):'—',state:premise?'done':purpose.confirmedAt?'asking':'later'}];
}
const STANCE_CHIP={owner:'chipOwner',cofounder:'chipCofounder',employee:'chipEmployee',individual:'chipIndividual'} as const;
/** わたし / チーム 的本地编辑（确定前不发请求）。 */
export interface BgLocal{stance:PlanStance|null;wants:string;mode:'solo'|'team';team:Record<string,TeamMemberDraft>}
export function bgLocalOf(intake:PlanIntakeView):BgLocal{const {me,team}=intake.background;return {stance:me.value.stance,wants:me.value.wants,mode:team.value.mode,team:teamDraftOf(team.value.members)};}
/** 画板 49 / 50 / 51 / 54 的数据（下書き行、能力表、変更 标记）。 */
export function flowBackground(intake:PlanIntakeView,language:OrbitLanguage,local:BgLocal,editing:'me'|'team'|null):BgVM|null{
 const t=(key:FlowCopyKey,p?:Record<string,string|number>)=>flowText(language,key,p),{me,team,purpose}=intake.background,current=currentBlock(intake),block=editing??(current==='me'||current==='team'?current:null);
 if(!block)return null;
 const kind=isKnownGoalKind(intake.goalKind)?intake.goalKind:null,failed=intake.aiSteps.background.state==='failed';
 const savedGaps=kind?teamGaps(kind,team.value.mode,team.value.members,teamDraftOf(team.value.members)):[],members=activeMembers(team.value.mode,team.value.members);
 const others=members.filter(m=>!m.isSelf).map(m=>m.name),level=purpose.value.selectedLevel??purpose.value.suggestedLevel,rung=purpose.value.rungs.find(r=>r.level===level)?.text??'';
 const teamText=[t('teamCount',{n:members.length})+(others.length?`（${others.join('、')}）`:''),savedGaps.length?t('addGapSub',{names:savedGaps.map(k=>capabilityLabel(k,language)).join(' · ')}):null].filter(Boolean).join(' · ');
 const meText=[me.value.stance?t(STANCE_CHIP[me.value.stance]):null,me.value.wants].filter(Boolean).join(' · ');
 const line=(b:'me'|'team'|'purpose',title:string,text:string,confirmed:boolean)=>({block:b,state:b===block?'open' as const:confirmed?'done' as const:'later' as const,text:t('rowLine',{title,text:b===block?'':confirmed?text:(b===current?t('checkingNow'):failed?t('draftFailed'):t('draftPrefix',{text}))})});
 const rows=[line('me',t('me'),meText,Boolean(me.confirmedAt)),line('team',t('teamBlock'),teamText,Boolean(team.confirmedAt)),line('purpose',t('purpose'),rung,Boolean(purpose.confirmedAt))];
 const shownMembers=activeMembers(local.mode,team.value.members);
 const caps=kind?PLAN_GOAL_TEMPLATES[kind].capabilities.map(key=>{const on=shownMembers.map(m=>(local.team[m.memberId]?.capabilities??m.capabilities).includes(key)),was=shownMembers.map(m=>m.capabilities.includes(key));return {key,label:capabilityLabel(key,language),on,changed:editing==='team'&&on.some((v,i)=>v!==was[i])};}):[];
 const stanceChanged=editing==='me'&&local.stance!==me.value.stance&&me.value.stance&&local.stance;
 const wantsChanged=editing==='me'&&local.wants.trim()!==me.value.wants;
 const teamChanged=local.mode!==team.value.mode||caps.some(c=>c.changed);
 return {block,edit:Boolean(editing),long:!editing&&block==='me',rows,
  me:{name:me.value.name,sub:[me.value.headline,t('fromProfile')].filter(Boolean).join(' · '),stance:local.stance,stanceFrom:stanceChanged?t('changeHint',{from:t(STANCE_CHIP[me.value.stance!]),to:t(STANCE_CHIP[local.stance!])}):null,wants:local.wants,wantsChanged},
  team:{mode:local.mode,title:kind?t('capTitle',{kind:planCopy(PLAN_GOAL_KIND_COPY[kind],language)}):null,members:shownMembers.map(m=>({id:m.memberId,name:m.name,self:m.isSelf})),caps,count:t('capCount',{n:caps.length})},
  canSave:block==='me'?Boolean(local.stance&&local.wants.trim()&&(stanceChanged||wantsChanged)):teamChanged,
  canConfirm:block==='me'?Boolean(local.stance&&local.wants.trim()):true};
}
/** 前提行的出处（背景 / 記録 / Q n · 推測）。 */
export function premiseSource(row:PlanPremiseRow,language:OrbitLanguage){const base=row.source==='background'?flowText(language,'sourceBackground'):row.source==='record'?flowText(language,'sourceRecord'):row.source.toUpperCase();return row.guessed?`${base} · ${flowText(language,'guess')}`:base;}
export function premiseOptions(kind:PlanGoalKind|null,key:string,language:OrbitLanguage){if(!kind)return [];const template=PLAN_GOAL_TEMPLATES[kind].questions.find(q=>q.id===key),copy=PLAN_QUESTION_COPY[key];return template&&copy?template.options.map(id=>({id,label:copy.options[id]?planCopy(copy.options[id]!,language):id})):[];}
/** 画板 60：确定后的只读摘要。 */
export function flowPlanned(intake:PlanIntakeView,draft:PlanDraftView|null,language:OrbitLanguage):PlannedVM{
 const t=(key:FlowCopyKey,p?:Record<string,string|number>)=>flowText(language,key,p),at=new Date(draft?.updatedAt??intake.updatedAt);
 const date=Number.isFinite(at.getTime())?at.toLocaleDateString(language==='en'?'en-US':language==='zh'?'zh-CN':'ja-JP',{month:'2-digit',day:'2-digit'}):'';
 const content=draft?.content,v3=content&&isDraftV3(content)?content:null,level=intake.background.purpose.value.selectedLevel;
 const history=[level?{label:t('sourceBackground'),value:t('historyBackground',{n:level})}:null,intake.questions?.length?{label:t('questions'),value:t('historyQuestions',{n:intake.questions.length})}:null,draft?.aiFixUsed?{label:t('historyFix'),value:t('historyTimes',{n:draft.aiFixUsed})}:null,draft&&!draft.manualEditAvailable?{label:t('historyManual'),value:t('historyTimes',{n:1})}:null].filter((r):r is {label:string;value:string}=>Boolean(r));
 return {kind:'planned',note:t('plannedNote',{date}),conclusion:content?.conclusion??'',types:v3?v3.personTypes.slice(0,8).map((v,i)=>({letter:String.fromCharCode(65+i),name:v.shortLabel,value:t('typeValue',{count:v.targetCount,points:v.allocation})})):[],history};
}
export type DraftTypeVM={key:string;letter:string;name:string;sub:string;count:number;points:number;on:boolean;changed:boolean;revised:boolean;countChanged:boolean;pointsChanged:boolean;label:string};
export type DraftVM={conclusion:string;summary:{text:string;bold?:boolean;ref?:number}[];verdict:string|null;verdictDetail:string|null;confidence:string|null;answerCount:number;sourceCount:number;types:DraftTypeVM[];event:{count:number;points:number};total:number;valid:boolean;people:number;stages:{key:string;title:string;done:string;letters:string[]}[];sources:{id:string;n:number;title:string;sub:string;url:string}[];premise:readonly PlanPremiseRow[];used:number;limit:number;turns:PlanDraftView['turns'];/** PF-APP2：false = 已手动编辑过 / 稿不是 open（「手動で編集」灰掉）。缺省 = 可用。 */manualAvailable?:boolean;};
export function flowDraft(draft:PlanDraftView,language:OrbitLanguage,state:DraftAdjustState=draftAdjustStateOf(draft.content)):DraftVM{
 const content=draft.content,totals=adjustTotals(content,state),t=(k:FlowCopyKey,p?:Record<string,string|number>)=>flowText(language,k,p);
 const verdict=content.verdict?t(({feasible:'verdictFeasible',conditional:'verdictConditional',not_recommended:'verdictNotRecommended'} as const)[content.verdict]):null;
 const confidence=content.confidence?t(({high:'confidenceHigh',mid:'confidenceMid',low:'confidenceLow'} as const)[content.confidence.level]):null;
 const confidenceLabel=confidence?t('confidence',{level:confidence}):null;
 const types=content.personTypes.map((v,i)=>{const a=state.types[v.key]!,stage=content.steps.findIndex(s=>s.personTypeKeys.includes(v.key)),prefix=`personTypes.${v.slot}`;const revised=draft.turns.at(-1)?.changes.some(change=>change.accepted!==false&&change.before!==change.after&&(change.path===prefix||change.path.startsWith(prefix+'.')))??false;const countChanged=a.targetCount!==v.targetCount,pointsChanged=a.allocation!==v.allocation;return {key:v.key,letter:String.fromCharCode(65+i),name:v.shortLabel,sub:[stage>=0?t('stageTitle',{n:stage+1,title:''}).replace(/ · $/u,''):null,v.roleSituation].filter(Boolean).join(' · '),label:v.shortLabel,count:a.targetCount,points:a.allocation,on:a.on,revised,countChanged,pointsChanged,changed:revised||countChanged||pointsChanged};});
 const segments=content.summary?summarySegments(content.summary, content.sources??[], draft.premise):[];
 return {conclusion:content.conclusion,summary:(segments.length?segments.map(s=>s.kind==='text'?{text:s.text,bold:s.bold}:s.kind==='source'?{text:'',ref:s.n}:{text:t('guess')}):content.diagnosis?[{text:content.diagnosis}]:[]),verdict,verdictDetail:content.verdict?t(content.verdict==='feasible'?'feasibleDetail':content.verdict==='conditional'?'conditionalDetail':'notRecommendedDetail'):null,confidence:confidenceLabel,answerCount:new Set(draft.premise.filter(r=>/^q[1-5]$/u.test(r.source)).map(r=>r.source)).size,sourceCount:content.sources?.length??draft.citations.length,types,event:{count:state.event.targetCount,points:state.event.allocation},total:totals.total,valid:totals.ok,people:totals.peopleCount,stages:content.steps.map((s,i)=>({key:s.key,title:t('stageTitle',{n:i+1,title:s.title}),done:s.doneCriteria,letters:types.filter(v=>s.personTypeKeys.includes(v.key)).map(v=>v.letter)})),sources:content.sources?.flatMap((source,i)=>{if(source.kind==='web'){let host='';try{host=new URL(source.url).hostname;}catch{}return [{id:source.id,n:i+1,title:source.title,sub:[host,Number.isFinite(Date.parse(source.fetchedAt))?planCopy({ja:jaPlan['plan.v3.sourceFetched'],zh:zhPlan['plan.v3.sourceFetched'],en:enPlan['plan.v3.sourceFetched']},language).replace('{date}',new Date(source.fetchedAt).toLocaleDateString(language==='en'?'en-US':language==='zh'?'zh-CN':'ja-JP',{month:'numeric',day:'numeric'})):''].filter(Boolean).join(' · '),url:source.url}];}const c=draft.citations.find(c=>c.id===source.landscapeId);return c?[{id:source.id,n:i+1,title:c.title,sub:[c.sourceLabel,c.updatedOn].filter(Boolean).join(' · '),url:c.sourceUrl}]:[];})??draft.citations.map((s,i)=>({id:s.id,n:i+1,title:s.title,sub:[s.sourceLabel,s.updatedOn].filter(Boolean).join(' · '),url:s.sourceUrl})),premise:draft.premise,used:draft.aiFixUsed,limit:draft.aiFixLimit,turns:draft.turns,manualAvailable:draft.manualEditAvailable&&draft.status==='open'};
}
