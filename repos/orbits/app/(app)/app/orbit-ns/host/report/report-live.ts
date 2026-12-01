"use client";
import type { HostReportResponse } from "../../../../../../shared/contract/host-console";
import { hostApi } from "../../../orbit-2026/host/host-api";
import { useHostRead } from "../matching/matching-live";
import { hostConsoleVM } from "../console/console-live";
import type { HostConsoleVM } from "../console/console-vm";
import { daysUntil,md,hm } from "../center/hc-date";
import { HX } from "../console/console-copy";
import { RX } from "./report-copy";
import type { ReportVM } from "./report-vm";
const colors=["var(--acc)","color-mix(in oklab, var(--acc) 72%, var(--card))","color-mix(in oklab, var(--acc) 52%, var(--card))","var(--acc-2)","color-mix(in oklab, var(--acc) 26%, var(--card))","var(--bar)"];
/** Null aggregates stay suppressed; plan-less contribution details have no existing API source. */
export function reportVM(data:HostReportResponse,console:HostConsoleVM,now=Date.now()):ReportVM {
 const a=data.all,m=data.mine,state=data.view==="mine"?"mine":a?.state==="before"?"before":"all";
 const noPlan=m?.hasPlan===undefined?!m?.contributionLabel:!m.hasPlan;
 const absent=a?.checkedIn==null?null:Math.max(0,(data.event.approvedCount??0)-a.checkedIn);
 const event=data.event,ended=event?.status==="ended"||event?.status==="archived";
 const until=daysUntil(event?.endsAt,now);
 const values=a?.trend.slice(-14)??[],offset=Math.max(0,(a?.trend.length??0)-14),start=a?.trendStartDate?Date.parse(`${a.trendStartDate}T12:00:00+09:00`):NaN;
 const date=(i:number)=>Number.isFinite(start)?md(new Date(start+(i+offset)*86400000).toISOString()):a?.trendLabels[i+offset]??"";
 const peak=values.indexOf(Math.max(0,...values));
 const trend=state==="before"?values.length?{values,from:date(0),to:date(values.length-1),week:values.slice(7).reduce((n,v)=>n+v,0),previous:values.slice(0,7).reduce((n,v)=>n+v,0),peak:{t:HX.trendPeak,p:{d:date(peak),n:values[peak]??0}}}:null:console.trend;
 const frame={...console,trend,head:ended?{...console.head,tone:"plain",numbers:[{label:RX.participation,value:String(a?.applied??event.approvedCount),unit:RX.peopleUnit},{label:HX.checkin,value:a?.checkedIn==null?"—":String(a.checkedIn),unit:RX.peopleUnit},{label:HX.capacity,value:event.capacity==null?"—":String(event.capacity),unit:RX.peopleUnit},{label:RX.since,value:until==null?"—":String(Math.max(0,-until)),unit:HX.days}]}:console.head,
 progress:state==="before"?{...console.progress,steps:[{label:RX.registration,time:console.progress.steps[0]?.time??"",state:"now" as const,flex:3},{label:RX.event,time:[md(event?.startsAt),hm(event?.startsAt)].filter(Boolean).join(" "),state:"" as const,flex:2},{label:RX.report,time:RX.after,state:"" as const,flex:2}]}:console.progress};
 return {console:frame,state,noPlan,band:state==="before"?RX.beforeSay:state==="mine"?RX.mineSay:{t:RX.liveSay,p:{checked:a?.checkedIn??"—",exchanges:a?.exchanges??"—"}},why:state==="before"?RX.beforeWhy:state==="mine"?(m?.hasPlan?RX.mineWhy:RX.mineRecordsWhy):RX.recorded,
 checkedIn:a?.checkedIn??null,absent:absent!=null&&absent>=(a?.suppressedBelow??5)?absent:null,checkInRate:a?.checkInRate??null,exchanges:a?.exchanges??null,perPerson:a?.exchangesPerPerson??null,exchangeRate:a?.exchangeRate??null,
 tables:a?.tables.filter(r=>r.round===1).map(r=>r.exchanges)??[],funnel:a?[a.funnel.exchanged,a.funnel.drafted,a.funnel.followed,a.funnel.meetings]:[],standing:a?.standing.map((r,i)=>({label:r.label,value:r.percent,color:colors[i%colors.length],unit:"%"}))??[],suppressedBelow:a?.suppressedBelow??5,
 followed:m?.followed??0,total:m?.followTotal??0,days:m?.daysSinceExchange??null,people:m?.unfollowed.map(p=>({initial:p.initial,name:p.name,detail:{j:[p.org??"",p.role??"",...(p.table?[{t:RX.table,p:{n:p.table}}]:[])]},contactId:p.contactId}))??[],
 contributions:m?.contributions?m.contributions.map(r=>({icon:"target",title:{t:RX.contributed,p:{label:r.label,n:r.delta}},detail:[r.goal,`${r.have} / ${r.target}`].filter(Boolean).join(" · ")})):m?.contributionLabel?[{icon:"target",title:m.contributionDelta==null?m.contributionLabel:{t:RX.contributed,p:{label:m.contributionLabel,n:m.contributionDelta}},detail:[m.contributionGoal,m.contributionDetail,m.contributionHave!=null&&m.contributionTarget!=null?`${m.contributionHave} / ${m.contributionTarget}`:null].filter(Boolean).join(" · ")}]:[],sample:false};
}
export function useHostReport(eventId:string,view:"all"|"mine",enabled:boolean){
 const overview=useHostRead(`host-overview:${eventId}`,enabled,()=>hostApi.overview(eventId));
 const report=useHostRead(`host-report:${eventId}:${view}`,enabled,()=>hostApi.report(eventId,view));
 let vm:ReportVM|null=null;
 if(overview.value&&report.value&&(view==="mine"?report.value.mine:report.value.all)){
  const frame=hostConsoleVM(overview.value,Date.now());
  if(["ended","archived"].includes(overview.value.event.status))frame.head={...frame.head,numbers:frame.head.numbers.map((n,i)=>i===1?{...n,value:String(overview.value!.checkedIn)}:n)};
  vm=reportVM(report.value,frame);
 }
 return {vm,failed:overview.failed||report.failed,reload:()=>Promise.all([overview.reload(),report.reload()])};
}
