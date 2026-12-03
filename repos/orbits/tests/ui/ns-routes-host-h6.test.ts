import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import type { OrganizerPublicResponse } from "../../shared/contract/organizer-profile";
import { nsDesignFixtureOn, nsEnabledPages, nsPageFor } from "../../app/(app)/app/orbit-ns/ns-routes";
import { buildOrgPublicVM, nsOrgPastLine, orgAuthHref, orgReturnPath } from "../../app/(app)/app/orbit-ns/host/public/public-vm";
import { nsText } from "../../app/(app)/app/orbit-ns/ns-text";

// Public response has no cover URL. A missing fact must remain missing in the UI model.
const response: OrganizerPublicResponse = {
 organizerKey:"host-1", profile:{profileId:"profile-1",slug:"host-one",displayName:"Host One",emoji:null,bio:"  ",visibility:"public",eventCount:3,updatedAt:"2026-12-01T00:00:00Z"},
 stats:{eventsHeld:2,attendeesTotal:8,followers:3}, following:null,
 upcoming:[{eventId:"event/one",title:"Event One",emoji:null,startsAt:"2026-12-06T09:30:00Z",venue:null,feeKind:"amount",feeAmountYen:null,remainingSeats:null,registrationOpen:true,href:"/e/one"}],
 past:[{eventId:"past/one",title:"Past One",emoji:null,startsAt:"2026-06-21T09:30:00Z",attended:8}],pastTotal:1,
};

test("H6 past-event lines interpolate a localized date and attendee count",()=>{
 const line=nsOrgPastLine(6,21,6,41);
 assert.equal(nsText(line,"ja"),"6/21（土） · 参加 41名");
 assert.equal(nsText(line,"zh"),"6/21（周六） · 41 人参加");
 assert.equal(nsText(line,"en"),"6/21 (Sat) · 41 attended");
});

test("H6 public mapper preserves API counts and leaves unavailable cover, fee, bio and seat facts empty",()=>{
 const vm=buildOrgPublicVM(response),event=vm.upcoming[0]!;
 assert.deepEqual(vm.stats,{held:2,attendees:8,followers:3});
 assert.equal(vm.seed,"user:host-1");assert.equal(vm.following,false);assert.equal(vm.bio,null);
 assert.equal(event.cover,null);assert.equal(event.seat,null);assert.equal(event.venue,null);
 assert.equal(nsText(event.fee,"ja"),"参加費あり");
 assert.equal(nsText(event.when!,"ja"),"12/6（日）18:30");
 assert.equal(vm.past[0]!.cover,null);assert.equal(vm.past[0]!.href,"/app/events/past%2Fone");
 assert.equal(nsText(vm.past[0]!.line!,"ja"),"6/21（日） · 参加 8名");
});

test("H6 authentication preserves the supported organizer return path and one-shot follow intent",()=>{
 assert.equal(orgReturnPath("host-one",true),"/app/o/host-one?follow=1");
 assert.equal(orgReturnPath("host-one",false),"/app/o/host-one");
 for(const kind of ["login","signup"] as const){
  const url=new URL(orgAuthHref(kind,"host-one"),"https://orbit.test");
  assert.equal(url.pathname,`/app/account/${kind}`);assert.equal(url.searchParams.get("next"),"/app/o/host-one?follow=1");
 }
});

test("H6 is a public route with opt-in rendering, dynamic development-only fixtures and a legacy fallback",()=>{
 const env={NODE_ENV:"development",ORBIT_NS:"organizerPublic",ORBIT_REDESIGN_MOCK:"ns-organizerPublic"};
 assert.equal(nsPageFor("/o/host-one",nsEnabledPages(env)),"organizerPublic");
 assert.equal(nsPageFor("/app/events/center",nsEnabledPages(env)),null);
 assert.equal(nsPageFor("/o/host-one",nsEnabledPages({...env,ORBIT_NS:""})),null);
 assert.equal(nsDesignFixtureOn("organizerPublic",{...env,NODE_ENV:"production"}),false);
 const route=readFileSync("app/o/[slug]/page.tsx","utf8");
 assert.match(route,/if \(nsDesignFixtureOn\(NS_KEY\)\)/);assert.match(route,/await import\(".*shared\/mock\/ns-design\/host-public"\)/);
 assert.match(route,/return <OrganizerPublic data=/);assert.match(route,/return <OrganizerPublicMissing/);
 const metadata=route.slice(route.indexOf("export async function generateMetadata"),route.indexOf("export default async function"));
 assert.ok(metadata.indexOf("nsDesignFixtureOn(NS_KEY)")<metadata.indexOf("await load(slug)"));
});
