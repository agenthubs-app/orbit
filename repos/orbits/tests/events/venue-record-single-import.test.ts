import assert from "node:assert/strict";
import test from "node:test";
import { importSingleEventAttendee,type SingleAttendeeImportDeps } from "../../features/acquisition/single-event-attendee-import-service";
import { createMemoryLiveRecordStore } from "../../shared/storage/live-record-store";
import { createStorageContactAcquisitionDraftProvider } from "../../features/acquisition/storage/contact-draft-live-record-provider";
import type { ContactDTO } from "../../shared/domain/contracts";
import { readRecordAttendeeContact } from "../../features/events/journey/record-attendee-contact";
import { createEventAttendeeDraftImportPostHandler } from "../../app/api/contact-drafts/event-attendees/import/handler";

const profile={attendeeId:"p%25",name:"張 雨涵",registeredName:"private old name",org:"Harmonia",role:"CEO",intro:"Intro",answers:[{q:"目的",a:"採用",field:"private-field"}]};
const event={eventId:"event-a",title:"Event A",startsAt:"2026-12-01T09:00:00Z",endsAt:"2026-12-01T12:00:00Z"};
function setup(actorId="actor-a"){
 const store=createMemoryLiveRecordStore<Record<string,unknown>>();
 const saved=new Map<string,ContactDTO>();let writes=0,profileReads=0;
 const deps:SingleAttendeeImportDeps={actorId,now:()=>new Date("2026-12-03T00:00:00Z"),ports:{registered:async()=>true,event:async()=>event as never,attendeeProfile:async()=>{profileReads++;return profile;}},drafts:createStorageContactAcquisitionDraftProvider({actorId,store,workspaceId:"test"}),contacts:{getContact:async id=>saved.get(id)??null,listContacts:async()=>[...saved.values()],saveContact:async c=>{writes++;saved.set(c.id,c);return c;}}};
 return {deps,saved,get writes(){return writes},get profileReads(){return profileReads}};
}
test("one-person import persists a real contact, preserves event source, and replay returns its same id",async()=>{
 const s=setup();const first=await importSingleEventAttendee(s.deps,event.eventId,profile.attendeeId);
 assert.equal(first.attendeeId,profile.attendeeId);assert.equal(first.notificationDelivered,false);assert.equal(s.saved.size,1);
 const contact=s.saved.get(first.contactId)!;assert.equal(contact.displayName,profile.name);assert.equal(contact.organization,profile.org);assert.equal(contact.role,profile.role);assert.equal(contact.metEventId,event.eventId);assert.equal(contact.source.id,event.eventId);
 assert.deepEqual(await importSingleEventAttendee(s.deps,event.eventId,profile.attendeeId),first);assert.equal(s.writes,1);
});
test("failed contact persistence never returns success; retry can complete the same draft",async()=>{
 const s=setup(),save=s.deps.contacts.saveContact;s.deps.contacts.saveContact=async()=>{throw Error("store down")};
 await assert.rejects(importSingleEventAttendee(s.deps,event.eventId,profile.attendeeId),/Could not save/);
 assert.equal(s.saved.size,0);s.deps.contacts.saveContact=save;assert.ok((await importSingleEventAttendee(s.deps,event.eventId,profile.attendeeId)).contactId);
});
test("unregistered actor cannot read another person's profile or write a contact",async()=>{
 const s=setup();s.deps.ports.registered=async()=>false;
 await assert.rejects(importSingleEventAttendee(s.deps,event.eventId,profile.attendeeId),/not found/);assert.equal(s.profileReads,0);assert.equal(s.writes,0);
});
test("hidden profile, wrong attendee, and an ongoing event fail closed",async()=>{
 for(const mode of ["hidden","wrong","ongoing"]){const s=setup();if(mode==="hidden")s.deps.ports.attendeeProfile=async()=>null;if(mode==="wrong")s.deps.ports.attendeeProfile=async()=>({...profile,attendeeId:"someone-else"});if(mode==="ongoing")s.deps.now=()=>new Date("2026-12-01T10:00:00Z");await assert.rejects(importSingleEventAttendee(s.deps,event.eventId,profile.attendeeId));assert.equal(s.writes,0);}
});
test("different actors get separate network contact ids",async()=>{
 const a=setup("actor-a"),b=setup("actor-b");const ra=await importSingleEventAttendee(a.deps,event.eventId,profile.attendeeId),rb=await importSingleEventAttendee(b.deps,event.eventId,profile.attendeeId);assert.notEqual(ra.contactId,rb.contactId);
});
test("on-demand contact handles read only after authorizing an ended event; internal identity fields stay private",async()=>{
 const s=setup();let reads=0;const input={actorId:s.deps.actorId,eventId:event.eventId,attendeeId:profile.attendeeId,ports:s.deps.ports,now:s.deps.now,readOwnContact:async()=>{reads++;return {contactId:"own-contact",contactDetails:[{kind:"email" as const,value:"saved@example.test"}],addedAtEventId:event.eventId};}};
 const result=await readRecordAttendeeContact(input);assert.equal(result.contactDetails[0]?.value,"saved@example.test");assert.equal("registeredName" in result,false);assert.deepEqual(result.answers,[{q:"目的",a:"採用"}]);
 s.deps.ports.registered=async()=>false;await assert.rejects(readRecordAttendeeContact(input));assert.equal(reads,1);
});
test("record contacts stay unavailable before event end and when profile is private",async()=>{
 const s=setup();let reads=0;const readOwnContact=async()=>{reads++;return {contactId:null,contactDetails:[],addedAtEventId:null};};
 await assert.rejects(readRecordAttendeeContact({actorId:"a",eventId:event.eventId,attendeeId:profile.attendeeId,ports:s.deps.ports,readOwnContact,now:()=>new Date(event.startsAt)}));
 s.deps.ports.attendeeProfile=async()=>null;await assert.rejects(readRecordAttendeeContact({actorId:"a",eventId:event.eventId,attendeeId:profile.attendeeId,ports:s.deps.ports,readOwnContact}));assert.equal(reads,0);
});
test("import API rejects client-supplied profile data and binds the single add to the authenticated actor",async()=>{
 const prev=process.env.ORBIT_MODULE_MODE;process.env.ORBIT_MODULE_MODE="live";
 try{const calls:unknown[][]=[];const handler=createEventAttendeeDraftImportPostHandler(async()=>({id:"actor-a"}) as never,async(...args)=>{calls.push(args);return {attendeeId:args[2],contactId:"real-contact",notificationDelivered:false};});
 const req=(body:unknown)=>new Request("http://local/api/contact-drafts/event-attendees/import",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
 assert.equal((await handler(req({eventId:event.eventId,attendeeId:profile.attendeeId,name:"forged"}))).status,400);
 const response=await handler(req({eventId:event.eventId,attendeeId:profile.attendeeId}));assert.equal(response.status,200);assert.deepEqual(calls,[["actor-a",event.eventId,profile.attendeeId]]);assert.equal((await response.json()).data.contactId,"real-contact");
 }finally{if(prev===undefined)delete process.env.ORBIT_MODULE_MODE;else process.env.ORBIT_MODULE_MODE=prev;}
});
test("a second actor adding the same attendee gets their own contact (draft rows are per actor, not shared)",async()=>{
 // Production shares one orbit_records table: before the fix both actors staged the same draft id
 // event-draft:live:<event>:<attendee>, so the second actor's contact was written but confirmation
 // ran into the first actor's row ("追加できませんでした" while the person was already in the network).
 const store=createMemoryLiveRecordStore<Record<string,unknown>>();
 const mk=(actorId:string)=>{const saved=new Map<string,ContactDTO>();const deps:SingleAttendeeImportDeps={actorId,now:()=>new Date("2026-12-03T00:00:00Z"),ports:{registered:async()=>true,event:async()=>event as never,attendeeProfile:async()=>profile},drafts:createStorageContactAcquisitionDraftProvider({actorId,store,workspaceId:"test",atomicContactDraftConfirmer:async({actorId:owner,draft,workspaceId})=>{
   // Same rule as the Postgres confirmer: only the owner's pending row may move to confirmed.
   const row=store.getRecord({workspaceId,collectionName:"contactDrafts",recordId:draft.id});
   if(!row||row.userId!==owner)throw new Error(`Contact draft ${draft.id} could not be confirmed for this actor.`);
   if(row.payload.status!=="pending_confirmation")return {draft:row.payload as never,transitionApplied:false};
   store.upsertRecord({...row,payload:draft as never});return {draft,transitionApplied:true};
  }}),contacts:{getContact:async id=>saved.get(id)??null,listContacts:async()=>[...saved.values()],saveContact:async c=>{saved.set(c.id,c);return c;}}};return {deps,saved};};
 const a=mk("actor-a"),b=mk("actor-b");
 const ra=await importSingleEventAttendee(a.deps,event.eventId,profile.attendeeId);
 const rb=await importSingleEventAttendee(b.deps,event.eventId,profile.attendeeId);
 assert.ok(a.saved.has(ra.contactId));assert.ok(b.saved.has(rb.contactId));assert.notEqual(ra.contactId,rb.contactId);
 assert.equal(rb.attendeeId,profile.attendeeId);assert.equal(b.saved.get(rb.contactId)!.metEventId,event.eventId);
 assert.deepEqual(await importSingleEventAttendee(b.deps,event.eventId,profile.attendeeId),rb);
});
