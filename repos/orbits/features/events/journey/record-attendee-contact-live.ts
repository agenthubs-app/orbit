import { createConfiguredPostgresLiveRecordStore } from "../../../shared/storage/configured-live-record-store";
import { createJourneyLivePorts } from "./live";
import { AppError } from "../../../shared/errors/app-error";
import { readRecordAttendeeContact, type RecordContactRow } from "./record-attendee-contact";
export async function readRecordAttendeeContactLive(actorId:string,eventId:string,attendeeId:string){
 const ports=createJourneyLivePorts(),runtime=createConfiguredPostgresLiveRecordStore();
 if(!ports||!runtime)throw new AppError("SERVICE_UNAVAILABLE","Record is unavailable");
 const comparable=(v:string)=>(v??"").normalize("NFKC").replace(/\s+/gu,"").toLocaleLowerCase();
 return readRecordAttendeeContact({actorId,eventId,attendeeId,ports,readOwnContact:async(name,org)=>{
  const result=await runtime.client.query<Record<string,unknown>>(`select record_id, payload->>'primaryEmail' as email, payload->>'primaryPhone' as phone, payload->'handles'->>'wechatId' as wechat, payload->'source'->>'type' as source_type, payload->'source'->>'id' as source_id, payload->>'metEventId' as met_event_id from orbit_records where workspace_id=$1 and collection_name='contacts' and user_id=$2 and lifecycle_state <> 'deleted' and lower(regexp_replace(normalize(coalesce(payload->>'displayName',payload->>'name',''),NFKC),'\\s','','g'))=$3 and ($4='' or coalesce(payload->>'organization','')='' or lower(regexp_replace(normalize(payload->>'organization',NFKC),'\\s','','g'))=$4) order by updated_at desc limit 1`,[runtime.workspaceId,actorId,comparable(name),comparable(org??"")]);
  const row=result.rows[0];
  if(!row)return {contactId:null,contactDetails:[],addedAtEventId:null};
  const contactDetails:RecordContactRow[]=[];
  for(const kind of ["email","phone","wechat"] as const)if(typeof row[kind]==="string"&&String(row[kind]).trim())contactDetails.push({kind,value:String(row[kind]).trim()});
  return {contactId:String(row.record_id),contactDetails,addedAtEventId:row.source_type==="event_import"?String(row.met_event_id??row.source_id??"")||null:null};
 }});
}
