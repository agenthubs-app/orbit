"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { HostMatchingResponse } from "../../../../../../shared/contract/host-console";
import { hostApi, type HostApiResult } from "../../../orbit-2026/host/host-api";
import { answerFresh, FRESH, lastAnswer, onAnswersStale, rememberAnswer } from "../../../orbit-last-answer";
import { hostConsoleVM } from "../console/console-live";
import { hPublishAt, hm } from "../center/hc-date";
import { MX } from "./matching-copy";
import type { MatchingVM } from "./matching-vm";

/** Account-scoped last answer, focus and shared change-cursor invalidation. No timer or storage. */
export function useHostRead<T>(resource:string, enabled:boolean, read:()=>Promise<HostApiResult<T>>) {
 const [snapshot,setSnapshot]=useState<{resource:string;value:T|null}>(()=>({resource,value:enabled?lastAnswer<T>(resource)??null:null})),[failed,setFailed]=useState(false);
 const value=snapshot.resource===resource&&enabled?snapshot.value:null;
 const reader=useRef(read);reader.current=read;
 const epoch=useRef(0),current=useRef(resource),pending=useRef<Promise<void>|null>(null);current.current=resource;
 const reload=useCallback(()=>{
  if(pending.current)return pending.current;
  const token=++epoch.current;
  const work=reader.current().then(res=>{if(token!==epoch.current||current.current!==resource)return;if(res.ok){rememberAnswer(resource,res.data);setSnapshot({resource,value:res.data});setFailed(false);}else setFailed(true);}).finally(()=>{if(token===epoch.current)pending.current=null;});
  pending.current=work;return work;
 },[resource]);
 useEffect(()=>{
  ++epoch.current;pending.current=null;setSnapshot({resource,value:enabled?lastAnswer<T>(resource)??null:null});setFailed(false);
  if(!enabled)return;
  if(!answerFresh(resource,FRESH.list))void reload();
  const focus=()=>{if(document.visibilityState!=="hidden"&&!answerFresh(resource,FRESH.list))void reload();};
  const off=onAnswersStale(()=>void reload());window.addEventListener("focus",focus);document.addEventListener("visibilitychange",focus);
  return()=>{++epoch.current;pending.current=null;off();window.removeEventListener("focus",focus);document.removeEventListener("visibilitychange",focus);};
 },[resource,enabled,reload]);
 const accept=useCallback((next:T)=>{++epoch.current;pending.current=null;rememberAnswer(resource,next);setSnapshot({resource,value:next});setFailed(false);},[resource]);
 return {value,failed,reload,accept};
}

export function matchingVM(data:HostMatchingResponse,head:MatchingVM["head"]):MatchingVM {
 const e=data.event;
 return {eventId:e.eventId,head,state:data.state,conditions:{...data.conditions},round:data.round,
 rounds:data.rounds.map(r=>({index:r.index,label:{t:MX.roundTime,p:{n:r.index,start:hm(r.startsAt),end:hm(r.endsAt)}},starts:hm(r.startsAt)})),
 tables:data.tables.filter(r=>r.round===data.round).map(r=>({id:r.table,label:{t:MX.table,p:{n:r.table}},why:r.why??"",absent:r.absent,members:r.members.map(m=>({id:m.participantId,initial:m.initial,name:m.name,detail:[m.org,m.role].filter(Boolean).join(" · "),added:m.placedByHost}))})),
 used:data.generationsUsed,limit:data.generationsLimit,minimum:data.minimumApplied,applied:data.applied,incomplete:Math.max(0,data.applied-data.profileComplete),tableCount:data.tableCount||Math.ceil(data.applied/Math.max(1,data.conditions.tableSize)),capacity:e.capacity,
 generationId:data.generationId,version:data.overridesVersion,canGenerate:e.capabilities.includes("generation.run")&&data.applied>=data.minimumApplied&&data.generationsUsed<data.generationsLimit&&data.state!=="generating"&&data.state!=="published",canMove:e.capabilities.includes("generation.publish")&&Boolean(data.generationId)&&data.state==="draft",canPublish:e.capabilities.includes("generation.publish")&&data.state==="draft"&&Boolean(data.generationId),publishAt:hPublishAt(e.startsAt),cohosts:e.cohostCount,minSize:data.tableSizeMin,maxSize:data.tableSizeMax,unplaced:data.unplaced.length,newcomers:null,absent:[]};
}

export function useHostMatching(eventId:string,round:number,enabled:boolean) {
 const overview=useHostRead(`host-overview:${eventId}`,enabled,()=>hostApi.overview(eventId));
 const matching=useHostRead(`host-matching:${eventId}:${round}`,enabled,()=>hostApi.matching(eventId,round));
 return {head:overview.value?hostConsoleVM(overview.value,Date.now()).head:undefined,vm:overview.value&&matching.value?matchingVM(matching.value,hostConsoleVM(overview.value,Date.now()).head):null,failed:overview.failed||matching.failed,reload:async()=>{await Promise.all([overview.reload(),matching.reload()]);},accept:matching.accept};
}
