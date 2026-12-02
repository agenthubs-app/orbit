// Calendar preview consumers use the existing API/receipt, page-copy and outbox boundaries.
import * as Crypto from 'expo-crypto';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import type { MeetingDetailsContract } from '../../../api/contract/appointments';
import { useOrbitApiBaseUrl } from '../../../api/ApiBaseUrlProvider';
import { useOrbitAuthSession } from '../../../api/AuthSessionProvider';
import { meetingDetailsPath, readMeetingDetails } from '../../../api/meeting-details';
import { personalSchedulePath, personalScheduleReceiptMatches, readPersonalSchedule } from '../../../api/personal-schedule';
import { OfflineNotice } from '../../../components/OfflineNotice';
import { presentConfirm } from '../../../components/ui';
import { keepsPageCopy, type PageCopyStatus } from '../../../data/sync/page-copies';
import { buildOfflineScheduleMutation, isOfflineScheduleEditable } from '../../../data/sync/schedule-outbox-mutation';
import { useOrbitApiClient } from '../../../hooks/useOrbitApiClient';
import { usePageCopySession } from '../../../hooks/usePageCopySession';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { cancelConfirmedAppointment } from '../../../screens/calendar/meeting-detail-actions';
import { MeetingProposalSheet } from '../../../screens/calendar/MeetingProposalSheet';
import { usePersonalScheduleItem, usePersonalScheduleWriteStatus } from '../../../screens/schedule/personal-schedule-source';
import { meetingDetailsToView } from '../../../view-models/meeting-details';
import { NsText } from '../../NsText';
import { useNsTheme } from '../../theme';
import { NsCalendarDetailSheet, type CalendarDetailAction } from './NsCalendarDetailSheet';
import { taskCalendarCopy, type CalendarEntry } from './ns-task-calendar-model';

type Props={entry:CalendarEntry;onClose:()=>void;onRefresh:()=>void};
function meetingReference(entry:CalendarEntry){
 try{const u=new URL(entry.href??'','https://orbit.invalid');return {id:decodeURIComponent(u.pathname.split('/').at(-1)??''),source:u.searchParams.get('source')==='schedule'?'schedule' as const:'appointment' as const};}catch{return {id:'',source:'appointment' as const};}
}
export function NsCalendarDetailScreen(p:Props){
 if(p.entry.kind==='mt')return <MeetingPreview key={p.entry.id} {...p}/>;
 if(p.entry.kind==='pv')return <PersonalPreview key={p.entry.id} {...p}/>;
 return <ReadOnlyPreview {...p}/>;
}
function ReadOnlyPreview(p:Props){
 const router=useRouter();return <NsCalendarDetailSheet entry={p.entry} onClose={p.onClose} onOpen={()=>{if(p.entry.href){p.onClose();router.push(p.entry.href as Href);}}}/>;
}
function MeetingPreview(p:Props){
 const {c}=useNsTheme();const auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl(),router=useRouter(),locale=useOrbitLocale();
 const copy=taskCalendarCopy[locale.language],ref=meetingReference(p.entry);
 const ready=auth.ready&&auth.signedIn&&server.ready&&!!auth.actorId&&!!ref.id;
 const key=JSON.stringify([auth.actorId,auth.cookieHeader,auth.notificationSessionRevision,server.baseUrl,ref,ready]);
 const client=useOrbitApiClient({scopeKey:key});const {whenReady}=usePageCopySession(ready);
 const scope=useMemo(()=>({active:true,busy:false,controller:new AbortController(),keys:new Map<string,string>()}),[client,key]);
 const current=useRef(scope);current.current=scope;
 const [loaded,setLoaded]=useState<{key:string;meeting:MeetingDetailsContract}|null>(null);
 const meeting=loaded?.key===key?loaded.meeting:null;
 const [person,setPerson]=useState<{key:string;text:string;initial:string;seed:string}|null>(null);
 const [snapshot,setSnapshot]=useState<PageCopyStatus|null>(null);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[proposal,setProposal]=useState(false),[conflict,setConflict]=useState(false);
 useEffect(()=>{scope.active=true;if(scope.controller.signal.aborted)scope.controller=new AbortController();return()=>{scope.active=false;scope.controller.abort();};},[scope]);
 useEffect(()=>{
  if(!ready)return;let active=true,answered=false;const variant=`${ref.source}:${ref.id}`;
  setLoaded(null);setPerson(null);setSnapshot(null);setError('');setConflict(false);
  const copyRead=whenReady().then(s=>s?.readPageCopy('meeting-details',variant)??null).then(saved=>{const value=saved?readMeetingDetails(saved.data):null;if(!saved||!value||value.appointmentId!==ref.id)return null;if(active&&!answered){setLoaded({key,meeting:value});setSnapshot({lastSyncedAt:saved.syncedAt,offline:false,reason:null});}return {saved,value};}).catch(()=>null);
  void client.get<unknown>(meetingDetailsPath(ref.id,false,ref.source),{signal:scope.controller.signal}).then(async result=>{
   if(!active||!scope.active||current.current!==scope)return;
   const value=result.success?readMeetingDetails(result.data):null;
   if(!value||value.appointmentId!==ref.id){const reason=keepsPageCopy(result);const saved=reason?await copyRead:null;answered=true;if(!active||!scope.active)return;if(saved&&reason){setLoaded({key,meeting:saved.value});setSnapshot({lastSyncedAt:saved.saved.syncedAt,offline:true,reason});return;}setLoaded(null);setError(locale.t(reason==='unreachable'?'sync.notOnDevice':result.success?'meetingDetails.readUnconfirmed':'meetingDetails.readFailed'));return;}
   answered=true;setLoaded({key,meeting:value});setSnapshot(null);
   void whenReady().then(s=>s?.savePageCopy('meeting-details',variant,value)).catch(()=>undefined);
   if(value.contactId&&!auth.offline){const response=await client.get<unknown>(`/api/contacts/${encodeURIComponent(value.contactId)}`,{signal:scope.controller.signal});if(!active||!scope.active||current.current!==scope)return;const body=response.success?response.data as {contact?:{id?:string;displayName?:string;organization?:string}}:null;const contact=body?.contact;if(contact?.id===value.contactId&&contact.displayName?.trim())setPerson({key,text:[contact.displayName,contact.organization?.trim()].filter(Boolean).join(' · '),initial:contact.displayName.slice(0,1),seed:value.contactId});}
  }).catch(()=>{if(active&&scope.active)setError(locale.t('meetingDetails.readFailed'));});
  return()=>{active=false;};
 },[ready,key,client,ref.id,ref.source,whenReady,scope,auth.offline]);
 const blocked=!ready||!!auth.offline||!!snapshot||!meeting||scope.busy||conflict;
 const canChange=ref.source==='appointment'&&meeting?.visibility==='participants'&&meeting.status==='confirmed'&&!!meeting.confirmed&&!!meeting.contactId;
 async function cancel(){
  if(blocked||!meeting||!canChange||!scope.active)return;scope.busy=true;
  try{
   const yes=await presentConfirm({title:locale.t('meetingDetails.cancelTitle'),message:locale.t('meetingDetails.cancelBody'),cancelLabel:locale.t('meetingDetails.keepMeeting'),confirmLabel:locale.t('meetingDetails.cancelMeeting'),destructive:true});
   if(!yes||!scope.active||current.current!==scope)return;setBusy(true);setError('');
   const fingerprint=JSON.stringify([meeting.appointmentId,meeting.version]);const mutation=scope.keys.get(fingerprint)??`ios:meeting-cancel:${Crypto.randomUUID()}`;scope.keys.set(fingerprint,mutation);
   const result=await cancelConfirmedAppointment(client,meeting,mutation,scope.controller.signal);
   if(!scope.active||current.current!==scope)return;
   if(result.status==='cancelled'){scope.keys.delete(fingerprint);void whenReady().then(s=>s?.savePageCopy('meeting-details',`${ref.source}:${ref.id}`,result.meeting)).catch(()=>undefined);p.onRefresh();p.onClose();}
   else{if(result.status==='conflict')setConflict(true);setError(locale.t(result.status==='conflict'?'meetingDetails.cancelConflict':result.status==='unconfirmed'?'meetingDetails.cancelUnconfirmed':'meetingDetails.cancelFailed'));}
  }catch{if(scope.active&&current.current===scope)setError(locale.t('meetingDetails.cancelFailed'));}finally{scope.busy=false;if(scope.active&&current.current===scope)setBusy(false);}
 }
 const open=()=>{if(p.entry.href){p.onClose();router.push(p.entry.href as Href);}};
 const actions:CalendarDetailAction[]=[{key:'open',label:copy.openMeeting,icon:'calendar',arrow:true,onPress:open}];
 if(canChange)actions.push({key:'move',label:copy.moveMeeting,icon:'refresh',disabled:blocked||busy,onPress:()=>{if(!blocked&&!scope.busy)setProposal(true);}});
 if(meeting)actions.push({key:'inbox',label:copy.openInbox,icon:'msg',onPress:()=>{p.onClose();router.push('/inbox' as Href);}});
 if(canChange)actions.push({key:'cancel',label:copy.cancelMeeting,icon:'x',separator:true,disabled:blocked||busy,onPress:()=>void cancel()});
 const view=meeting?meetingDetailsToView(meeting,locale.language):null;const contact=person?.key===key?person:null;
 return <><NsCalendarDetailSheet entry={p.entry} visible={!proposal} onClose={p.onClose} onOpen={open} actions={actions} data={{...(view?{format:view.mediumLabel}:{}),...(contact?{person:contact.text,initial:contact.initial,seed:contact.seed}:{})}} notice={<>{snapshot?.offline?<OfflineNotice lastSyncedAt={snapshot.lastSyncedAt} reason={snapshot.reason}/>:null}{error?<NsText accessibilityRole="alert" style={{fontSize:14,lineHeight:20,color:c.ink}}>{error}</NsText>:null}</>}/>
 {ref.source==='appointment'&&meeting?.contactId?<MeetingProposalSheet open={proposal} contactId={meeting.contactId} appointmentId={meeting.appointmentId} onClose={()=>setProposal(false)} onSent={()=>{setProposal(false);p.onRefresh();p.onClose();}}/>:null}</>;
}
function PersonalPreview(p:Props){
 const {c}=useNsTheme();const auth=useOrbitAuthSession(),server=useOrbitApiBaseUrl(),router=useRouter(),locale=useOrbitLocale();const copy=taskCalendarCopy[locale.language];
 const actorId=auth.actorId??'',ready=auth.ready&&auth.signedIn&&server.ready&&!!actorId;
 const key=JSON.stringify([actorId,auth.cookieHeader,server.baseUrl,p.entry.id,ready]);
 const source=usePersonalScheduleItem({actorId,ready,scopeKey:key,id:p.entry.id});const status=usePersonalScheduleWriteStatus({actorId,ready});
 const client=useOrbitApiClient({scopeKey:key});const scope=useMemo(()=>({active:true,busy:false,controller:new AbortController(),keys:new Map<string,string>()}),[client,key]);const current=useRef(scope);current.current=scope;
 const [busy,setBusy]=useState(false),[error,setError]=useState('');const item=source.item;
 useEffect(()=>{scope.active=true;if(scope.controller.signal.aborted)scope.controller=new AbortController();return()=>{scope.active=false;scope.controller.abort();};},[scope]);
 const outbox=status.outbox??source.outbox??null;const local=p.entry.id.startsWith('local:');
 const queue=Platform.OS!=='web'&&!!outbox&&(status.offline||local||!!source.queued);
 const blocked=!ready||!item||!!item.recurrence||!!item.seriesId||!isOfflineScheduleEditable(item,actorId)||status.offline&&!queue;
 const open=()=>{if(p.entry.href){p.onClose();router.push(p.entry.href as Href);}};
 async function remove(){
  if(blocked||!item||scope.busy||!scope.active)return;scope.busy=true;
  try{
   const yes=await presentConfirm({title:locale.t('schedule.deletePersonal'),message:locale.t('schedule.deleteHint'),cancelLabel:locale.t('schedule.keep'),confirmLabel:locale.t('schedule.confirmDelete'),destructive:true});
   if(!yes||!scope.active||current.current!==scope)return;setBusy(true);setError('');
   const fingerprint=JSON.stringify([item.id,item.updatedAt]);const mutationKey=scope.keys.get(fingerprint)??`ios:personal:${Crypto.randomUUID()}`;scope.keys.set(fingerprint,mutationKey);
   const body={expectedUpdatedAt:item.updatedAt,idempotencyKey:mutationKey};
   if(queue&&outbox){await outbox.enqueue(buildOfflineScheduleMutation({mutationId:mutationKey,entityId:item.id,operation:'delete',baseRevision:local?null:source.baseRevision??null,requestBody:body,createdAt:new Date().toISOString()}));if(scope.active&&current.current===scope){p.onRefresh();p.onClose();}return;}
   const result=await client.delete<unknown>(personalSchedulePath(item.id),{headers:{'x-orbit-personal-schedule-version':'3'},body,signal:scope.controller.signal});
   if(!scope.active||current.current!==scope)return;
   if(!result.success&&result.status===0&&result.error.code==='ORBIT_APP_NETWORK_ERROR'&&Platform.OS!=='web'&&outbox){await outbox.enqueue(buildOfflineScheduleMutation({mutationId:mutationKey,entityId:item.id,operation:'delete',baseRevision:local?null:source.baseRevision??null,requestBody:body,createdAt:new Date().toISOString()}));if(scope.active&&current.current===scope){p.onRefresh();p.onClose();}return;}
   const saved=result.success?readPersonalSchedule(result.data):null;
   if(!saved||!personalScheduleReceiptMatches(result.success?result.data:null,actorId,item.id,{},true)||Date.parse(saved.updatedAt)<=Date.parse(item.updatedAt)){setError(locale.t(result.success?'schedule.saveUnconfirmed':'schedule.operationFailed'));return;}
   const back=await client.get<unknown>(personalSchedulePath(item.id),{headers:{'x-orbit-personal-schedule-version':'3'},signal:scope.controller.signal});
   if(!scope.active||current.current!==scope)return;const verified=back.success?readPersonalSchedule(back.data):null;
   const confirmed=!back.success&&back.status===404&&back.error.code==='NOT_FOUND'||!!verified&&verified.updatedAt===saved.updatedAt&&personalScheduleReceiptMatches({scheduleItem:verified,deleted:true},actorId,item.id,{},true);
   if(!confirmed){setError(locale.t('schedule.saveUnconfirmed'));return;}if(!await status.confirmSaved()){if(scope.active)setError(locale.t('sync.mutationPending'));return;}
   if(scope.active&&current.current===scope){scope.keys.delete(fingerprint);p.onRefresh();p.onClose();}
  }catch{if(scope.active&&current.current===scope)setError(locale.t('schedule.operationFailed'));}
  finally{scope.busy=false;if(scope.active&&current.current===scope)setBusy(false);}
 }
 return <NsCalendarDetailSheet entry={p.entry} onClose={p.onClose} onOpen={open} actions={[{key:'edit',label:copy.edit,icon:'edit',disabled:!ready||!item||busy,onPress:()=>{p.onClose();router.push(`/schedule/personal/${encodeURIComponent(p.entry.id)}/edit` as Href);}},{key:'delete',label:copy.remove,icon:'trash',separator:true,disabled:blocked||busy,onPress:()=>void remove()}]} notice={<>{status.offline?<OfflineNotice lastSyncedAt={status.lastSyncedAt} queues="schedule"/>:null}{error?<NsText accessibilityRole="alert" style={{fontSize:14,lineHeight:20,color:c.ink}}>{error}</NsText>:null}</>}/>;
}
