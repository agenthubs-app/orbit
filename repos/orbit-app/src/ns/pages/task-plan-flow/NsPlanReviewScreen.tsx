// PF-APP2 · 方案を見直す 新风格（画板 58 / 59 / 61）。读写沿用旧 PlanReviewScreen（usePlanApi），口径照 Web review-live.ts：
//   没有开着的见直し（DRAFT_NOT_FOUND）或读失败 → 旧页面（开始入口 / 重试卡都在那边，新稿没画）；
//   确定后留在本页，重读这份草稿显示「方案を更新しました」；STALE / 已关闭 →「最新を読み込む」（重开不扣次数）；
//   AI 失败 →「もう一度」重送（不扣次数）；用完 → 重读，按用完状态显示。打开页面只读，写都在点击时发生。
import {useRouter,type Href} from 'expo-router';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {PlanDraftChange,PlanPremiseRow,PlanReviewView} from '../../../api/contract/plan-v2';
import {planDraftEditHref,planTaskSegmentHref} from '../../../api/compute/plan-href';
import {useOrbitApiBaseUrl} from '../../../api/ApiBaseUrlProvider';
import {useOrbitAuthSession} from '../../../api/AuthSessionProvider';
import {openMainTab} from '../../../components/shell-navigation';
import {useToast} from '../../../components/ui/Toast';
import {useOrbitLocale} from '../../../i18n/OrbitLocaleContext';
import {usePlanApi,type PlanFailure,type PlanResult} from '../../../screens/plan/plan-api';
import {newIdempotencyKey} from '../../../screens/plan/plan-model';
import {PlanReviewScreen} from '../../../screens/plan/PlanReviewScreen';
import {NsPlanReviewView,type ReviewActions} from './NsPlanReviewView';
import {reviewPremiseEdits,reviewRowChanges,reviewVM,type ReviewVM} from './ns-plan-review-model';
import {flowText} from './ns-task-plan-flow-model';

type Load={kind:'loading'}|{kind:'legacy'}|{kind:'ready';view:PlanReviewView};
type Problem={kind:'stale'}|{kind:'fix'}|{kind:'step';retry:(()=>void)|null}|null;

export function NsPlanReviewScreen({planId}:{planId:string}){
 const api=usePlanApi(),router=useRouter(),auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl(),toast=useToast(),{language}=useOrbitLocale();
 const [load,setLoad]=useState<Load>({kind:'loading'});
 const [earned,setEarned]=useState<number|null>(null);
 const [planPremise,setPlanPremise]=useState<readonly PlanPremiseRow[]|null>(null);
 const [edits,setEdits]=useState<Record<string,string>>({});
 const [editing,setEditing]=useState<{key:string;value:string}|null>(null);
 const [text,setText]=useState('');
 const [busy,setBusy]=useState(false);
 const [problem,setProblem]=useState<Problem>(null);
 const [again,setAgain]=useState(false);
 const running=useRef(false),sequence=useRef(0);
 const back=planTaskSegmentHref('app',planId);

 const read=useCallback(async(draftId?:string)=>{
  const run=(sequence.current+=1);
  const [plan,current]=await Promise.all([api.overview(planId),draftId?api.getReview(draftId):api.currentReview(planId)]);
  if(run!==sequence.current)return;
  setEarned(plan.ok?plan.data.score.total:null);
  setPlanPremise(plan.ok?plan.data.premise:null);
  if(current.ok&&(current.data.draft.status==='open'||current.data.draft.status==='confirmed')){setLoad({kind:'ready',view:current.data});return;}
  // 开始见直し的入口 / 读取失败的重试卡新稿没画 → 旧页面（它自己重读）。
  setLoad({kind:'legacy'});
 },[api,planId]);
 useEffect(()=>{if(!auth.ready||!server.ready)return;void read();},[auth.ready,read,server.ready]);

 const view=load.kind==='ready'?load.view:null,draft=view?.draft??null;
 const setView=useCallback((next:PlanReviewView)=>setLoad({kind:'ready',view:next}),[]);
 const close=()=>router.canGoBack()?router.back():openMainTab(router,back);

 /** 一次点击一次写入；STALE / 已关闭 →「最新を読み込む」。 */
 const write=async<T,>(work:()=>Promise<PlanResult<T>>):Promise<PlanResult<T>|null>=>{
  if(running.current)return null;
  running.current=true;setBusy(true);setProblem(null);
  const result=await work();
  running.current=false;setBusy(false);
  if(!result.ok&&isStale(result.failure))setProblem({kind:'stale'});
  return result;
 };

 const changedRows=draft?reviewPremiseEdits(draft.premise,edits):[];
 const send=async()=>{
  if(!draft||!view)return;
  const note=text.trim();
  if(view.reviewLeftThisMonth<=0||(!changedRows.length&&!note))return;
  const result=await write(()=>api.reviewFix(draft.draftId,changedRows,note||null,newIdempotencyKey('review-fix')));
  if(!result)return;
  if(result.ok){setView(result.data);setEdits({});setText('');setEditing(null);setAgain(false);return;}
  if(result.failure.kind==='reviewLimit'){const fresh=await api.getReview(draft.draftId);setLoad(cur=>fresh.ok?{kind:'ready',view:{...fresh.data,reviewLeftThisMonth:0}}:cur.kind==='ready'?{kind:'ready',view:{...cur.view,reviewLeftThisMonth:0}}:cur);return;}
  if(isStale(result.failure))return;
  setProblem(result.failure.kind==='aiFailed'?{kind:'fix'}:{kind:'step',retry:null});
 };
 const toggleChanges=async(changes:readonly PlanDraftChange[],accepted:boolean)=>{
  if(!draft)return;
  for(const change of changes){
   if(!change.id||(change.accepted!==false)===accepted)continue;
   const result=await write(()=>api.toggleChange(draft.draftId,change.id!,accepted,newIdempotencyKey('review-toggle')));
   if(!result)return;
   if(result.ok){setView(result.data);continue;}
   if(!isStale(result.failure))setProblem({kind:'step',retry:null});
   return;
  }
 };
 const confirm=async()=>{
  if(!draft)return;
  const result=await write(()=>api.confirm(draft.draftId,newIdempotencyKey('review-confirm')));
  if(!result)return;
  // 新稿 61：确定后留在本页显示「方案を更新しました」（重读这份草稿）。
  if(result.ok){void read(draft.draftId);return;}
  if(!isStale(result.failure))setProblem({kind:'step',retry:()=>void confirm()});
 };
 const reloadLatest=async()=>{
  const result=await write(()=>api.startReview(planId,newIdempotencyKey('review-start')));
  if(!result)return;
  if(result.ok){setView(result.data);setEdits({});setText('');setEditing(null);setAgain(false);return;}
  if(result.failure.kind==='achieved'||(result.failure.kind==='other'&&result.failure.reason==='PLAN_NOT_FOUND'))openMainTab(router,back);
 };

 const actions:ReviewActions={
  back:close,
  edit:key=>setEditing(key&&draft?{key,value:edits[key]??draft.premise.find(r=>r.key===key)?.value??''}:null),
  editValue:v=>setEditing(cur=>cur?{...cur,value:v}:cur),
  applyEdit:()=>{if(editing&&editing.value.trim()){setEdits(cur=>({...cur,[editing.key]:editing.value}));setEditing(null);}},
  suggest:key=>{const mark=view?.premiseMarks.find(m=>m.key===key);if(mark?.suggested)setEdits(cur=>({...cur,[key]:mark.suggested!}));},
  other:setText,
  send:()=>{void send();},
  toggle:(key,accepted)=>{if(draft)void toggleChanges(reviewRowChanges(draft,key),accepted);},
  manual:()=>{if(!draft)return;if(!draft.manualEditAvailable||draft.status!=='open'){toast.info(flowText(language,'manualUsedToast'));return;}router.push(planDraftEditHref('app',draft.draftId) as Href);},
  again:()=>{if(!busy&&(view?.reviewLeftThisMonth??0)>0)setAgain(true);},
  keep:()=>openMainTab(router,back),
  confirm:()=>{void confirm();},
  openPlan:()=>openMainTab(router,back),
  notice:()=>{if(problem?.kind==='stale')void reloadLatest();else if(problem?.kind==='fix')void send();else if(problem?.kind==='step'&&problem.retry)problem.retry();},
 };

 if(load.kind==='legacy')return <PlanReviewScreen planId={planId}/>;
 const notice:ReviewVM['notice']=problem?.kind==='stale'?{text:flowText(language,'rvStale'),action:'reload'}:problem?.kind==='fix'?{text:flowText(language,'rvFixFailed'),action:'retry'}:problem?.kind==='step'?{text:flowText(language,'rvStepFailed'),action:problem.retry?'retry':null}:null;
 const vm:ReviewVM=view?reviewVM({view,language,earned,planPremise,edits,editing,text,busy,again,notice})
  :{stage:'send',goal:'',quota:{left:0,limit:0},send:null,turn:null,done:null,notice:null,busy:true};
 return <NsPlanReviewView vm={vm} actions={actions}/>;
}

function isStale(failure:PlanFailure):boolean{return failure.kind==='stale'||(failure.kind==='used'&&failure.reason==='DRAFT_CLOSED')||(failure.kind==='other'&&failure.reason==='DRAFT_CLOSED');}
