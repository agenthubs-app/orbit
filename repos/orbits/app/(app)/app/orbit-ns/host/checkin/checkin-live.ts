"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { HostKioskResponse, HostKioskRow } from "../../../../../../shared/contract/host-console";
import { hostApi, failureOf } from "../../../orbit-2026/host/host-api";
import { newIdempotencyKey } from "../../../orbit-2026/events/events-api";
import { indexedDbKioskStore, memoryKioskStore, purgeExpiredRosters, readRoster, searchRoster, flushQueue, kioskDeviceId, type KioskStore, type KioskQueueItem, type KioskRosterCache } from "../../../orbit-2026/host/kiosk-store";
import { markAllAnswersStale } from "../../../orbit-last-answer";
import { useHostRead } from "../matching/matching-live";
import { hostConsoleVM } from "../console/console-live";
import { hm } from "../center/hc-date";
import { KX } from "./checkin-copy";
import type { CheckinVM, CheckinRowVM } from "./checkin-vm";
import type { HostHeadVM } from "../console/console-vm";

export function checkinVM(data:HostKioskResponse,head:HostHeadVM,online:boolean,queue:readonly KioskQueueItem[],rows:readonly HostKioskRow[],applyPath:string|null):CheckinVM {
 const pending=queue.filter(x=>!x.error).length, queued=new Set(queue.map(x=>x.participantId)),errors=new Set(queue.filter(x=>x.error).map(x=>x.participantId));
 return {head,before:data.checkedIn===0&&queue.length===0&&data.recent.length===0,online,closed:data.closed===true,total:data.total,checked:data.checkedIn+pending,pending,devices:data.devices,
 staff:{t:KX.staff,p:{name:data.staffName,role:data.staffRole,venue:data.venue??""}},applyPath,
 rows:rows.map(r=>({id:r.participantId,initial:r.initial,name:r.name,company:[r.org,r.role].filter(Boolean).join(" · "),sub:r.receptionNumber?{t:KX.number,p:{n:r.receptionNumber}}:"",state:queued.has(r.participantId)?"pending":r.status==="checked_in"?"checked":"waiting",status:errors.has(r.participantId)?KX.failed:queued.has(r.participantId)?KX.pending:r.status==="checked_in"?r.table?{t:KX.atTable,p:{at:hm(r.checkedInAt),table:r.table}}:KX.checked:r.status==="waitlisted"?KX.waitlisted:KX.notArrived,action:data.closed||errors.has(r.participantId)?null:queued.has(r.participantId)?"retry":r.status==="checked_in"?"undo":r.status==="not_arrived"?"arrive":null,undoable:r.undoable} satisfies CheckinRowVM)),
 recent:[...queue].sort((a,b)=>b.at.localeCompare(a.at)).map<CheckinVM["recent"][number]>(r=>({id:r.idempotencyKey,initial:r.name.slice(0,1),name:r.name,detail:r.error?KX.failed:KX.pending,at:hm(r.at)})).concat(data.recent.filter(r=>!queued.has(r.participantId)).map(r=>({id:`r:${r.participantId}:${r.at}`,initial:r.initial,name:r.name,detail:r.table?{t:KX.table,p:{n:r.table}}:KX.checked,at:hm(r.at)}))),updated:data.now?hm(data.now):null};
}

/** Existing kiosk API and store own check-in semantics and durable, ordered replay. */
export function useCheckin(eventId:string,enabled:boolean,q:string) {
 const [revoked,setRevoked]=useState(false);
 const overview=useHostRead(`host-overview:${eventId}`,enabled,()=>hostApi.overview(eventId));
 const kiosk=useHostRead(`host-kiosk:${eventId}`,enabled,async()=>{const res=await hostApi.kiosk(eventId,"");if(res.ok){setRevoked(false);setOnline(true);}else{const reason=failureOf(res);if(reason==="network")setOnline(false);if(["forbidden","not_found"].includes(reason)){setRevoked(true);await store.current?.clearEvent(eventId);roster.current=null;setQueue([]);setRows([]);}}return res;});
 const [online,setOnline]=useState(true),[queue,setQueue]=useState<KioskQueueItem[]>([]),[rows,setRows]=useState<readonly HostKioskRow[]|null>(null),[error,setError]=useState(false),[busy,setBusy]=useState<string|null>(null);
 const store=useRef<KioskStore|null>(null),roster=useRef<KioskRosterCache|null>(null),flushing=useRef(false),currentData=useRef(kiosk.value),qRef=useRef(q);qRef.current=q;currentData.current=kiosk.value;
 const offset=useRef(0);
 useEffect(()=>{if(kiosk.value?.now)offset.current=Date.parse(kiosk.value.now)-Date.now();},[kiosk.value?.now]);
 const clock=()=>new Date(Date.now()+offset.current);
 const refresh=useCallback(async()=>{if(store.current)setQueue(await store.current.queue(eventId));},[eventId]);
 const flush=useCallback(async()=>{
  if(!store.current||flushing.current||navigator.onLine===false)return;
  flushing.current=true;
  try {const result=await flushQueue(store.current,eventId,async item=>{const r=await hostApi.checkIn(eventId,item.participantId,item.idempotencyKey);return r.ok?{ok:true,data:r.data}:{ok:false,reason:failureOf(r)};});await refresh();setOnline(!result.stopped);if(result.sent+result.duplicate){markAllAnswersStale();await kiosk.reload();}if(result.failed)setError(true);}
  finally{flushing.current=false;}
 },[eventId,refresh,kiosk.reload]);
 useEffect(()=>{
  if(!enabled)return;let active=true;
  void (async()=>{const db=await indexedDbKioskStore()??memoryKioskStore();if(!active)return;store.current=db;await purgeExpiredRosters(db,clock());await refresh();roster.current=await readRoster(db,eventId,clock());setOnline(navigator.onLine!==false);
   if(navigator.onLine!==false){const result=await hostApi.kioskRoster(eventId);if(!active)return;if(result.ok){const cache={...result.data,savedAt:new Date().toISOString()};if(Date.parse(cache.cacheUntil)>clock().getTime()){await db.saveRoster(cache);roster.current=cache;}}else if(["forbidden","not_found"].includes(failureOf(result))){await db.clearEvent(eventId);roster.current=null;await refresh();}void flush();}
  })();
  const up=()=>{setOnline(true);void flush().then(()=>kiosk.reload());},down=()=>setOnline(false);
  window.addEventListener("online",up);window.addEventListener("offline",down);
  return()=>{active=false;window.removeEventListener("online",up);window.removeEventListener("offline",down);};
 },[eventId,enabled,refresh,flush,kiosk.reload]);
 useEffect(()=>{
  if(!enabled)return;let active=true;
  const timer=setTimeout(()=>{if(navigator.onLine===false){const cache=roster.current;setRows(cache&&Date.parse(cache.cacheUntil)>clock().getTime()?q.trim()?searchRoster(cache.rows,q,new Set(queue.map(i=>i.participantId))):cache.rows:[]);return;}
   if(!q.trim()){setRows(null);return;}
   void hostApi.kiosk(eventId,q).then(res=>{if(!active)return;if(res.ok){setRows(res.data.rows);setOnline(true);}else{const reason=failureOf(res);setOnline(reason!=="network");if(["forbidden","not_found"].includes(reason)){void store.current?.clearEvent(eventId);roster.current=null;setQueue([]);setRows([]);}setError(true);}});
  },250);return()=>{active=false;clearTimeout(timer);};
 },[eventId,enabled,q,online,queue]);
 useEffect(()=>{if(!enabled||!kiosk.value||kiosk.value.closed||!online)return;const controller=new AbortController();void hostApi.heartbeat(eventId,kioskDeviceId()).then(res=>{if(controller.signal.aborted)return;if(!res.ok&&["forbidden","not_found"].includes(failureOf(res))){void store.current?.clearEvent(eventId);roster.current=null;setQueue([]);setRows([]);setError(true);}});return()=>controller.abort();},[eventId,enabled,kiosk.value?.closed,online]);
 const arrive=async(id:string)=>{
  const row=(rows??kiosk.value?.rows??roster.current?.rows??[]).find(r=>r.participantId===id);if(!row||kiosk.value?.closed||queue.some(x=>x.participantId===id))return;
  setBusy(id);const key=newIdempotencyKey();
  const enqueue=async()=>{if(!store.current){setError(true);return;}await store.current.enqueue({at:new Date().toISOString(),eventId,idempotencyKey:key,name:row.name,org:row.org,participantId:id});await refresh();};
  try{if(navigator.onLine===false||!online){await enqueue();return;}const res=await hostApi.checkIn(eventId,id,key);if(!res.ok){if(failureOf(res)==="network"){setOnline(false);await enqueue();}else setError(true);return;}markAllAnswersStale();await kiosk.reload();setRows(null);}
  finally{setBusy(null);}
 };
 const undo=async(id:string)=>{if(!online||kiosk.value?.closed)return;setBusy(id);const res=await hostApi.undoCheckIn(eventId,id,newIdempotencyKey());setBusy(null);if(res.ok){markAllAnswersStale();await kiosk.reload();setRows(null);}else setError(true);};
 const scan=async(payload:string)=>{if(!online||kiosk.value?.closed){setError(true);return false;}const res=await hostApi.scanCheckIn(eventId,payload,newIdempotencyKey());if(res.ok){markAllAnswersStale();await kiosk.reload();return true;}setError(true);return false;};
 const head=overview.value?hostConsoleVM(overview.value,Date.now()).head:null;
 const data=kiosk.value;
 return {vm:data&&head&&!revoked?checkinVM(data,head,online,queue,rows??data.rows,overview.value?.event.publicSlug?`/e/${encodeURIComponent(overview.value.event.publicSlug)}`:null):null,failed:kiosk.failed||overview.failed,error,busy,arrive,undo,scan,retry:flush,reload:kiosk.reload,missing:Math.max(0,(data?.total??0)-(data?.checkedIn??0))};
}
