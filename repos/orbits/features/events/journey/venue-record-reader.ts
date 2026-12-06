/** V1b: bounded, attendee-visible record projection. No registration payloads leave SQL. */
import { z } from "zod";
import { profileNameSql } from "../event-operations/storage/canonical-registration-repository";
import { ATTENDEE_TYPE_KEYWORDS, type AttendeeTypingType } from "../../../shared/compute/event-attendee-typing";
import type { EventVenuePerson } from "../../../shared/contract/event-venue";

export const recordListQuery = z.object({
 cursor:z.string().regex(/^(0|[1-9]\d{0,6})$/).default("0"),
 limit:z.coerce.number().int().min(1).max(50).default(10),
 q:z.string().trim().max(200).default(""),
 shared:z.enum(["0","1"]).default("0"),wanted:z.enum(["0","1"]).default("0"),outside:z.enum(["0","1"]).default("0"),
 context:z.enum(["0","1"]).default("0"),
 /** AE-WEB2：業界 筛选（本人公開プロフィールの業界，原文）；多个用换行分隔，最多 10 个。 */
 industry:z.string().max(1000).default("").transform(v=>[...new Set(v.split("\n").map(x=>x.trim()).filter(Boolean))].slice(0,10)),
});
export type RecordListQuery = z.infer<typeof recordListQuery>;
export interface RecordSeat { id:string; round:number; table:string; seat:string }
export interface RecordRosterPerson extends EventVenuePerson { checkedIn:boolean; tables:{round:number;table:string}[]; shared:boolean; recommended:boolean; addedHere:boolean; industry?:string|null }
export interface RecordRosterResult {
 people:RecordRosterPerson[]; context:RecordRosterPerson[]; total:number; attendeeTotal:number; nextCursor:string|null; offset:number;
 counts:{met:number;known:number;wanted:number;wantedTotal:number};
 tableCounts:{round:number;table:string;count:number}[];
 /** AE-WEB2：参加者（本人除外）公開プロフィールの業界 计数，多的在前，最多 20 个；没人填 = []。 */
 industries?:{label:string;n:number}[];
}
type Query=(sql:string,values:unknown[])=>Promise<{rows:readonly Record<string,unknown>[]} >;
/** Same keyword / ASCII word-boundary semantics as typeOfPerson; parameters, never SQL interpolation. */
export function recordWantedPatterns(types:readonly AttendeeTypingType[]):string[]{
 return types.flatMap(type=>[...(ATTENDEE_TYPE_KEYWORDS[type.key]??[]),...type.shortLabel.toLowerCase().split(/[\s　・·/／,、()（）「」]+/u).filter(v=>v.length>=2)])
 .map(v=>v.toLowerCase()).map(v=>/^[a-z]{2,4}$/u.test(v)?`(^|[^a-z])${v}([^a-z]|$)`:v.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));
}
export async function readVenueRecordRoster(input:{query:Query;workspaceId:string;eventId:string;actorId:string;meId:string;seats:readonly RecordSeat[];recommended:readonly string[];types:readonly AttendeeTypingType[];options:RecordListQuery}):Promise<RecordRosterResult>{
 const {options:o}=input;
 const result=await input.query(`/* events:venue-record:page */
 with seats as materialized (select * from jsonb_to_recordset($5::jsonb) as s(id text,round int,"table" text,seat text)),
 visible as materialized (
  select m.participant_id as id,
   coalesce(nullif(btrim(${profileNameSql("m.workspace_id","m.actor_id")}),''),p.profile_payload #>> '{registrationProfile,displayName}','') as name,
   coalesce(a.positioning,'') as positioning,coalesce(a.quote,'') as quote,
   (select nullif(btrim(person.payload #>> '{publicProfile,industry}'),'') from orbit_records person
     where person.workspace_id=m.workspace_id and person.collection_name='profiles' and person.user_id=m.actor_id
      and person.lifecycle_state<>'deleted' order by person.updated_at desc limit 1) as industry
  from event_ops_membership_heads m join event_ops_profile_versions p
   on p.workspace_id=m.workspace_id and p.event_id=m.event_id and p.participant_id=m.participant_id and p.profile_version=m.profile_version
  cross join lateral (select
    max(r.response_payload #>> '{answer,displayText}') filter(where r.field_key='positioning') as positioning,
    max(r.response_payload #>> '{answer,displayText}') filter(where r.field_key='experienceHighlight') as quote
   from event_ops_profile_response_versions r where r.workspace_id=m.workspace_id and r.event_id=m.event_id
    and r.participant_id=m.participant_id and r.profile_version=m.profile_version and r.visibility in ('event_attendees','public')
   having count(*)>0) a
  where m.workspace_id=$1 and m.event_id=$2 and m.status='rsvped' and m.actor_id<>$3
 ), facts as materialized (
  select v.*,c.record_id as contact_id,
   c.source_type='event_import' and c.source_event=$2 as added_here,
   exists(select 1 from event_ops_checkins k where k.workspace_id=$1 and k.event_id=$2 and k.participant_id=v.id) as checked_in,
   exists(select 1 from seats s join seats mine on mine.round=s.round and mine."table"=s."table" where s.id=v.id and mine.id=$4) as shared,
   v.id=any($6::text[]) as recommended,
   exists(select 1 from unnest($7::text[]) pattern where lower(v.positioning) ~ pattern) as wanted,
   coalesce((select jsonb_agg(jsonb_build_object('round',s.round,'table',s."table") order by s.round) from seats s where s.id=v.id),'[]') as tables
  from visible v left join lateral (
   select c.record_id,c.payload #>> '{source,type}' as source_type,coalesce(c.payload->>'metEventId',c.payload #>> '{source,id}') as source_event
   from orbit_records c where c.workspace_id=$1 and c.collection_name='contacts' and c.user_id=$3 and c.lifecycle_state<>'deleted'
    and regexp_replace(normalize(coalesce(c.payload->>'displayName',c.payload->>'name',''),NFKC),'\\s','','g')=regexp_replace(normalize(v.name,NFKC),'\\s','','g')
   order by c.updated_at desc,c.record_id limit 1) c on true
 ), filtered as materialized (
  select * from facts where (not $8::boolean or shared) and (not $9::boolean or wanted) and (not $10::boolean or contact_id is null)
   and (cardinality($15::text[])=0 or industry=any($15::text[]))
   and ($11='' or position(lower($11) in lower(name||' '||positioning||' '||coalesce((select string_agg('テーブル '||s."table"||' '||s."table"||' 号桌 Table '||s."table",' ') from seats s where s.id=facts.id),'')))>0)
 ), page as (select * from filtered where not $14::boolean order by recommended desc,wanted desc,shared desc,name collate "ja-x-icu",id limit $12 offset $13),
 context as (select * from facts f where $14::boolean and (shared or recommended or wanted or (contact_id is not null and checked_in) or id in (
   select id from (select s.id,row_number() over(partition by round,"table" order by s.seat,s.id) as n from seats s where s.id<>$4) previews where n<=3)))
 select (select count(*)::int from filtered) as total,(select count(*)::int from facts) as attendee_total,
  (select count(*)::int from facts where shared) as met,(select count(*)::int from facts where contact_id is not null) as known,
  (select count(*)::int from facts where wanted and contact_id is not null) as wanted,(select count(*)::int from facts where wanted) as wanted_total,
  coalesce((select jsonb_agg(to_jsonb(page)) from page),'[]') as people,
  coalesce((select jsonb_agg(to_jsonb(context)) from context),'[]') as context,
  coalesce((select jsonb_agg(t) from (select round,"table",count(*)::int as count from seats where id<>$4 group by round,"table") t),'[]') as table_counts,
  coalesce((select jsonb_agg(jsonb_build_object('label',i.industry,'n',i.n) order by i.n desc,i.industry) from (
   select industry,count(*)::int as n from facts where industry is not null group by industry order by count(*) desc,industry limit 20) i),'[]') as industries`,
 [input.workspaceId,input.eventId,input.actorId,input.meId,JSON.stringify(input.seats),[...input.recommended],recordWantedPatterns(input.types),o.shared==="1",o.wanted==="1",o.outside==="1",o.q,o.limit,Number(o.cursor),o.context==="1",o.industry]);
 const row=result.rows[0];if(!row)throw new Error("Record query returned no aggregate");
 const people=(value:unknown):RecordRosterPerson[]=>(value as Record<string,unknown>[]).map(r=>{
  const positioning=String(r.positioning??"").trim(),split=positioning.split(/\s+(?:@|at|·|＠)\s+/u,2);
  return {attendeeId:String(r.id),participantId:String(r.id),name:String(r.name),initial:String(r.name).trim().charAt(0),org:split.length>1?split[1]:positioning||null,role:split.length>1?split[0]:null,
   exchange:"none",contactId:r.contact_id?String(r.contact_id):null,relation:r.contact_id?"known":r.wanted?"wanted":"other",wanted:Boolean(r.wanted),why:String(r.quote??""),checkedIn:Boolean(r.checked_in),tables:r.tables as RecordRosterPerson["tables"],shared:Boolean(r.shared),recommended:Boolean(r.recommended),addedHere:Boolean(r.added_here),industry:typeof r.industry==="string"&&r.industry?r.industry:null};
 });
 const offset=Number(o.cursor),total=Number(row.total);
 return {people:people(row.people),context:people(row.context),total,attendeeTotal:Number(row.attendee_total),offset,nextCursor:offset+o.limit<total?String(offset+o.limit):null,
 counts:{met:Number(row.met),known:Number(row.known),wanted:Number(row.wanted),wantedTotal:Number(row.wanted_total)},tableCounts:row.table_counts as RecordRosterResult["tableCounts"],industries:row.industries as {label:string;n:number}[]};
}
