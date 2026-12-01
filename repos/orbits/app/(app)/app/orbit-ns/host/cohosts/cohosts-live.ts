"use client";
import type { HostCohostsResponse } from "../../../../../../shared/contract/host-cohosts";
import type { HostConsoleVM } from "../console/console-vm";
import { hostApi } from "../../../orbit-2026/host/host-api";
import { useHostRead } from "../matching/matching-live";
import { hostConsoleVM } from "../console/console-live";
import { COX } from "./cohosts-copy";
import type { CohostsVM } from "./cohosts-vm";
export const cohostRoleText={owner:COX.owner,manager:COX.manager,check_in:COX.checkIn,read_only_analyst:COX.readOnly};
export function cohostsVM(data:HostCohostsResponse,console:HostConsoleVM):CohostsVM {
 return {console,canManage:data.canManage,target:"",notFound:false,found:null,members:data.members.map(m=>({id:m.actorId,initial:m.initial,name:m.name,self:m.isMe,role:m.role,revision:m.revision})),history:data.history.map(h=>({title:{t:h.action==="revoked"?COX.removed:h.action==="invited"?COX.invited:h.action==="granted"?COX.added:COX.changed,p:{name:h.subjectName,role:h.role?cohostRoleText[h.role]:""}},detail:h.reason?{t:COX.historyReason,p:{reason:h.reason,by:h.byName}}:h.byName,date:new Intl.DateTimeFormat("en-US",{month:"numeric",day:"numeric",timeZone:"Asia/Tokyo"}).format(new Date(h.at)),icon:h.action==="changed"?"pen":h.action==="revoked"?"x":"plus"}))};
}
export function useHostCohosts(eventId:string,enabled:boolean){
 const overview=useHostRead(`host-overview:${eventId}`,enabled,()=>hostApi.overview(eventId));
 const members=useHostRead(`host-cohosts:${eventId}`,enabled,()=>hostApi.cohosts(eventId));
 return {vm:overview.value&&members.value?cohostsVM(members.value,hostConsoleVM(overview.value,Date.now())):null,failed:overview.failed||members.failed,reload:()=>Promise.all([overview.reload(),members.reload()])};
}
