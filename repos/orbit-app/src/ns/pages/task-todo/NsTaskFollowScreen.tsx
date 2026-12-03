import * as Crypto from 'expo-crypto';
import { useEffect,useRef,useState } from 'react';
import { useRouter,type Href } from 'expo-router';
import { useOrbitAuthSession } from '../../../api/AuthSessionProvider';
import { useOrbitApiBaseUrl } from '../../../api/ApiBaseUrlProvider';
import type { RelationshipCompletionInput } from '../../../api/contract/relationship-lifecycle';
import { buildRelationshipCompletion,readRelationshipSnapshot,relationshipLifecyclePath,relationshipOpenTasks,relationshipReceiptMatches } from '../../../api/relationship-lifecycle';
import { OfflineNotice } from '../../../components/OfflineNotice';
import { useToast } from '../../../components/ui/Toast';
import { useOrbitApiClient } from '../../../hooks/useOrbitApiClient';
import { useLocalContacts } from '../../../hooks/useLocalContacts';
import { usePageCopyResource } from '../../../hooks/usePageCopyResource';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { localParts,shiftCalendarDate } from '../../../time/date-time';
import { useOrbitTimeZone } from '../../../time/OrbitTimeZoneProvider';
import { TodoBanner,TodoButton,TodoFrame } from '../../task-todo-components';
import { taskTodoCopy,type TodoFollow } from './ns-task-todo-model';
import { NsTaskFollowView } from './NsTaskTodoView';

export function NsTaskFollowScreen(p:{connectionId:string;taskId?:string;contactId?:string;onClose?:()=>void}){const auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl();const scopeKey=JSON.stringify([auth.actorId,auth.cookieHeader,server.baseUrl,p.connectionId,p.taskId,p.contactId]);return <FollowSession key={scopeKey} {...p} scopeKey={scopeKey}/>;}
function FollowSession({connectionId,taskId,contactId,scopeKey,onClose}:{connectionId:string;taskId?:string;contactId?:string;scopeKey:string;onClose?:()=>void}){
 const auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl(),client=useOrbitApiClient({scopeKey}),{language,t}=useOrbitLocale(),cp=taskTodoCopy[language],router=useRouter(),toast=useToast(),local=useLocalContacts(false),zone=useOrbitTimeZone();
 const ready=auth.ready&&auth.signedIn&&server.ready&&Boolean(auth.actorId&&connectionId);
 const read=usePageCopyResource<unknown>(relationshipLifecyclePath(connectionId),()=>false,{copy:{id:'relationship-lifecycle',variant:connectionId},scopeKey,enabled:ready,accept:value=>Boolean(readRelationshipSnapshot(value,auth.actorId??'',connectionId))});
 const snapshot=(read.kind==='success'||read.kind==='empty')?readRelationshipSnapshot(read.data,auth.actorId??'',connectionId):null;
 const selected=snapshot?relationshipOpenTasks(snapshot,taskId,contactId)[0]:null;
 const [draft,setDraft]=useState<TodoFollow|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[noteSaved,setNoteSaved]=useState(false),[archiveConfirmed,setArchiveConfirmed]=useState(false);
 const active=useRef(true),lock=useRef(false),completion=useRef<{fingerprint:string;body:RelationshipCompletionInput}|null>(null),noteIntent=useRef<{fingerprint:string;key:string;at:string}|null>(null);
 useEffect(()=>{active.current=true;return()=>{active.current=false};},[]);
 useEffect(()=>{if(!snapshot||!selected||draft)return;const card=local.rows.find(r=>r.card?.id===snapshot.connection.contactId||r.id===snapshot.connection.contactId)?.card;const name=card?.displayName??'';const stage=snapshot.connection.stage;
 setDraft({title:selected.title,person:{id:snapshot.connection.contactId,seed:snapshot.connection.contactId,initial:Array.from(name)[0]??'',name,sub:card?.organization??''},due:new Intl.DateTimeFormat(language,{timeZone:zone.timeZone,month:'numeric',day:'numeric'}).format(new Date(selected.dueAt)),promise:null,tag:null,medium:'',note:'',kind:stage==='active'?'active':stage==='archived'?'archived':['needs_follow_up','nurture'].includes(stage)?'next_task':'nurture',nextTitle:selected.title,nextDays:7,goal:snapshot.connection.activeGoal??''});},[snapshot,selected,draft,local.rows,language,zone.timeZone]);
 const back=()=>{if(lock.current)return;if(onClose)onClose();else router.canGoBack()?router.back():router.replace('/task' as Href);};
 const offline=Boolean(auth.offline||read.copy?.offline);const retained=Boolean(read.copy);const canContinue=Boolean(snapshot&&['needs_follow_up','nurture'].includes(snapshot.connection.stage));
 async function saveNote(){if(!draft||!snapshot||!selected||!draft.medium||!draft.note.trim()||noteSaved||offline||retained||lock.current||!ready)return;lock.current=true;setBusy(true);setError('');const fingerprint=JSON.stringify([snapshot.connection.contactId,draft.medium,draft.note.trim()]);if(noteIntent.current?.fingerprint!==fingerprint)noteIntent.current={fingerprint,key:`ios:followup:${Crypto.randomUUID()}`,at:new Date().toISOString()};const intent=noteIntent.current;const body={contactId:snapshot.connection.contactId,connectionId,observedAt:intent.at,privacy:'private',talked:'uncertain',noteText:draft.note.trim(),tags:['followup',`medium:${draft.medium}`]};
 try{const result=await client.post<Record<string,unknown>>('/api/encounters',{body,headers:{'Idempotency-Key':intent.key}});if(!active.current)return;const r=result.success?result.data:null;if(!r||typeof r.encounterId!=='string'||r.contactId!==body.contactId||r.connectionId!==connectionId||r.observedAt!==body.observedAt||r.noteText!==body.noteText||r.privacy!=='private'||r.talked!=='uncertain'||JSON.stringify(r.tags)!==JSON.stringify(body.tags)){setError(cp.writeFailed);return;}setNoteSaved(true);}catch{if(active.current)setError(cp.writeFailed);}finally{lock.current=false;if(active.current)setBusy(false);}}
 async function complete(){if(!draft||!snapshot||!selected||offline||retained||!ready||!zone.canSave||lock.current||draft.note.trim()&&!noteSaved)return;lock.current=true;setBusy(true);setError('');try{const sending={taskId:selected.taskId,kind:draft.kind,title:draft.nextTitle,date:shiftCalendarDate(localParts(Date.now(),zone.timeZone).date,draft.nextDays),time:'09:00',goal:draft.goal,archiveConfirmed};const fingerprint=JSON.stringify([snapshot.connection.version,selected.version,sending,zone.timeZone]);if(completion.current?.fingerprint!==fingerprint)completion.current={fingerprint,body:buildRelationshipCompletion(snapshot,sending,zone.timeZone,Crypto.randomUUID(),`relationship-task:${Crypto.randomUUID()}`)};const body=completion.current.body;
 const result=await client.post<unknown>(relationshipLifecyclePath(connectionId),{body});if(!active.current)return;if(!result.success||result.status<200||result.status>=300||!relationshipReceiptMatches(result.data,snapshot,body)){setError(cp.writeFailed);return;}toast.success(t('relationshipTasks.resolveSaved'));lock.current=false;back();}catch{if(active.current)setError(cp.writeFailed);}finally{lock.current=false;if(active.current)setBusy(false);}}
 if(!draft||!selected)return <TodoFrame title={cp.followTitle} backLabel={cp.task} onBack={back} rows={[]}><TodoBanner title={read.kind==='loading'?cp.loading:cp.unavailable}/>{read.kind!=='loading'?<TodoButton label={cp.reload} onPress={()=>read.refresh()}/>:null}</TodoFrame>;
 const card=local.rows.find(r=>r.card?.id===snapshot?.connection.contactId||r.id===snapshot?.connection.contactId)?.card;
 const display=card?{...draft,person:{...draft.person,initial:Array.from(card.displayName)[0]??'',name:card.displayName,sub:card.organization??''}}:draft;
 const valid=(draft.kind==='active'?Boolean(draft.goal.trim()):draft.kind==='archived'?archiveConfirmed:Boolean(draft.nextTitle.trim())&&(draft.kind==='nurture'||canContinue));
 return <NsTaskFollowView data={display} onChange={v=>{setDraft(v);setError('');}} onBack={back} onSaveNote={()=>void saveNote()} onComplete={()=>void complete()} busy={busy} noteSaved={noteSaved} canComplete={valid&&!offline&&!retained&&zone.canSave&&(!draft.note.trim()||noteSaved)} canContinue={canContinue} archiveConfirmed={archiveConfirmed} onArchiveConfirmed={()=>setArchiveConfirmed(v=>!v)} notice={<>{read.copy?.offline?<OfflineNotice lastSyncedAt={read.copy.lastSyncedAt} reason={read.copy.reason}/>:null}{error?<TodoBanner warn title={error}/>:null}</>}/>;
}
