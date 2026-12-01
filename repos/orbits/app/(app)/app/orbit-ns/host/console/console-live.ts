"use client";
import { useCallback, useEffect, useState } from "react";
import type { HostOverviewResponse } from "../../../../../../shared/contract/host-console";
import { hostApi } from "../../../orbit-2026/host/host-api";
import { CX } from "../center/center-copy";
import { daysUntil, hDayTime, hm, md, hPublishAt } from "../center/hc-date";
import { HX } from "./console-copy";
import type { HostConsoleVM, HostStepVM } from "./console-vm";

/** Only fields supplied by the existing overview contract. Unavailable composition/newcomer/absence data stays absent. */
export function hostConsoleVM(data:HostOverviewResponse, now:number):HostConsoleVM {
 const e=data.event, draft=e.status==="draft", day=e.status==="live";
 const labels=[HX.registration,HX.generation,HX.review,HX.automatic,HX.dayCheckin];
 const keys=["registration","generation","review_groups","publish","check_in"] as const;
 const steps:HostStepVM[]=keys.map((key,i)=>({label:labels[i],flex:i===0?3:2,state:data.completedSteps.includes(key)?"done":data.currentStep===key?"now":"",time:key==="publish"?hPublishAt(e.startsAt):key==="check_in"?hm(e.startsAt):data.currentStep===key?HX.now:""}));
 const count=data.completedSteps.length;
 const incomplete=data.todos.find(r=>r.kind==="profile_incomplete")?.count??0;
 const actions:HostConsoleVM["actions"]=[];
 if(!draft&&data.matching.state==="none")actions.push({kind:"matching",icon:"sparkle",title:HX.missing,sub:{t:HX.generateSub,p:{at:hm(e.startsAt?new Date(Date.parse(e.startsAt)-3600000).toISOString():null)}},button:HX.generate,...(data.matchable>=6?{detail:{t:HX.minimum,p:{n:6}}}:{})});
 if(!draft&&incomplete)actions.push({kind:"notice",icon:"user",title:{t:HX.incomplete,p:{n:incomplete}},sub:HX.noticeSub,button:HX.notice,count:data.matchable,total:data.applied});
 // Device count is not in overview; do not fabricate the design's “2 devices”.
 const vals=data.trend, previous=vals.slice(0,7).reduce((a,b)=>a+b,0), week=vals.slice(7).reduce((a,b)=>a+b,0);
 const from=data.trendStartDate?`${data.trendStartDate}T12:00:00+09:00`:null;
 const at=(i:number)=>from?md(new Date(Date.parse(from)+i*86400000).toISOString()):"";
 const max=Math.max(0,...vals), peakIndex=vals.indexOf(max);
 return {eventId:e.eventId,event:e,draft,day,menu:false,dialog:null,cohosts:e.cohostCount,
  head:{title:e.title,when:{j:[hDayTime(e.startsAt),e.venueName??""]},cover:e.coverUrl??null,tone:draft?"plain":day?"offer":"goal",status:draft?CX.sDraft:day?CX.sLive:e.status==="ended"?CX.sEnded:e.status==="cancelled"?CX.sCancelled:e.status==="archived"?CX.sArchived:CX.sPublished,numbers:[{label:draft?HX.applied:HX.planned,value:draft?"—":String(data.applied),unit:draft?HX.unpublished:HX.peopleUnit},{label:HX.checkin,value:day?String(data.checkedIn):"—",unit:day?HX.peopleUnit:{t:HX.openedOn,p:{d:md(e.startsAt)}},mobileUnit:day?HX.peopleUnit:md(e.startsAt)},{label:HX.capacity,value:data.capacity==null?"—":String(data.capacity),unit:HX.peopleUnit},{label:HX.until,value:String(Math.max(0,daysUntil(e.startsAt,now)??0)),unit:HX.days}]},
  progress:{count,say:draft?HX.first:HX.next,why:draft?HX.draftExplain:{t:HX.autoExplain,p:{at:hPublishAt(e.startsAt)}},steps,mobileNow:"",mobileEnd:{t:HX.autoAt,p:{at:hPublishAt(e.startsAt)}}},actions,
  trend:!draft&&vals.length?{values:vals,from:at(0),to:at(vals.length-1),previous,week,peak:{t:HX.trendPeak,p:{d:at(peakIndex),n:max}}}:null,
  mix:null,absent:[],link:e.publicSlug?`/e/${encodeURIComponent(e.publicSlug)}`:null,linkLabel:e.publicSlug?`orbit.app/e/${e.publicSlug}`:null,code:e.participationCode,notice:null,change:null};
}

export function useHostConsole(eventId:string,enabled:boolean) {
 const [vm,setVM]=useState<HostConsoleVM|null>(null),[failed,setFailed]=useState(false);
 const load=useCallback(async()=>{const res=await hostApi.overview(eventId);if(res.ok){setVM(hostConsoleVM(res.data,Date.now()));setFailed(false);}else setFailed(true);},[eventId]);
 useEffect(()=>{if(enabled)void load();},[enabled,load]);
 return {vm,failed,reload:load};
}
