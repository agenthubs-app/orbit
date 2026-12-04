import {useEffect,useRef,useState} from 'react';
import {useIsFocused,useRouter,type Href} from 'expo-router';
import type {PlanGoalKind,PlanIntakeListResponse} from '../../../api/contract/plan-v2';
import {useOrbitApiBaseUrl} from '../../../api/ApiBaseUrlProvider';
import {useOrbitAuthSession} from '../../../api/AuthSessionProvider';
import {guessGoalKindByKeywords} from '../../../api/compute/plan-templates';
import {PLAN_GOAL_KIND_COPY,planCopy} from '../../../api/compute/plan-template-copy';
import {useOrbitLocale} from '../../../i18n/OrbitLocaleContext';
import {usePlanApi} from '../../../screens/plan/plan-api';
import {GOAL_KIND_DEBOUNCE_MS,GOAL_KIND_MIN_LENGTH,newIdempotencyKey} from '../../../screens/plan/plan-model';
import {useFailureText} from '../../../screens/plan/plan-ui';
import {PlanButton} from '../../task-plan-components';
import {NsPlanFlowView,FlowText,type FlowActions} from './NsPlanFlowView';
import {flowText} from './ns-task-plan-flow-model';
export function NsPlanGoalScreen(){
 const router=useRouter(),api=usePlanApi(),auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl(),focused=useIsFocused(),{language,t}=useOrbitLocale(),failureText=useFailureText();
 const [goal,setGoal]=useState(''),[kind,setKind]=useState<PlanGoalKind|null>(null),[intakes,setIntakes]=useState<PlanIntakeListResponse|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[reload,setReload]=useState(0),[loadedScope,setLoadedScope]=useState('');
 const picked=useRef(false),asked=useRef(''),lock=useRef(false),alive=useRef(true),sequence=useRef(0),latest=useRef(goal);latest.current=goal;
 const attempt=useRef<{fingerprint:string;key:string}|null>(null);
 const ready=Boolean(focused&&auth.ready&&auth.signedIn&&auth.actorId&&server.ready&&!auth.offline),scope=JSON.stringify([auth.actorId,auth.cookieHeader,server.baseUrl,language]);
 const identity=JSON.stringify([auth.actorId,server.baseUrl]),inputIdentity=useRef(identity);
 const live=useRef({ready,scope});live.current={ready,scope};
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;sequence.current++;};},[]);
 useEffect(()=>{if(inputIdentity.current===identity)return;inputIdentity.current=identity;latest.current='';setGoal('');setKind(null);picked.current=false;asked.current='';attempt.current=null;setError('');},[identity]);
 useEffect(()=>{if(!ready||!alive.current||!live.current.ready||live.current.scope!==scope)return;const run=++sequence.current;setIntakes(null);void api.listIntakes().then(r=>{if(!alive.current||run!==sequence.current||live.current.scope!==scope||!live.current.ready)return;if(r.ok){setLoadedScope(scope);setIntakes(r.data);}else setError(failureText(r.failure));});return()=>{sequence.current++;};},[api,ready,scope,reload]);
 useEffect(()=>{const text=goal.trim();if(!ready||picked.current||[...text].length<GOAL_KIND_MIN_LENGTH||asked.current===text)return;const timer=setTimeout(()=>{if(!alive.current||!live.current.ready||live.current.scope!==scope||picked.current||latest.current.trim()!==text)return;asked.current=text;void api.goalKind(text).then(r=>{if(r.ok&&alive.current&&live.current.scope===scope&&live.current.ready&&!picked.current&&latest.current.trim()===text)setKind(r.data.goalKind);});},GOAL_KIND_DEBOUNCE_MS);return()=>clearTimeout(timer);},[api,goal,ready,scope]);
 const shown=ready&&loadedScope===scope?intakes:null;
 const blocked=!shown||shown.newGoalsLeftThisMonth<=0||shown.activeGoals>=shown.activeGoalLimit;
 async function create(){const text=goal.trim()||(kind?planCopy(PLAN_GOAL_KIND_COPY[kind],language):'');if(lock.current||!ready||!alive.current||!live.current.ready||live.current.scope!==scope||inputIdentity.current!==identity||loadedScope!==scope||blocked||!text)return;lock.current=true;setBusy(true);setError('');const goalKind=kind??guessGoalKindByKeywords(text),fingerprint=JSON.stringify([scope,text,goalKind]);if(attempt.current?.fingerprint!==fingerprint)attempt.current={fingerprint,key:newIdempotencyKey('intake')};try{const r=await api.createIntake({goalKind,goalText:text,idempotencyKey:attempt.current.key,source:'task'});if(!alive.current||live.current.scope!==scope||!live.current.ready)return;if(r.ok){attempt.current=null;router.push(r.data.href as Href);}else{if(r.failure.kind!=='network')attempt.current=null;setError(failureText(r.failure));}}finally{lock.current=false;if(alive.current)setBusy(false);}}
 const actions:FlowActions={back:()=>router.canGoBack()?router.back():router.replace('/task?seg=plan' as Href),goal:setGoal,kind:k=>{picked.current=true;setKind(k);},create:()=>void create(),resume:id=>{if(!alive.current||!live.current.ready||live.current.scope!==scope)return;const r=shown?.intakes.find(r=>r.intakeId===id);if(r)router.push(r.href as Href);},editBackground:()=>{},level:()=>{},purpose:()=>{},answer:()=>{},answerText:()=>{},answers:()=>{},retry:()=>{},editPremise:()=>{},count:()=>{},points:()=>{},remove:()=>{},fixText:()=>{},fix:()=>{},redraft:()=>{},confirm:()=>{},source:()=>{},info:()=>{}};
 const quota=shown?(shown.newGoalsLeftThisMonth<=0?t('plan.limit.goalMonthly'):shown.activeGoals>=shown.activeGoalLimit?t('plan.limit.goalActive'):null):null;
 return <NsPlanFlowView key={identity} vm={{stage:0,state:'goal',goal:ready&&inputIdentity.current===identity?goal:'',goalKind:ready&&inputIdentity.current===identity?kind:null,createBlocked:blocked,resumes:shown?.intakes.map(r=>{const stage=r.status==='background'?'background':r.status==='questions'||r.status==='premise'?'questions':r.status==='drafting'||r.status==='drafted'?'draft':null,date=new Date(r.updatedAt),label=Number.isFinite(date.getTime())?date.toLocaleDateString(language==='en'?'en-US':language==='zh'?'zh-CN':'ja-JP',{month:'numeric',day:'numeric'}):r.updatedAt.slice(0,10);return {id:r.intakeId,goal:r.goal,sub:stage?t('plan.goal.resumeWhere',{stage:flowText(language,stage),date:label}):label};})??[]}} actions={actions} busy={busy||!ready||!shown} notice={error?<><FlowText accessibilityRole="alert">{error}</FlowText><PlanButton label={flowText(language,'retry')} onPress={()=>setReload(n=>n+1)}/></>:quota?<FlowText accessibilityRole="alert">{quota}</FlowText>:null}/>;
}
