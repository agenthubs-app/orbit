import { createJourneyLivePorts } from "../events/journey/live";
import { createConfiguredStorageContactAcquisitionDraftProvider } from "./storage/contact-draft-live-record-provider";
import { createConfiguredStorageBusinessCardContactWriteProvider } from "../contacts/storage/contact-write-live-record-provider";
import { createConfiguredPostgresLiveRecordStore } from "../../shared/storage/configured-live-record-store";
import { importSingleEventAttendee } from "./single-event-attendee-import-service";
import type { ContactDTO } from "../../shared/domain/contracts";
import { AppError } from "../../shared/errors/app-error";

export async function importSingleEventAttendeeLive(actorId:string,eventId:string,attendeeId:string){
 const ports=createJourneyLivePorts(),drafts=createConfiguredStorageContactAcquisitionDraftProvider({actorId}),contacts=createConfiguredStorageBusinessCardContactWriteProvider({recordProvider:"orbit-event-draft-contact-write"}),runtime=createConfiguredPostgresLiveRecordStore();
 if(!ports||!drafts||!contacts||!runtime)throw new AppError("SERVICE_UNAVAILABLE","Event attendee import is unavailable");
 // Resolve only this public registration; every contact read is actor-scoped and bounded.
 if(!await ports.registered(actorId,eventId))throw new AppError("NOT_FOUND","Attendee not found");
 const profile=await ports.attendeeProfile?.(eventId,attendeeId);
 if(!profile)throw new AppError("NOT_FOUND","Attendee not found");
 const comparable=(v:string)=>(v??"").normalize("NFKC").replace(/\s+/gu,"").toLocaleLowerCase();
 return importSingleEventAttendee({actorId,ports:{...ports,attendeeProfile:async()=>profile},drafts,contacts:{...contacts,listContacts:async()=>{
  const rows=await runtime.client.query<{id:string}>(`select payload->>'id' as id from orbit_records where workspace_id=$1 and collection_name='contacts' and user_id=$2 and lifecycle_state <> 'deleted' and lower(regexp_replace(normalize(payload->>'displayName',NFKC),'\\s','','g'))=$3 and ($4='' or coalesce(payload->>'organization','')='' or lower(regexp_replace(normalize(payload->>'organization',NFKC),'\\s','','g'))=$4) order by record_id limit 1`,[runtime.workspaceId,actorId,comparable(profile.name),comparable(profile.org??"")]);
  if(!rows.rows[0]?.id)return [];
  const contact=await contacts.getContact(rows.rows[0].id,actorId);return contact?[contact as ContactDTO]:[];
 } }},eventId,attendeeId);
}
