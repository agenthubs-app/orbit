// PF-APP2 / PF-APP3 · プランを手動で編集 新风格（画板 62–69 · 75）。读写沿用旧 PlanManualEditScreen（usePlanApi + plan-model）：
//   读 getDraft（见直し稿读不到时退到 getReview）；状态 = manualEditStateOf；配点 ±5 / 人数 ±1 走共享 reflow（获得済み等都守住）；
//   保存 = manualEditRequest + 同内容同幂等键；成功 → 回到计划（见直し稿给「方案を更新しました」）；见直し稿 STALE →「最新を読み込む」重开。
//   读失败 → 画板 67（横幅 + 再読み込み + 骨架）；保存失败 → 画板 68 横幅；断网 → 画板 69（主按钮灰 + Toast）。
//   タイプを追加 = 画板 65：选空枠 / 人数 / 配点，确认时 addTypeWith（先 0 点加入，再按选的配点走 changeAllocation）。打开页面只读。
import {useRouter,type Href} from 'expo-router';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import type {PlanDraftView} from '../../../api/contract/plan-v2';
import {planReviewHref,planTaskSegmentHref} from '../../../api/compute/plan-href';
import {PLAN_EVENT_SLOT} from '../../../api/compute/plan-templates';
import {useOrbitApiBaseUrl} from '../../../api/ApiBaseUrlProvider';
import {useOrbitAuthSession} from '../../../api/AuthSessionProvider';
import {openMainTab} from '../../../components/shell-navigation';
import {useToast} from '../../../components/ui/Toast';
import {useOrbitLocale} from '../../../i18n/OrbitLocaleContext';
import {usePlanApi,type PlanFailure} from '../../../screens/plan/plan-api';
import {canRemoveType,editAllocation,editTargetCount,isKnownGoalKind,manualEditRequest,manualEditStateOf,moveStep,newIdempotencyKey,removeType,type EditOutcome,type ManualEditState} from '../../../screens/plan/plan-model';
import {NsPlanEditView,type EditActions} from './NsPlanEditView';
import {addDefaults,addSheetVM,addTypeWith,editVM,removeSheetVM,type EditSheet,type EditVM} from './ns-plan-edit-model';
import {usePlanOffline} from './use-plan-offline';
import {flowText,type FlowCopyKey} from './ns-task-plan-flow-model';

const ERRORS:Record<string,FlowCopyKey>={not_multiple_of_step:'edErrStep',below_earned:'edErrBelowEarned',skipped_locked:'edErrSkipped',target_below_met:'edErrBelowMet',cannot_remove_with_points:'edErrHasPoints'};

export function NsPlanEditScreen({draftId}:{draftId:string}){
 const api=usePlanApi(),router=useRouter(),auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl(),toast=useToast(),{language}=useOrbitLocale();
 const t=(k:FlowCopyKey,p?:Record<string,string|number>)=>flowText(language,k,p);
 const [draft,setDraft]=useState<PlanDraftView|null>(null);
 const [failed,setFailed]=useState(false);
 const [state,setState]=useState<ManualEditState|null>(null);
 const [open,setOpen]=useState<string|null>(null);
 const [removing,setRemoving]=useState<string|null>(null);
 const [adding,setAdding]=useState<{slot:string;count:number;points:number}|'none'|null>(null);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState<EditVM['notice']>(null);
 const [,setFailure]=useState<PlanFailure|null>(null);
 const offline=usePlanOffline(()=>toast.success(t('reconnected')));
 const attempt=useRef<{fingerprint:string;key:string}|null>(null),seq=useRef(0);

 const read=useCallback(async()=>{
  let result=await api.getDraft(draftId);
  if(!result.ok&&result.failure.kind!=='network'){const review=await api.getReview(draftId);if(review.ok)result={ok:true,data:review.data.draft,status:review.status};}
  if(!result.ok){setFailed(true);return;}
  setFailed(false);setDraft(result.data);setState(manualEditStateOf(result.data.content,result.data.slotState));setNotice(null);setFailure(null);setOpen(null);
 },[api,draftId]);
 useEffect(()=>{if(!auth.ready||!server.ready)return;void read();},[auth.ready,read,server.ready]);

 const kind=draft&&isKnownGoalKind(draft.goalKind)?draft.goalKind:null;
 const origin=useMemo(()=>draft?manualEditStateOf(draft.content,draft.slotState):null,[draft]);
 const review=draft?.kind==='review';
 const back=draft?.planId?planTaskSegmentHref('app',draft.planId):planTaskSegmentHref('app');
 const close=()=>router.canGoBack()?router.back():openMainTab(router,back);
 // 改不动（获得済み以下 / 跳过 / 没地方扣）→ 短 toast（不占页面）；保存失败才出横幅。
 const apply=(r:EditOutcome)=>{if(r.ok){setState(r.state);return true;}toast.error(t(ERRORS[r.error]??'edErrNoRoom'));return false;};
 const setStep=(id:string,patch:Partial<ManualEditState['steps'][number]>)=>state&&setState({...state,steps:state.steps.map(x=>x.id===id?{...x,...patch}:x)});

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
  setNotice(f.kind==='stale'?{title:t('edStaleTitle'),sub:t('edStaleSub'),action:'reload'}:f.kind==='used'?{title:t('manualUsedToast'),sub:null,action:null}:{title:t('edSaveFailedTitle'),sub:t('edSaveFailedSub'),action:'retry'});
 };
 const reloadLatest=async()=>{
  if(!draft)return;
  if(!review||!draft.planId){void read();return;}
  setBusy(true);
  const result=await api.startReview(draft.planId,newIdempotencyKey('review-start'));
  setBusy(false);
  if(result.ok)router.replace(planReviewHref('app',draft.planId) as Href);else setNotice({title:t('edSaveFailedTitle'),sub:t('edSaveFailedSub'),action:'reload'});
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
  removeType:key=>{if(!state)return;const type=state.types.find(x=>x.key===key);if(type&&state.types.length>1&&canRemoveType(state,type.slot))setRemoving(key);else toast.error(t('edErrHasPoints'));},
  addType:()=>{if(state)setAdding(addDefaults(state,kind,language)??'none');},
  pickType:slot=>{if(state)setAdding(addDefaults(state,kind,language,slot)??'none');},
  addCount:d=>{if(adding&&adding!=='none')setAdding({...adding,count:Math.max(1,adding.count+d)});},
  addPoints:d=>{if(adding&&adding!=='none')setAdding({...adding,points:Math.max(0,adding.points+d*5)});},
  confirmSheet:()=>{
   if(!state)return;
   if(removing){apply(removeType(state,kind,removing));setRemoving(null);return;}
   if(adding&&adding!=='none'&&apply(addTypeWith(state,kind,adding.slot,adding.count,adding.points,language)))setAdding(null);
  },
  closeSheet:()=>{setRemoving(null);setAdding(null);},
  save:()=>{void save();},
  notice:()=>{if(notice?.action==='reload')void reloadLatest();else if(notice?.action==='retry')void save();},
  reload:()=>{setBusy(true);void read().finally(()=>setBusy(false));},
 };

 let sheet:EditSheet=null;
 if(state&&removing)sheet=removeSheetVM(state,kind,removing,language);
 else if(state&&adding)sheet=addSheetVM(state,kind,adding==='none'?null:adding,language);
 const vm=editVM({language,review,purpose:draft?(draft.purposeText??draft.goal):'',used:Boolean(draft&&(draft.status!=='open'||!draft.manualEditAvailable)),failed,offline,origin,state,open,
  canAddType:Boolean(state),busy:busy||(!draft&&!failed),notice,sheet});
 return <NsPlanEditView vm={vm} actions={actions}/>;
}
