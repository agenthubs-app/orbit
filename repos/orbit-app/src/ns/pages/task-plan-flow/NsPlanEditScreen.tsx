// PF-APP2 · プランを手動で編集 新风格（画板 62 / 63）。读写沿用旧 PlanManualEditScreen（usePlanApi + plan-model）：
//   读 getDraft（见直し稿读不到时退到 getReview）；状态 = manualEditStateOf；配点 ±5 / 人数 ±1 走共享 reflow（获得済み等都守住）；
//   保存 = manualEditRequest + 同内容同幂等键；成功 → 回到计划（见直し稿给「方案を更新しました」）；见直し稿 STALE →「最新を読み込む」重开。
//   读失败 → 旧页面（它有重试卡；新稿没画）。打开页面只读。
import {useRouter,type Href} from 'expo-router';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import type {PlanDraftView} from '../../../api/contract/plan-v2';
import {PLAN_SHORT_NAME_COPY,planCopy} from '../../../api/compute/plan-template-copy';
import {planReviewHref,planTaskSegmentHref} from '../../../api/compute/plan-href';
import {PLAN_EVENT_SLOT} from '../../../api/compute/plan-templates';
import {useOrbitApiBaseUrl} from '../../../api/ApiBaseUrlProvider';
import {useOrbitAuthSession} from '../../../api/AuthSessionProvider';
import {openMainTab} from '../../../components/shell-navigation';
import {useToast} from '../../../components/ui/Toast';
import {useOrbitLocale} from '../../../i18n/OrbitLocaleContext';
import {usePlanApi,type PlanFailure} from '../../../screens/plan/plan-api';
import {addType,editAllocation,editTargetCount,isKnownGoalKind,manualEditRequest,manualEditStateOf,moveStep,newIdempotencyKey,removeType,unusedTemplateSlots,type ManualEditState} from '../../../screens/plan/plan-model';
import {PlanManualEditScreen} from '../../../screens/plan/PlanManualEditScreen';
import {NsPlanEditView,type EditActions} from './NsPlanEditView';
import {editVM,type EditSheet,type EditVM} from './ns-plan-edit-model';
import {flowText,type FlowCopyKey} from './ns-task-plan-flow-model';

const ERRORS:Record<string,FlowCopyKey>={not_multiple_of_step:'edErrStep',below_earned:'edErrBelowEarned',skipped_locked:'edErrSkipped',target_below_met:'edErrBelowMet',cannot_remove_with_points:'edErrHasPoints'};

export function NsPlanEditScreen({draftId}:{draftId:string}){
 const api=usePlanApi(),router=useRouter(),auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl(),toast=useToast(),{language}=useOrbitLocale();
 const t=(k:FlowCopyKey,p?:Record<string,string|number>)=>flowText(language,k,p);
 const [draft,setDraft]=useState<PlanDraftView|null>(null);
 const [legacy,setLegacy]=useState(false);
 const [state,setState]=useState<ManualEditState|null>(null);
 const [open,setOpen]=useState<string|null>(null);
 const [removing,setRemoving]=useState<string|null>(null);
 const [adding,setAdding]=useState(false);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState<EditVM['notice']>(null);
 const [failure,setFailure]=useState<PlanFailure|null>(null);
 const attempt=useRef<{fingerprint:string;key:string}|null>(null),seq=useRef(0);

 const read=useCallback(async()=>{
  let result=await api.getDraft(draftId);
  if(!result.ok&&result.failure.kind!=='network'){const review=await api.getReview(draftId);if(review.ok)result={ok:true,data:review.data.draft,status:review.status};}
  if(!result.ok){setLegacy(true);return;}
  setDraft(result.data);setState(manualEditStateOf(result.data.content,result.data.slotState));setNotice(null);setFailure(null);setOpen(null);
 },[api,draftId]);
 useEffect(()=>{if(!auth.ready||!server.ready)return;void read();},[auth.ready,read,server.ready]);

 const kind=draft&&isKnownGoalKind(draft.goalKind)?draft.goalKind:null;
 const origin=useMemo(()=>draft?manualEditStateOf(draft.content,draft.slotState):null,[draft]);
 const review=draft?.kind==='review';
 const back=draft?.planId?planTaskSegmentHref('app',draft.planId):planTaskSegmentHref('app');
 const close=()=>router.canGoBack()?router.back():openMainTab(router,back);
 const apply=(r:ReturnType<typeof editAllocation>)=>{if(r.ok){setState(r.state);setNotice(null);}else setNotice({text:t(ERRORS[r.error]??'edErrNoRoom'),action:null});};
 const setStep=(id:string,patch:Partial<ManualEditState['steps'][number]>)=>state&&setState({...state,steps:state.steps.map(x=>x.id===id?{...x,...patch}:x)});
 const typeName=(key:string)=>key===PLAN_EVENT_SLOT?t('event'):state?.types.find(x=>x.key===key)?.shortLabel??'';

 const save=async()=>{
  if(!draft||!state||busy)return;
  const body=manualEditRequest(state,draft.revision,'');
  const fingerprint=JSON.stringify(body);
  if(attempt.current?.fingerprint!==fingerprint)attempt.current={fingerprint,key:newIdempotencyKey('manual')};
  setBusy(true);setNotice(null);setFailure(null);
  const result=await api.manualEdit(draft.draftId,{...body,idempotencyKey:attempt.current.key});
  setBusy(false);
  if(result.ok){if(review)toast.success(t('rvUpdated'));openMainTab(router,result.data.href);return;}
  if(result.failure.kind!=='network')attempt.current=null;
  setFailure(result.failure);
  const f=result.failure;
  setNotice(f.kind==='stale'&&review?{text:t('rvStale'),action:'reload'}:f.kind==='used'?{text:t('manualUsedToast'),action:null}:{text:t('edSaveFailed'),action:f.kind==='stale'?'reload':'retry'});
 };
 const reloadLatest=async()=>{
  if(!draft)return;
  if(!review||!draft.planId){void read();return;}
  setBusy(true);
  const result=await api.startReview(draft.planId,newIdempotencyKey('review-start'));
  setBusy(false);
  if(result.ok)router.replace(planReviewHref('app',draft.planId) as Href);else setNotice({text:t('edSaveFailed'),action:'retry'});
 };

 const actions:EditActions={
  back:close,
  reset:()=>{if(origin){setState(origin);setNotice(null);setOpen(null);}},
  openStep:id=>setOpen(id),
  stepTitle:(id,v)=>setStep(id,{title:v}),
  stepDone:(id,v)=>setStep(id,{doneCriteria:v}),
  stepType:(id,key)=>{const step=state?.steps.find(x=>x.id===id);if(step)setStep(id,{personTypeKeys:step.personTypeKeys.includes(key)?step.personTypeKeys.filter(k=>k!==key):[...step.personTypeKeys,key]});},
  removeStep:id=>state&&state.steps.length>1&&setState({...state,steps:state.steps.filter(x=>x.id!==id)}),
  addStep:()=>{if(!state)return;const id=`new-${(seq.current+=1)}`;setState({...state,steps:[...state.steps,{id,key:null,title:'',doneCriteria:'',personTypeKeys:[],originalTitle:null}]});setOpen(id);},
  moveStep:(id,to)=>{if(!state)return;let next=state,from=next.steps.findIndex(x=>x.id===id);while(from!==to&&from>=0){next=moveStep(next,id,to>from?1:-1);from+=to>from?1:-1;}setState(next);},
  count:(key,d)=>{if(!state)return;const cur=key===PLAN_EVENT_SLOT?state.event.targetCount:state.types.find(x=>x.key===key)?.targetCount??1;apply(editTargetCount(state,kind,key,cur+d));},
  points:(key,d)=>{if(!state)return;const cur=key===PLAN_EVENT_SLOT?state.event.allocation:state.types.find(x=>x.key===key)?.allocation??0;apply(editAllocation(state,kind,key,cur+d*5));},
  removeType:key=>setRemoving(key),
  addType:()=>setAdding(true),
  pickType:slot=>{if(state)apply(addType(state,kind,slot,language));setAdding(false);},
  confirmSheet:()=>{if(state&&removing)apply(removeType(state,kind,removing));setRemoving(null);},
  closeSheet:()=>{setRemoving(null);setAdding(false);},
  save:()=>{void save();},
  notice:()=>{if(notice?.action==='reload')void reloadLatest();else if(notice?.action==='retry')void save();},
 };

 if(legacy)return <PlanManualEditScreen draftId={draftId}/>;
 let sheet:EditSheet=null;
 if(state&&removing){
  const preview=removeType(state,kind,removing),type=state.types.find(x=>x.key===removing);
  if(preview.ok&&type){
   const rows=[...preview.state.types.map(x=>({key:x.key,to:x.allocation})),{key:PLAN_EVENT_SLOT,to:preview.state.event.allocation}].map(r=>{const from=r.key===PLAN_EVENT_SLOT?state.event.allocation:state.types.find(x=>x.key===r.key)?.allocation??0;return {name:typeName(r.key),value:from===r.to?String(r.to):t('rvToArrow',{a:from,b:r.to})};});
   sheet={kind:'remove',key:removing,title:t('edRemoveTitle',{name:type.shortLabel}),body:t('edRemoveBody',{points:type.allocation}),rows};
  }
 }else if(state&&adding)sheet={kind:'add',options:unusedTemplateSlots(state,kind).map(x=>({slot:x.slot,label:planCopy(PLAN_SHORT_NAME_COPY[x.slot]??{en:x.slot,ja:x.slot,zh:x.slot},language)}))};
 const vm=editVM({language,review,purpose:draft?(draft.purposeText??draft.goal):'',used:Boolean(draft&&(draft.status!=='open'||!draft.manualEditAvailable)),origin,state,open,
  canAddType:Boolean(state&&unusedTemplateSlots(state,kind).length),busy:busy||!draft,notice:failure&&!notice?{text:t('edSaveFailed'),action:'retry'}:notice,sheet});
 return <NsPlanEditView vm={vm} actions={actions}/>;
}
