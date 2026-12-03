"use client";
import type { HostPeopleResponse, HostPersonResponse } from "../../../../../../shared/contract/host-console";
import { hostApi, type HostPeopleQuery } from "../../../orbit-2026/host/host-api";
import { useHostRead } from "../matching/matching-live";
import { hostConsoleVM } from "../console/console-live";
import { hPublishAt, md } from "../center/hc-date";
import { MX } from "../matching/matching-copy";
import type { PeopleVM, PersonVM } from "./people-vm";

export function peopleVM(data:HostPeopleResponse,head:PeopleVM["head"]):PeopleVM {
 return {eventId:data.event.eventId,head,rows:data.rows.map(r=>({id:r.actorId,initial:r.initial,name:r.name,detail:[r.org,r.role].filter(Boolean).join(" · "),answer:r.answer??"",score:r.profileScore,incomplete:r.profileIncomplete,attendance:r.attendCount?{t:MX.times,p:{n:r.attendCount}}:MX.first,date:null,version:r.applicationVersion})),planned:data.counts.approved,checkedIn:null,cancelled:null,capacity:data.capacity,remaining:data.remaining,questionCount:data.questionCount,link:data.applyPath,linkLabel:data.applyPath,code:data.event.participationCode,more:data.more,cursor:data.nextCursor,bucket:data.bucket==="rejected"?"rejected":"approved",latestDate:null};
}
export function personVM(data:HostPersonResponse,publishAt:string):PersonVM {
 const labels:Record<string,typeof MX.positioning>={positioning:MX.positioning,industry:MX.industry,offers:MX.offers,offer:MX.offers,needs:MX.needs,topics:MX.topics};
 return {id:data.actorId,initial:data.initial,name:data.name,detail:{j:[[data.org,data.role].filter(Boolean).join(" · "),...(data.submittedAt?[{t:MX.appliedOn,p:{d:md(data.submittedAt)}}]:[]),data.attendCount?{t:MX.times,p:{n:data.attendCount}}:MX.first]},status:data.status==="approved"?MX.planned:data.status==="pending"?MX.pending:data.status==="waitlisted"?MX.waitlisted:MX.rejected,score:data.profileScore??null,answers:data.hostAnswers.map(r=>({...r})),profile:data.profile.map(r=>({label:labels[r.label]??r.label,value:r.value})),matching:data.matching&&!data.matching.published?{t:MX.matchingLater,p:{at:publishAt}}:null,tables:data.matching?.published?data.matching.tables.map(r=>({label:{t:MX.round,p:{n:r.round}},why:r.why,mates:r.mates.map(m=>m.name).join(" · ")})):[],recommendations:data.matching?.published?data.matching.recommendations.map(r=>({name:r.name,reason:r.reason})):[],canCancel:false};
}
export function useHostPeople(eventId:string,query:HostPeopleQuery,enabled:boolean){
 const overview=useHostRead(`host-overview:${eventId}`,enabled,()=>hostApi.overview(eventId));
 const list=useHostRead(`host-people:${eventId}:${JSON.stringify(query)}`,enabled,()=>hostApi.people(eventId,query));
 return {head:overview.value?hostConsoleVM(overview.value,Date.now()).head:undefined,vm:overview.value&&list.value?peopleVM(list.value,hostConsoleVM(overview.value,Date.now()).head):null,failed:overview.failed||list.failed,reload:async()=>{await Promise.all([overview.reload(),list.reload()]);},publishAt:hPublishAt(overview.value?.event.startsAt??null)};
}
