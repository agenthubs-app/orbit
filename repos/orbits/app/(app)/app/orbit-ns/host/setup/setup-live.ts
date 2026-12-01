"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import type {HostSetupResponse} from "../../../../../../shared/contract/host-console";
import {hostApi,failureOf} from "../../../orbit-2026/host/host-api";
import {draftOf,draftInput,draftProblems,sameDraft,type SetupDraft} from "../../../orbit-2026/host/setup-model";
import {markAllAnswersStale} from "../../../orbit-last-answer";
import {useHostRead} from "../matching/matching-live";
import {hostConsoleVM} from "../console/console-live";
import {hDayTime} from "../center/hc-date";
import type {HostHeadVM} from "../console/console-vm";
import {SX} from "./setup-copy";
import type {SetupVM} from "./setup-vm";

export function setupVM(data:HostSetupResponse,head:HostHeadVM,draft:SetupDraft):SetupVM {
 const e=data.event;
 return {head,published:data.formPublished,changes:data.unpublishedChanges,description:draft.description,descriptionCount:Array.from(draft.description).length,
 questions:draft.questions.map(q=>({...q,options:[...q.options]})),capacity:draft.capacity,closes:draft.registrationClosesAt?hDayTime(draft.registrationClosesAt):SX.untilEnd,hasDeadline:Boolean(draft.registrationClosesAt),instant:draft.admissionMode==="first_come",applyPath:data.applyPath,applyLabel:null,
 previewWhen:{j:[hDayTime(e.startsAt),...(e.venueName?[e.venueName]:[])]},previewDescription:draft.description,previewQuestions:draft.questions.map(q=>({prompt:q.prompt,options:[...q.options]})),contact:[e.contact?.wechatId,e.contact?.lineId].filter(Boolean).join(" · ")||null,agendaCount:e.agenda?.length??0,agendaSummary:null,noticesCount:data.notices.length,hasNote:Boolean(data.hostNote)};
}
export type SetupSaveState="saved"|"dirty"|"saving"|"conflict"|"invalid"|"error";
export const setupReadOnly=(status:string|undefined)=>status==="ended"||status==="cancelled"||status==="archived";
export function useSetup(eventId:string,enabled:boolean) {
 const read=useHostRead(`host-setup:${eventId}`,enabled,()=>hostApi.setup(eventId));
 const overview=useHostRead(`host-overview:${eventId}`,enabled,()=>hostApi.overview(eventId));
 const [draft,setDraft]=useState<SetupDraft|null>(null),[saveState,setState]=useState<SetupSaveState>("saved"),[busy,setBusy]=useState(false);
 const saved=useRef<SetupDraft|null>(null),inflight=useRef(false),state=useRef({data:read.value,draft});state.current={data:read.value,draft};
 useEffect(()=>{saved.current=null;setDraft(null);setState("saved");},[eventId]);
 useEffect(()=>{if(!enabled||!read.value)return;const next=draftOf(read.value);if(!saved.current){setDraft(next);saved.current=next;}},[read.value,enabled]);
 const change=useCallback((next:SetupDraft)=>{if(setupReadOnly(state.current.data?.event.status))return;setDraft(next);setState(draftProblems(next)>0?"invalid":"dirty");},[]);
 const save=useCallback(async():Promise<HostSetupResponse|null>=>{
  const {data,draft:sent}=state.current;if(!data||!sent||inflight.current||setupReadOnly(data.event.status))return null;
  if(draftProblems(sent)>0){setState("invalid");return null;}
  if(saved.current&&sameDraft(sent,saved.current)){setState("saved");return data;}
  inflight.current=true;setState("saving");
  try{const res=await hostApi.saveSetup(eventId,draftInput(sent,data.revision));if(!res.ok){setState(failureOf(res)==="conflict"?"conflict":"error");return null;}saved.current=draftOf(res.data);markAllAnswersStale();read.accept(res.data);setState(current=>current==="saving"?"saved":current);return res.data;}finally{inflight.current=false;}
 },[eventId,read.accept,read.value?.revision]);
 useEffect(()=>{if(!enabled||saveState!=="dirty")return;const timer=setTimeout(()=>void save(),1500);return()=>clearTimeout(timer);},[enabled,draft,saveState,save]);
 const flush=useRef(()=>{});flush.current=()=>{if(saveState==="dirty")void save();};useEffect(()=>()=>flush.current(),[]);
 useEffect(()=>{if(!["dirty","saving","invalid"].includes(saveState))return;const warn=(e:BeforeUnloadEvent)=>e.preventDefault();window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);},[saveState]);
 const publish=async()=>{if(setupReadOnly(state.current.data?.event.status))return;setBusy(true);try{const current=await save();if(!current)return;const res=await hostApi.publishSetup(eventId,current.revision);if(!res.ok){setState(failureOf(res)==="conflict"?"conflict":"error");return;}saved.current=draftOf(res.data);setDraft(saved.current);markAllAnswersStale();read.accept(res.data);setState("saved");}finally{setBusy(false);}};
 const reload=async()=>{saved.current=null;await read.reload();};
 const head=overview.value?hostConsoleVM(overview.value,Date.now()).head:null;
 return {vm:read.value&&head&&draft?setupVM(read.value,head,draft):null,draft,change,save,publish,reload,saveState,busy,failed:read.failed||overview.failed,applied:read.value?.event.appliedCount??0,ended:setupReadOnly(read.value?.event.status),data:read.value};
}
