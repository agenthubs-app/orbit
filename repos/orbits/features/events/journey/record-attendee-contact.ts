/** V1 on-demand read: public registration plus this actor's own contact handles.
 * Public profiles currently have no published contact-handle contract. Missing
 * handles stay empty; a private user's profile is never used as a fallback. */
import type { JourneyLivePorts } from "./ports";
import { AppError } from "../../../shared/errors/app-error";
export type RecordContactRow = { kind:"email"|"phone"|"wechat"; value:string };
export interface RecordContactFields { contactId:string|null; contactDetails:RecordContactRow[]; addedAtEventId:string|null }
export async function readRecordAttendeeContact(input:{actorId:string;eventId:string;attendeeId:string;ports:Pick<JourneyLivePorts,"registered"|"event"|"attendeeProfile">;readOwnContact:(name:string,org:string|null)=>Promise<RecordContactFields>;now?:()=>Date}) {
 if(!await input.ports.registered(input.actorId,input.eventId))throw new AppError("NOT_FOUND","Attendee not found");
 const [event,profile]=await Promise.all([input.ports.event(input.eventId),input.ports.attendeeProfile?.(input.eventId,input.attendeeId)]);
 if(!event||!profile)throw new AppError("NOT_FOUND","Attendee not found");
 if((input.now??(()=>new Date()))().getTime()<Date.parse(event.endsAt??event.startsAt))throw new AppError("NOT_FOUND","Record not found");
 const own=await input.readOwnContact(profile.name,profile.org);
 return {attendeeId:profile.attendeeId,name:profile.name,org:profile.org,role:profile.role,intro:profile.intro,answers:profile.answers.map(a=>({q:a.q,a:a.a})),...own};
}
