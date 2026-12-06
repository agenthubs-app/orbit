/** V1: explicit one-person add from an ended event. Reuses attendee import and
 * contact confirmation; never creates an exchange request or notification. */
import type { JourneyLivePorts } from "../events/journey/ports";
import type { ContactAcquisitionDraft } from "./contract";
import type { LiveEventAttendeeImportGraph } from "./live-event-attendee-import-service";
import { createLiveEventAttendeeImportService } from "./live-event-attendee-import-service";
import { createLiveContactAcquisitionDraftService } from "./live-service";
import type { LiveContactAcquisitionDraftProvider } from "./storage/contact-draft-live-record-provider";
import type { ContactRecordWriteProvider } from "../contacts/contact-write-contract";
import { AppError } from "../../shared/errors/app-error";
import { createHash } from "node:crypto";

/** Draft rows share one table across accounts and their id is event-draft:live:<event>:<attendee record id>.
 * The record id is therefore scoped to the adding account, or the second account to add the same attendee
 * collides with the first account's row: its contact gets written, then confirmation fails (UI: 追加できません). */
export function singleImportDraftAttendeeKey(actorId:string,attendeeId:string){
 return `${attendeeId}~a${createHash("sha256").update(actorId).digest("hex").slice(0,16)}`;
}

export interface SingleAttendeeImportDeps {
 actorId: string;
 ports: Pick<JourneyLivePorts,"registered"|"event"|"attendeeProfile">;
 drafts: LiveContactAcquisitionDraftProvider;
 // This provider's listContacts is restricted to this one verified person's identity.
 contacts: ContactRecordWriteProvider;
 now?: ()=>Date;
}
export async function importSingleEventAttendee(deps:SingleAttendeeImportDeps,eventId:string,attendeeId:string){
 if(!eventId.trim()||!attendeeId.trim())throw new AppError("VALIDATION_ERROR","Event and attendee are required");
 // Authorize before reading another person's registration.
 if(!await deps.ports.registered(deps.actorId,eventId))throw new AppError("NOT_FOUND","Attendee not found");
 const [event,profile]=await Promise.all([deps.ports.event(eventId),deps.ports.attendeeProfile?.(eventId,attendeeId)]);
 if(!event||!profile||profile.attendeeId!==attendeeId)throw new AppError("NOT_FOUND","Attendee not found");
 const now=(deps.now??(()=>new Date()))();
 if(now.getTime()<Date.parse(event.endsAt??event.startsAt))throw new AppError("FORBIDDEN","Event has not ended");
 const existing=await deps.contacts.listContacts(deps.actorId);
 if(existing[0])return {attendeeId,contactId:existing[0].id,notificationDelivered:false as const};
 const at=now.toISOString(),source={type:"event_import" as const,id:eventId,label:event.title};
 const evidenceId=`event-registration:${eventId}:${attendeeId}`;
 const attendee={id:singleImportDraftAttendeeKey(deps.actorId,attendeeId),eventId,displayName:profile.name,organization:profile.org??undefined,role:profile.role??undefined,status:"imported",source,evidenceIds:[evidenceId] as [string],createdAt:at,updatedAt:at};
 const e={id:eventId,name:event.title,startsAt:event.startsAt,endsAt:event.endsAt??undefined,location:event.venue??undefined,source,evidenceIds:[evidenceId] as [string]};
 const graph:LiveEventAttendeeImportGraph={attendees:[attendee],contacts:[],event:e,evidence:[{id:evidenceId,sourceType:"event_import",sourceId:eventId,summary:profile.intro??event.title,occurredAt:at,confidence:1,createdBy:"event-registration"}],generatedAt:at,intents:[],networkPeople:[]};
 const importer=createLiveEventAttendeeImportService({now:()=>at,provider:{source:"canonical-event-registration",sourceLabel:event.title,readEventAttendeeGraph:async()=>graph,writeContactDraftsAtomically:async drafts=>drafts}});
 const staged=await importer.importEventAttendees({eventId});
 if(!staged.success||staged.data.contactDrafts.length!==1)throw new AppError("SERVICE_UNAVAILABLE","Could not stage attendee");
 const draft=staged.data.contactDrafts[0]!;
 // materializeContactDraft is insert-only; replay cannot reset a confirmed draft.
 const canonical:ContactAcquisitionDraft={id:draft.id,status:"pending_confirmation",source,displayName:profile.name,organization:profile.org??"",role:profile.role??"",relationshipContext:profile.intro??event.title,suggestedNextAction:"",confidence:"high",createdAt:at,confirmation:{required:true,state:"pending",question:""},evidence:draft.evidence.map(x=>({...x,source,createdBy:"live-contact-acquisition-draft-service" as const})),provenance:{source:"canonical-event-registration",sourceLabel:event.title,evidenceIds:[evidenceId],collectedAt:at,privacy:"live-contact-acquisition-drafts",generationMethod:"live-store-derived-event-draft",liveDatabaseReadExecuted:true,contactDraftWriteExecuted:false,contactWriteExecuted:false,externalNetworkRequested:false}};
 const confirmation=createLiveContactAcquisitionDraftService({actorId:deps.actorId,now:()=>at,contactProvider:deps.contacts,provider:{...deps.drafts,readDraftGraph:async()=>({attendees:[attendee],contactDrafts:[canonical],events:[e],evidence:graph.evidence,generatedAt:at,intents:[],networkPeople:[]}),materializeContactDraft:deps.drafts.materializeContactDraft}});
 await deps.drafts.materializeContactDraft?.(canonical,at);
 const result=await confirmation.confirmContactDraft({draftId:draft.id,actorLabel:deps.actorId});
 if(!result.success||!result.data.contactCandidate.contactId)throw new AppError("SERVICE_UNAVAILABLE","Could not save attendee contact");
 return {attendeeId,contactId:result.data.contactCandidate.contactId,notificationDelivered:false as const};
}
