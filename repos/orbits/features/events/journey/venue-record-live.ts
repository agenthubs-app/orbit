import { createConfiguredPostgresLiveRecordStore } from "../../../shared/storage/configured-live-record-store";
import { createJourneyLivePorts } from "./live";
import { createConfiguredHostLiveService } from "../host/live";
import { lateJoinerRecommendations } from "../event-operations/late-joiner";
import { createConfiguredEventOperationsRepository } from "../event-operations/repository";
import type { EventOperationsParticipant } from "../event-operations/contract";
import { resolvePlanV2Service } from "../../plans/v2/service-factory";
import { AppError } from "../../../shared/errors/app-error";
import { tableIn, eventOperationsTextLanguage } from "../event-operations/text-language";
import type { EventVenueResponse,EventVenueRound } from "../../../shared/contract/event-venue";
import { readVenueRecordRoster,type RecordListQuery,type RecordRosterResult,type RecordRosterPerson } from "./venue-record-reader";

export interface VenueRecordResponse extends EventVenueResponse {
 recordRoster:RecordRosterResult;
 recordHeader:{venue:string|null;coverUrl:string|null};
}
/** Uses the host's authoritative final tables, including late arrivals and saved moves.
 * Do not recreate the host's constraints in a second SQL implementation. Only seat
 * facts enter the roster SQL; profile disclosure and pagination happen in the DB. */
export async function readVenueRecordLive(actorId:string,eventId:string,options:RecordListQuery,language="ja"):Promise<VenueRecordResponse>{
 const runtime=createConfiguredPostgresLiveRecordStore(),ports=createJourneyLivePorts();
 if(!runtime||!ports)throw new AppError("SERVICE_UNAVAILABLE","Record unavailable");
 const [event,registered]=await Promise.all([ports.event(eventId),ports.registered(actorId,eventId)]);
 if(!event||!registered)throw new AppError("NOT_FOUND","Record not found");
 if(Date.now()<Date.parse(event.endsAt??event.startsAt))throw new AppError("NOT_FOUND","Record not found");
 const query=(sql:string,values:unknown[])=>runtime.client.query<Record<string,unknown>>(sql,values);
 const [mine,host,types]=await Promise.all([
  query(`select m.participant_id,exists(select 1 from event_ops_checkins k where k.workspace_id=m.workspace_id and k.event_id=m.event_id and k.actor_id=m.actor_id) as checked_in,
   c.round_one_starts_at,c.round_two_starts_at,c.recommendation_count,p.profile_payload->'participant' as participant from event_ops_membership_heads m
   join event_ops_profile_versions p on p.workspace_id=m.workspace_id and p.event_id=m.event_id and p.participant_id=m.participant_id and p.profile_version=m.profile_version
   left join event_ops_configuration_heads h on h.workspace_id=m.workspace_id and h.event_id=m.event_id
   left join event_ops_configurations c on c.workspace_id=h.workspace_id and c.event_id=h.event_id and c.configuration_version=h.configuration_version
   where m.workspace_id=$1 and m.event_id=$2 and m.actor_id=$3 and m.status='rsvped' limit 1`,[runtime.workspaceId,eventId,actorId]),
  createConfiguredHostLiveService().then(s=>s?.attendeeGrouping?.(eventId)??null),
  (async()=>{const r=resolvePlanV2Service({actorId});if(!r.success)return [];const summary=await r.service.summary();if(!summary.current)return [];const detail=await r.service.detail(summary.current.planId);return (detail?.content.personTypes??[]).filter(t=>!t.skipped);})(),
 ]);
 const me=mine.rows[0];if(!me)throw new AppError("NOT_FOUND","Record not found");
 const meId=String(me.participant_id);
 const lang=eventOperationsTextLanguage(language);
 // Publications own the displayed recommendation text, including i18n. The
 // normalized engine tables need not contain rule-provider publications.
 const rec=await query(`select pick->>'targetParticipantId' as target_participant_id,
   coalesce(pick #>> array['i18n',$4,'reasons','0'],pick #>> '{reasons,0}') as why
  from event_ops_publication_heads h join event_ops_publications p
   on p.workspace_id=h.workspace_id and p.publication_id=h.publication_id
  cross join lateral jsonb_array_elements(p.published_dto->'recommendations') source
  cross join lateral jsonb_array_elements(source->'recommendations') with ordinality picks(pick,n)
  where h.workspace_id=$1 and h.event_id=$2 and source->>'sourceParticipantId'=$3
   and (p.published_dto->>'resultsAvailableAt')::timestamptz<=statement_timestamp() order by n`,[runtime.workspaceId,eventId,meId,lang]);
 const operations=createConfiguredEventOperationsRepository();
 const excluded=await operations?.readRecommendationExcludedActorIds?.(eventId)??new Set<string>();
 const directory=new Map((host?.participants??[]).map(p=>[p.participantId,p]));
 let recommendations=rec.rows.map(r=>({id:String(r.target_participant_id),why:String(r.why??"")}));
 // Reuse the established current-profile fallback for late / formerly empty
 // participants. These are local matching rules, with no provider call.
 if(host&&!recommendations.length&&me.participant){
  const current=me.participant as EventOperationsParticipant;
  recommendations=lateJoinerRecommendations(current,host.participants,Number(me.recommendation_count??0),excluded).recommendations.map(r=>({id:r.targetParticipantId,why:r.i18n?.[lang]?.reasons[0]??r.reasons[0]??""}));
 }
 recommendations=recommendations.filter(r=>!excluded.has(directory.get(r.id)?.actorId??""));
 const recIds=recommendations.map(r=>r.id);
 const rounds=([[1,host?.roundOne??[]],[2,host?.roundTwo??[]]] as const).map(([round,tables])=>({round,tables:tables.map(t=>tableIn(t,eventOperationsTextLanguage(language)))}));
 const label=(n:number)=>String.fromCharCode(64+Math.max(1,Math.min(26,n)));
 const seats=rounds.flatMap(r=>r.tables.flatMap(t=>t.members.map(m=>({id:m.participantId,round:r.round,table:label(t.tableNumber),seat:m.seat}))));
 const roster=await readVenueRecordRoster({query,workspaceId:runtime.workspaceId,eventId,actorId,meId,seats,recommended:recIds,types,options});
 const context=new Map(roster.context.map(p=>[p.attendeeId,p]));
 const member=(p:RecordRosterPerson)=>({attendeeId:p.attendeeId,name:p.name,initial:p.initial,org:p.org,role:p.role});
 const mineRounds:EventVenueRound[]=rounds.flatMap(r=>{
  const tb=r.tables.find(t=>t.members.some(m=>m.participantId===meId));if(!tb)return [];
  const seat=tb.members.find(m=>m.participantId===meId)!;
  const at=me[r.round===1?"round_one_starts_at":"round_two_starts_at"];
  const hm=at?new Date(new Date(at as string).getTime()+9*3600000).toISOString().slice(11,16):null;
  return [{round:r.round,title:event.agenda.find(a=>a.at===hm)?.title??null,table:`${label(tb.tableNumber)}-${/S?(\d+)$/u.exec(seat.seat)?.[1]??seat.seat}`,theme:tb.theme,why:tb.rationale,whyDetail:tb.memberRationales[meId]??null,
   tablemates:tb.members.flatMap(m=>context.has(m.participantId)?[member(context.get(m.participantId)!)]:[])}];
 });
 const otherTables=rounds.map(r=>({round:r.round,tables:r.tables.filter(t=>!t.members.some(m=>m.participantId===meId)).map(t=>({table:label(t.tableNumber),theme:t.theme,members:t.members.flatMap(m=>context.has(m.participantId)?[member(context.get(m.participantId)!)]:[]).slice(0,3)}))})).filter(r=>r.tables.length);
 return {eventId,title:event.title,startsAt:event.startsAt,endsAt:event.endsAt,now:new Date().toISOString(),state:"ended",readOnly:true,checkedIn:Boolean(me.checked_in),agenda:event.agenda,
  attendees:roster.context,attendeeTotal:roster.attendeeTotal,recommendations:recommendations.flatMap(r=>context.has(r.id)?[{...context.get(r.id)!,why:r.why}]:[]),
  rounds:mineRounds,roundTables:otherTables,nextOrder:[],openers:[],stats:{exchanged:0,incoming:0,wantedMet:roster.counts.wanted,wantedTotal:roster.counts.wantedTotal},
  recordRoster:roster,recordHeader:{venue:event.venue,coverUrl:event.coverUrl??null}};
}
