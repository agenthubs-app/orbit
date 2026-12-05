import * as Clipboard from 'expo-clipboard';
import {useIsFocused,useLocalSearchParams,useRouter,type Href} from 'expo-router';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {PlanGoalKind,PlanPendingDecisionResult,PlanCommandResult,PlanGoalListItem,PlanIntakeListResponse,PlanLegacyItem,PlanV2Detail,PlanV2SummaryResponse} from '../../../api/contract/plan-v2';
import {planDoneHref,planDraftEditHref,planLegacyHref,planNewGoalHref,planReviewHref,planTaskSegmentHref,planTypeHref} from '../../../api/compute/plan-href';
import {useOrbitAuthSession} from '../../../api/AuthSessionProvider';
import {useOrbitApiBaseUrl} from '../../../api/ApiBaseUrlProvider';
import {currentCoveredTab,setCoveredTab} from '../../../components/tab-bar-cover';
import {useToast} from '../../../components/ui/Toast';
import {useOrbitLocale} from '../../../i18n/OrbitLocaleContext';
import {usePlanApi,type PlanResult} from '../../../screens/plan/plan-api';
import {newIdempotencyKey} from '../../../screens/plan/plan-model';
import {usePlanAwardToast} from '../../../screens/plan/usePlanAwardToast';
import {goalEditChange} from '../../../screens/plan/plan-review-model';
import {useFailureText} from '../../../screens/plan/plan-ui';
import {PLAN_COPY_FRESH_MS} from '../../../screens/plan/plan-copies';
import {readThroughPageCopy} from '../../../data/sync/page-copy-through';
import type {PageCopyId} from '../../../data/sync/page-copies';
import {usePageCopySession} from '../../../hooks/usePageCopySession';
import {usePageCopyResource} from '../../../hooks/usePageCopyResource';
import {accountScreenResponseSchema} from '../../../screens/me/account-response';
import {HOME_COPY_FRESH_MS} from '../../../screens/home/home-widget-model';
import {firstProfileGoalForPlan} from '../../../api/compute/profile-onboarding-goal';
import {planIntakeListResponseSchema,planLegacyListResponseSchema,planV2DetailSchema,planV2SummaryResponseSchema} from '../../../api/schema/plan-v2';
import {EventsOfflineNotice} from '../../../screens/events/v2/EventsOfflineNotice';
import {designState} from '../../../screens/add/design-state';
import {NsText} from '../../NsText';
import {usePlanStyles} from '../../task-plan-components';
import {NsTaskPlanView,type PlanEdit,type PlanViewActions} from './NsTaskPlanView';
import {nsPlanBody,nsPlanGoalText,nsPlanGoalEditSeed,OX,PX,planText,type NsPlanOverlay,type NsPlanPrep,type NsPlanVM} from './ns-task-plan-model';
const first=(v:string|string[]|undefined)=>Array.isArray(v)?v[0]:v;
export function NsTaskPlanScreen(){const auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl();return <PlanSession key={JSON.stringify([auth.actorId,auth.cookieHeader,server.baseUrl])}/>;}
function PlanSession(){const api=usePlanApi(),auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl(),router=useRouter(),focused=useIsFocused(),{language}=useOrbitLocale(),toast=useToast(),failureText=useFailureText(),{whenReady}=usePageCopySession(),{s}=usePlanStyles();
 const params=useLocalSearchParams<{plan?:string|string[];design?:string|string[]}>(),requested=first(params.plan),design=designState(params.design);
 const [data,setData]=useState<{state:NsPlanVM['state'];detail:PlanV2Detail|null;goals:readonly PlanGoalListItem[];intakes:PlanIntakeListResponse|null;legacy:readonly PlanLegacyItem[];offlineAt:string|null}>({state:'loading',detail:null,goals:[],intakes:null,legacy:[],offlineAt:null});
 const [overlay,setOverlay]=useState<NsPlanOverlay>(null),[prep,setPrep]=useState<NsPlanPrep|null>(null),[edit,setEdit]=useState<PlanEdit|undefined>(),[error,setError]=useState(''),[busy,setBusy]=useState(false),sequence=useRef(0),alive=useRef(true),lock=useRef(false);
 const ready=focused&&auth.ready&&auth.signedIn&&server.ready&&Boolean(auth.actorId);
 // Same self-profile copy as the Task entry; only the empty plan needs the saved goal.
 const profileCopy=usePageCopyResource<unknown>('/api/profile',()=>false,{copy:{id:'self-profile'},scopeKey:JSON.stringify([auth.actorId,auth.cookieHeader,server.baseUrl]),freshForMs:HOME_COPY_FRESH_MS,enabled:ready&&data.state==='none',accept:value=>accountScreenResponseSchema.safeParse(value).success});
 const profileResult=profileCopy.kind==='success'||profileCopy.kind==='empty'?accountScreenResponseSchema.safeParse(profileCopy.data):null;
 const savedGoal=profileResult?.success?firstProfileGoalForPlan(profileResult.data.profile?.relationshipGoal??'').text.trim()||null:null;
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;sequence.current++;};},[]);
 const load=useCallback(async(force=false)=>{const run=++sequence.current;let offlineAt:string|null=null;
  const through=async<T,>(id:PageCopyId,variant:string,schema:{safeParse:(v:unknown)=>{success:boolean}},read:()=>Promise<PlanResult<T>>):Promise<PlanResult<T>>=>{const got=await readThroughPageCopy(whenReady,{id,variant},{accept:v=>schema.safeParse(v).success,force,freshForMs:PLAN_COPY_FRESH_MS},read,r=>r.ok?{data:r.data}:{network:r.failure.kind==='network'});if(got.from==='failed')return got.result;if(got.offlineAt&&(!offlineAt||got.offlineAt<offlineAt))offlineAt=got.offlineAt;return {ok:true,data:got.data,status:200};};
  const [summary,intakes]=await Promise.all([through('home-plan-summary','main',planV2SummaryResponseSchema,api.summary),through('plan-intakes','main',planIntakeListResponseSchema,api.listIntakes)]);
  if(run!==sequence.current||!alive.current)return;
  if(!summary.ok){setData(p=>({...p,state:p.detail?'plan':'error'}));setError(failureText(summary.failure));return;}
  const goals=summary.data.goals,selected=requested?goals.find(g=>g.planId===requested&&g.status==='active'):null;
  const id=selected?.planId??summary.data.current?.planId??goals.find(g=>g.status==='active'&&!g.sample)?.planId;
  if(id){const detail=await through('plan-overview',id,planV2DetailSchema,()=>api.overview(id));if(run!==sequence.current||!alive.current)return;if(!detail.ok){setError(failureText(detail.failure));setData(p=>({...p,state:p.detail?'plan':'error'}));return;}setData({state:'plan',detail:detail.data,goals,intakes:intakes.ok?intakes.data:null,legacy:[],offlineAt});setError('');}
  else{const legacy=await through('plan-legacy','main',planLegacyListResponseSchema,api.legacyList);if(run!==sequence.current||!alive.current)return;setData({state:'none',detail:null,goals,intakes:intakes.ok?intakes.data:null,legacy:legacy.ok?legacy.data.plans:[],offlineAt});setError('');}
 },[api,requested,whenReady,language]);
 useEffect(()=>{if(ready)void load();else sequence.current++;},[load,ready]);
 useEffect(()=>{if(overlay!=='switch'||!ready)return;let current=true;void api.legacyList().then(r=>{if(current&&r.ok)setData(d=>({...d,legacy:r.data.plans}));});return()=>{current=false;};},[api,overlay,ready]);
 const poll=useRef({planId:'',count:0});
 useEffect(()=>{const d=data.detail;if(!ready||d?.home?.state!=='pending'){poll.current={planId:d?.planId??'',count:0};return;}if(poll.current.planId!==d.planId)poll.current={planId:d.planId,count:0};if(poll.current.count>=10)return;const timer=setTimeout(()=>{poll.current.count++;void load(true);},3000);return()=>clearTimeout(timer);},[ready,data.detail,load]);
 const detail=data.detail,body=detail?nsPlanBody(detail,data.goals):null;
 const fullForm=focused&&Boolean((overlay==='prep'&&prep)||(overlay==='edit'&&body&&edit));
 useEffect(()=>{
  if(!fullForm)return;
  setCoveredTab('task');
  return()=>{if(currentCoveredTab()==='task')setCoveredTab(null);};
 },[fullForm]);
 const vm:NsPlanVM={designOnly:false,state:data.state,plan:body,side:null,legacy:Boolean(data.legacy.length),none:data.state==='none'?{savedGoal,newGoalsLeft:data.intakes?.newGoalsLeftThisMonth??null,activeLimit:data.intakes?.activeGoalLimit??2}:null};
 const showAward=usePlanAwardToast(detail?.planId??'',()=>void load(true));
 useEffect(()=>{if(overlay!=='prep'||!detail||!prep)return;const latest=nsPlanBody(detail,data.goals).actions.find(a=>a.key===prep.actionKey)?.prep;if(latest)setPrep(latest);},[detail,overlay]);
 const open=(next:NsPlanOverlay)=>{if(next==='edit'&&detail)setEdit(nsPlanGoalEditSeed(detail));setOverlay(next);};
 useEffect(()=>{const o=({goals:'switch',edit:'edit',review:'review',achieve:'achieve'} as Record<string,NsPlanOverlay>)[design??''];if(o&&detail)open(o);},[design,detail?.planId]);
 const push=(href:string)=>router.push(href as Href),back=()=>router.canGoBack()?router.back():router.replace('/task' as Href);
 async function write<T,>(work:()=>Promise<PlanResult<T>>,done:(value:T)=>Promise<void>|void){if(lock.current||!ready||auth.offline||data.offlineAt)return;lock.current=true;setBusy(true);setError('');try{const result=await work();if(!alive.current)return;if(!result.ok){setError(failureText(result.failure));if(result.failure.kind==='stale'||result.failure.kind==='achieved')await load(true);return;}await done(result.data);}catch{if(alive.current)setError(planText(OX.saveFailed,language));}finally{lock.current=false;if(alive.current)setBusy(false);}}
 const actions:PlanViewActions={back,newGoal:()=>push(planNewGoalHref('app')),type:id=>detail&&push(planTypeHref('app',detail.planId,id)),retry:()=>void load(true),overlay:open,done:id=>push(planDoneHref('app',id)),legacy:()=>{const p=data.legacy[0];if(p)push(planLegacyHref('app',p.planId));},switchGoal:id=>{if(id===detail?.planId)return open(null);void write(()=>api.openGoal(id),async()=>{open(null);router.setParams({plan:id});});},
 action:a=>{if(a.prep){setPrep(a.prep);open('prep');}else if(a.eventHref)push(a.eventHref.replace(/^\/app\//u,'/'));},
 decide:d=>{if(!detail)return;if(d.kind==='candidate'&&d.href)return push(d.href);if(d.manualQuestions?.length){setError(planText(PX.memoManual,language));return;}void write<PlanCommandResult|PlanPendingDecisionResult>(()=>d.kind==='step'&&d.stepKey?api.completeStep(detail.planId,d.stepKey,newIdempotencyKey('step-complete')):api.acceptPending(d.id,newIdempotencyKey('pending-accept')),async r=>{if('award'in r&&r.award)showAward([r.award],planText(d.title,language),'');await load(true);});},
 manual:()=>{if(detail)void write(()=>api.openManualEdit(detail.planId,newIdempotencyKey('manual-open')),d=>push(planDraftEditHref('app',d.draftId)));},
 review:()=>{if(detail)void write(()=>api.startReview(detail.planId,newIdempotencyKey('review-open')),()=>push(planReviewHref('app',detail.planId)));},
 achieve:()=>{if(detail)void write(()=>api.achieve(detail.planId,detail.revision,newIdempotencyKey('achieve')),()=>push(planDoneHref('app',detail.planId)));},
 copy:p=>{void Clipboard.setStringAsync(p.draft.text).then(()=>toast.success(planText(OX.copied,language)));},
 regenerate:p=>{if(detail)void write(()=>api.homeRegenerate(detail.planId,p.actionKey,newIdempotencyKey('prep-regenerate')),async()=>{await load(true);});},
 note:p=>{if(p.contactId)push(`/contacts/log?contactId=${encodeURIComponent(p.contactId)}`);},
 saveGoal:rebuild=>{if(!detail||!edit)return;const goalText=edit.kind==='fundraising'?nsPlanGoalText(edit.goal,edit.amount,edit.was,detail.goal):edit.goal.trim();const change=goalEditChange(detail,{goalText,goalKind:edit.kind==='unknown'?null:edit.kind as PlanGoalKind,goalNote:edit.note});if(!change||(rebuild&&!change.goalText&&!change.goalKind))return;void write(()=>api.editGoal(detail.planId,{...change,expectedRevision:detail.revision,mode:rebuild?'save_and_rebuild':'save_only',idempotencyKey:newIdempotencyKey('goal-edit')}),async r=>{if(rebuild)push(planReviewHref('app',detail.planId));else{open(null);await load(true);}});}
 };
 return <NsTaskPlanView vm={vm} actions={actions} overlay={overlay} prep={prep} edit={edit} onEdit={next=>setEdit(e=>e?{...e,...next}:e)} busy={busy||Boolean(auth.offline||data.offlineAt)} notice={<>{data.offlineAt?<EventsOfflineNotice lastSyncedAt={data.offlineAt}/>:null}{error?<NsText accessibilityRole="alert" style={s.p14}>{error}</NsText>:null}</>}/>;
}
