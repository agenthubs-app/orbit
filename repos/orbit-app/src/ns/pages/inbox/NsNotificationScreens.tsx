import { useEffect,useRef,useState } from 'react';
import { useLocalSearchParams,useRouter,type Href } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { useOrbitAuthSession } from '../../../api/AuthSessionProvider';
import { useOrbitApiBaseUrl } from '../../../api/ApiBaseUrlProvider';
import type { InboxNotificationDTO,InboxNotificationAction,InboxNotificationActionInput } from '../../../api/contract/inbox-notifications';
import { notificationDetailData,notificationDetailPath } from '../../../api/inbox-notifications';
import { emitMessageStateInvalidation,subscribeMessageStateInvalidation } from '../../../api/message-state';
import { withoutMailSummary } from '../../../api/compute/secretary-source';
import { eventOverviewResponseSchema } from '../../../api/schema/event-overview';
import { useLocalInbox } from '../../../hooks/useLocalInbox';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { localInboxDetail } from '../../../view-models/inbox-local';
import { agentEntryKind } from '../../../screens/inbox/AgentInboxEntries';
import { AgentEntryDetail } from '../../../screens/inbox/AgentEntryDetail';
import { firstParam,useInboxRequests,type ClientGet,type ClientPost } from '../../../screens/inbox/inbox-requests';
import { NsText } from '../../NsText';
import { useNsTheme } from '../../theme';
import { NsOfflineLine } from '../../inbox-components';
import { notificationCopies,notificationIndependentHref,nsNotificationDetail,verifiedNotificationNote,type NotificationSourceVM } from './NsNotificationModel';
import { NsNotificationDetailView,NsNotificationFailure,NsNotificationSourceView,NsNotificationFrame } from './NsNotificationViews';

export function NsNotificationDetailScreen(){return <NotificationRoute source={false}/>;}
export function NsNotificationSourceScreen(){return <NotificationRoute source/>;}
function NotificationRoute({source}:{source:boolean}){const auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl(),params=useLocalSearchParams<{id?:string|string[];filter?:string|string[]}>();const id=firstParam(params.id),filter=firstParam(params.filter),scope=JSON.stringify([server.baseUrl,auth.actorId,auth.cookieHeader,id]);return auth.actorId?<NotificationSession key={scope+source} actorId={auth.actorId} id={id} scopeKey={scope} source={source} secretary={filter==='secretary'}/>:null;}
/** Original NotificationDetail controller: local mirror, receipt overlay, CAS, same-key retries and auto-read. */
function useNotificationRecord(actorId:string,id:string,clientGet:ClientGet,clientPost:ClientPost,isCurrent:()=>boolean){
 const {t,language}=useOrbitLocale();
 const [snapshot,setSnapshot]=useState<{scope:typeof isCurrent;record:InboxNotificationDTO}|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0),[busy,setBusy]=useState(false);
 const pending=useRef<InboxNotificationActionInput|null>(null),lock=useRef(false),autoReadKey=useRef('');
 const local=useLocalInbox(),fromDevice=local.available&&local.freshness.readable,offline=fromDevice&&local.freshness.offline;
 const localRecord=fromDevice?withoutMailSummary([localInboxDetail(local.rows,{actorId,id,language,nowMs:Date.now()})].filter((r):r is InboxNotificationDTO=>r!==null))[0]??null:null;
 const receipt=isCurrent()&&snapshot?.scope===isCurrent?snapshot.record:null;
 const record=receipt&&(!localRecord||receipt.revision>=localRecord.revision)?receipt:localRecord??(local.available?null:receipt);
 const deviceMissing=fromDevice&&!localRecord&&!receipt;
 useEffect(()=>{if(!isCurrent()||local.available)return;setSnapshot(null);if(!id||id==='.'||id==='..'){setError(t('typedInbox.unavailable'));return;}const controller=new AbortController();void clientGet(notificationDetailPath(id)+'?language='+language,{signal:controller.signal}).then(result=>{if(!isCurrent()||controller.signal.aborted)return;const n=result.success?notificationDetailData(result.data,actorId,id):null;if(n){setSnapshot({scope:isCurrent,record:n});setError('');}else setError(t('typedInbox.unavailable'));}).catch(()=>{if(isCurrent()&&!controller.signal.aborted)setError(t('typedInbox.error'));});return()=>controller.abort();},[id,actorId,clientGet,isCurrent,attempt,language,local.available]);
 async function act(action:InboxNotificationAction){if(!record||lock.current||!isCurrent()||!record.actions.includes(action))return;if(offline){setError(t('sync.needsNetwork'));return;}const request=pending.current??{action,expectedRevision:record.revision,idempotencyKey:randomUUID(),...(action==='snooze'?{scheduledFor:new Date(Date.now()+3600000).toISOString()}:{})};pending.current=request;lock.current=true;setBusy(true);
 try{const result=await clientPost(notificationDetailPath(id)+'/actions?language='+language,request);if(!isCurrent())return;const n=result.success?notificationDetailData((result.data as {notification?:unknown})?.notification,actorId,id):null;if(!n){if(!result.success&&[404,409,410].includes(result.status)){pending.current=null;setSnapshot(null);setAttempt(n=>n+1);if(local.available)void local.refresh();}throw new Error();}pending.current=null;setSnapshot({scope:isCurrent,record:n});setError('');emitMessageStateInvalidation();if(local.available)void local.refresh();}catch{if(isCurrent())setError(t('typedInbox.conflict'));}finally{lock.current=false;if(isCurrent())setBusy(false);}}
 useEffect(()=>{if(!record||record.readAt||!record.actions.includes('read')||offline||!isCurrent())return;const key=`${record.id}:${record.revision}`;if(autoReadKey.current===key)return;autoReadKey.current=key;void act('read');},[record?.id,record?.revision,record?.readAt,offline,isCurrent]); // eslint-disable-line react-hooks/exhaustive-deps
 const refresh=()=>{if(local.available)void local.refresh();else setAttempt(v=>v+1);};
 return {record,error,busy,pending:Boolean(pending.current),offline,deviceMissing,local,clientGet,isCurrent,act,refresh,retry:()=>pending.current?void act(pending.current.action):refresh()};
}
function NotificationSession({actorId,id,scopeKey,source,secretary}:{actorId:string;id:string;scopeKey:string;source:boolean;secretary:boolean}){const {clientGet,clientPost,isCurrent}=useInboxRequests(scopeKey),state=useNotificationRecord(actorId,id,clientGet,clientPost,isCurrent),{record}=state,router=useRouter(),{language,t}=useOrbitLocale(),cp=notificationCopies[language],{c}=useNsTheme();const [sourceAttempt,setSourceAttempt]=useState(0),[answer,setAnswer]=useState<{key:string;vm:NotificationSourceVM|null;failed:boolean}|null>(null);
 const sourceKey=record?JSON.stringify([record.id,record.actorId,record.revision,record.sources,language]):'';
 useEffect(()=>subscribeMessageStateInvalidation(()=>setSourceAttempt(v=>v+1)),[]);
 useEffect(()=>{
  if(!record||!isCurrent())return;const controller=new AbortController();setAnswer(null);
  const load=async()=>{const src=record.sources[0],raw=src?.sourceKind==='note'?await clientGet(`/api/notes/${encodeURIComponent(src.sourceId)}`,{signal:controller.signal}):null;
   if(controller.signal.aborted||!isCurrent())return;
   const note=raw?.success?verifiedNotificationNote(raw.data,record):null;
   if(src?.sourceKind==='note'&&!note){setAnswer({key:sourceKey,vm:null,failed:true});return;}
   if(!source){setAnswer({key:sourceKey,vm:null,failed:false});return;}
   if(record.target.status!=='available'){setAnswer({key:sourceKey,vm:null,failed:true});return;}
   let event:NotificationSourceVM['event'];const href=notificationIndependentHref(record);
   if(record.target.kind==='event'&&href){try{const r=await clientGet(`/api/events/${encodeURIComponent(record.target.id)}/overview`,{signal:controller.signal}),parsed=r.success?eventOverviewResponseSchema.safeParse(r.data):null;if(parsed?.success&&parsed.data.eventId===record.target.id)event={id:parsed.data.eventId,title:parsed.data.title,sub:new Intl.DateTimeFormat(language,{month:'numeric',day:'numeric'}).format(new Date(parsed.data.startsAt)),href,...(parsed.data.coverUrl?{image:parsed.data.coverUrl}:{})};}catch{/* Omit a preview with no verified event facts. */}}
   if(controller.signal.aborted||!isCurrent())return;
   setAnswer({key:sourceKey,failed:false,vm:{title:note?.title||record.title,subtitle:note?cp.note:cp.sourceTitle,body:note?.body||record.sources.map(s=>s.excerpt).filter(Boolean).join('\n'),sourceLabel:note?cp.note:cp.sourceTitle,sourceIcon:note?'note':'bell',arrived:new Intl.DateTimeFormat(language,{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(record.occurredAt)),notificationTitle:record.title,kind:nsNotificationDetail(record,language).kind,tone:record.kind==='suggestion'?'goal':record.kind==='reminder'?'todo':'plain',...(note&&src?{noteHref:`/notes/${encodeURIComponent(src.sourceId)}`} :{}),...(event?{event}:{})}});
  };void load().catch(()=>{if(!controller.signal.aborted&&isCurrent())setAnswer({key:sourceKey,vm:null,failed:true});});return()=>controller.abort();
 },[sourceKey,sourceAttempt,clientGet,isCurrent,source]); // eslint-disable-line react-hooks/exhaustive-deps
 const loaded=isCurrent()&&answer?.key===sourceKey?answer:null,back=()=>source?router.replace(`/inbox/notifications/${encodeURIComponent(id)}${secretary?'?filter=secretary':''}` as Href):router.canGoBack()?router.back():router.replace(`/inbox?tab=notifications${secretary?'&filter=secretary':''}` as Href);
 const retry=()=>{setSourceAttempt(v=>v+1);state.refresh();};
 if(source)return <NsNotificationSourceView data={loaded?.vm??null} failed={Boolean(loaded?.failed||state.error||state.deviceMissing)} onBack={back} onNote={()=>{if(loaded?.vm?.noteHref&&isCurrent())router.push(loaded.vm.noteHref as Href);}} onEvent={()=>{if(loaded?.vm?.event&&isCurrent())router.push(loaded.vm.event.href as Href);}} onRetry={retry}/>;
 const notice=<>{state.error?<NsNotificationFailure text={state.error} onRetry={state.retry}/>:null}{state.offline?<NsOfflineLine lastSyncedAt={state.local.freshness.lastSyncedAt} t={t as never} language={language}/>:null}{!record&&!state.error?<NsText maxFontSizeMultiplier={1} style={{fontSize:12,lineHeight:18,color:c.ink2}}>{t(state.deviceMissing?'typedInbox.unavailable':state.local.available&&state.local.freshness.failure?'typedInbox.error':'common.loading')}</NsText>:null}</>;
 if(record&&agentEntryKind(record))return <NsNotificationFrame onBack={back} backLabel={cp.back}>{notice}<AgentEntryDetail n={record}/></NsNotificationFrame>;
 const unavailable=Boolean(record&&(record.target.status!=='available'||loaded?.failed));
 const detail=record?nsNotificationDetail(record,language):null;
 if(detail&&unavailable)detail.buttons=detail.buttons.filter(b=>b.key==='dismiss'||b.key==='open');
 return <NsNotificationDetailView data={detail} sourceFailed={unavailable} onBack={back} onRetry={retry} onSource={()=>{if(record&&isCurrent())router.push(`/inbox/sources/${encodeURIComponent(record.id)}${secretary?'?filter=secretary':''}` as Href);}} busy={state.busy||state.pending} offline={state.offline} openDisabled={Boolean(record&&!record.readAt&&record.actions.includes('read'))} notice={notice} onAction={key=>{if(!record||!isCurrent())return;if(key==='open'){const href=notificationIndependentHref(record);if(href)router.push(href as Href);}else void state.act(key);}} legacy={record&&agentEntryKind(record)?<AgentEntryDetail n={record}/>:undefined}/>;
}
