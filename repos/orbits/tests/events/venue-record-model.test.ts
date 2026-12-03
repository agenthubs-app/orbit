import test from "node:test";
import assert from "node:assert/strict";
import { venueRecordVM,recordPlace } from "../../app/(app)/app/orbit-ns/events/venue/record-vm";
import { nsText } from "../../app/(app)/app/orbit-ns/ns-text";
import { venueRecordService,VENUE_RECORD_EVENT_ID } from "../../features/events/design-fixtures/venue-record";
import { buildVenue,venueRecordView } from "../../features/events/journey/venue-core";

test("record map derives each person's tables per round, deduplicates tablemates and counts network facts",async()=>{
 const data=(await venueRecordService().venue("actor:me",VENUE_RECORD_EVENT_ID))!;
 const vm=venueRecordVM(data,null,"ja");
 assert.equal(vm.counts.met,new Set(data.rounds!.flatMap(r=>r.tablemates.map(p=>p.attendeeId))).size);
 assert.equal(vm.counts.known,data.attendees.filter(p=>p.contactId||p.relation==="known"||p.relation==="exchanged").length);
 assert.equal(vm.counts.wanted,vm.wanted.filter(p=>p.known).length);
 for(const r of vm.rounds)for(const p of r.people){assert.ok(p.tables.some(tb=>tb.round===r.round&&tb.table===r.table));assert.match(nsText(recordPlace(vm,p)!,"ja"),/同席/);}
 assert.equal(vm.cover,null);assert.equal(vm.venue,"");
 assert.equal(vm.acquaintances.length,0,"unknown attendance must not be presented as confirmed attendance");
});
test("attendee checkedIn survives the slim record projection; live responses do not invent it",()=>{
 const person={participantId:"p",displayName:"Person",company:null,role:null,experienceHighlight:"public quote",needs:[],offers:[],topics:[],checkedIn:true};
 const input={registered:true,event:{eventId:"e",title:"Event",startsAt:"2026-12-01T09:00:00Z",endsAt:"2026-12-01T12:00:00Z"},now:new Date("2026-12-03T00:00:00Z"),workspace:{checkIn:null,checkInAvailable:false,configuration:{eventStartsAt:"2026-12-01T09:00:00Z",eventEndsAt:"2026-12-01T12:00:00Z",roundOneStartsAt:null,roundTwoStartsAt:null},contactRequests:[],directory:[person],me:{...person,participantId:"me",displayName:"Me"},recommendations:{recommendations:[{targetParticipantId:"p",reasons:["Recommendation from the event"],icebreakers:[],score:1}]},roundOneTable:null,roundTwoTable:null},myContacts:[],wantedParticipantIds:new Set<string>(),agenda:[]};
 const result=buildVenue(input);assert.equal((venueRecordView(result).attendees[0] as unknown as {checkedIn:boolean}).checkedIn,true);
 assert.equal(result.attendees[0]!.why,"public quote");assert.equal(result.recommendations[0]!.why,"Recommendation from the event");
 const live=buildVenue({...input,now:new Date("2026-12-01T10:00:00Z")});assert.equal("checkedIn" in live.attendees[0]!,false);
});

test("SQL record counts and per-round seats survive a partial display context",async()=>{
 const source=(await venueRecordService().venue("actor:me",VENUE_RECORD_EVENT_ID))!;
 const person=source.attendees[0]!;
 const publicPerson={...person,checkedIn:true,tables:[{round:1,table:"A"},{round:2,table:"C"}],shared:true,recommended:true,addedHere:true};
 const data={...source,attendees:[person],recordRoster:{people:[],context:[publicPerson],total:231,attendeeTotal:231,offset:0,nextCursor:"10",counts:{met:17,known:29,wanted:3,wantedTotal:7},tableCounts:[{round:1,table:"B",count:12}]}};
 const vm=venueRecordVM(data,null,"ja");assert.equal(vm.total,source.attendeeTotal);
 assert.deepEqual(vm.counts,{met:17,known:29,wanted:3,wantedTotal:7});assert.deepEqual(vm.people[0]?.tables,publicPerson.tables);
 assert.equal(vm.people[0]?.checkedIn,true);assert.equal(vm.people[0]?.addedHere,false,"a reopened persisted contact uses the known status; added feedback is session-local");
});
