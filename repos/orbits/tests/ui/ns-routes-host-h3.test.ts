import assert from "node:assert/strict";
import test from "node:test";
import { matchingVM } from "../../app/(app)/app/orbit-ns/host/matching/matching-live";
import { peopleVM, personVM } from "../../app/(app)/app/orbit-ns/host/people/people-live";
import { nsText } from "../../app/(app)/app/orbit-ns/ns-text";
import type { HostMatchingResponse, HostPeopleResponse, HostPersonResponse } from "../../shared/contract/host-console";
import { nsDesignFixtureOn, nsEnabledPages, nsPageFor } from "../../app/(app)/app/orbit-ns/ns-routes";
const head={title:"Event",when:"",cover:null,status:"Published",tone:"goal",numbers:[]};

test("H3 route and shell agree on both tabs while preserving legacy fallbacks",()=>{
 const enabled=nsEnabledPages({NODE_ENV:"development",ORBIT_NS:"all",ORBIT_REDESIGN_MOCK:"ns-hostOps,ns-hostMatching,ns-hostPeople"});
 const path="/app/events/e/operations";
 assert.equal(nsPageFor(path,enabled,new URLSearchParams("tab=matching")),"hostMatching");
 assert.equal(nsPageFor(path,enabled,new URLSearchParams("tab=people")),"hostPeople");
 assert.equal(nsPageFor(path,enabled,new URLSearchParams("tab=overview")),"hostOps");
 for(const query of ["tab=matching&legacy=", "tab=people&drawer="])
  assert.equal(nsPageFor(path,enabled,new URLSearchParams(query)),null);
 assert.equal(nsPageFor(path,enabled,new URLSearchParams("tab=report")),"hostReport"); // 12-02 用户开关：H5 报告进 NS_LIVE_READY
 // 12-02：hostSetup（H4）进 NS_LIVE_READY 后，ORBIT_NS=all 时 申込設定 页签由它接手。
 assert.equal(nsPageFor(path,enabled,new URLSearchParams("tab=setup")),"hostSetup");
 for(const key of ["hostMatching","hostPeople"]){
  assert.ok(nsEnabledPages({NODE_ENV:"production",ORBIT_NS:"all",ORBIT_REDESIGN_MOCK:"all"}).includes(key as "hostMatching"|"hostPeople")); // 12-02：H3 进 NS_LIVE_READY
  assert.ok(nsEnabledPages({NODE_ENV:"development",ORBIT_NS:"all"}).includes(key as "hostMatching"|"hostPeople"));
 }
});

test("H3 matching permissions and generation threshold come from the current response",()=>{
 const data={event:{eventId:"e",capacity:60,startsAt:"2026-12-06T09:30:00Z",cohostCount:1,capabilities:["generation.run","generation.publish"]},state:"none",conditions:{tableSize:8,roundCount:2,separateCompanies:true,avoidPreviousTablemates:true,investorPerTable:false},round:1,rounds:[],tables:[],unplaced:[],applied:5,profileComplete:4,minimumApplied:6,generationsUsed:0,generationsLimit:3,tableCount:0,tableSizeMin:8,tableSizeMax:8,generationId:null,overridesVersion:4} as unknown as HostMatchingResponse;
 let vm=matchingVM(data,head);assert.equal(vm.canGenerate,false);assert.equal(vm.incomplete,1);assert.equal(vm.newcomers,null);
 vm=matchingVM({...data,applied:6},head);assert.equal(vm.canGenerate,true);
 const published=matchingVM({...data,applied:6,state:"published",generationId:"g"},head);assert.equal(published.canGenerate,false);assert.equal(published.canMove,false);assert.equal(published.canPublish,false);
 assert.equal(matchingVM({...data,applied:6,generationsUsed:3},head).canGenerate,false);
 assert.equal(matchingVM({...data,event:{...data.event,capabilities:[]},applied:6},head).canGenerate,false);
});
test("H3 people does not invent submission dates or a check-in bucket",()=>{
 const data={event:{eventId:"e",participationCode:null},bucket:"approved",counts:{approved:2,rejected:0,waitlisted:0,pending:0},capacity:10,remaining:8,questionCount:2,applyPath:null,more:0,nextCursor:null,rows:[{actorId:"p",initial:"P",name:"Person",org:null,role:null,answer:null,profileScore:75,profileIncomplete:true,attendCount:0,applicationVersion:8}]} as unknown as HostPeopleResponse;
 const vm=peopleVM(data,head);assert.equal(vm.checkedIn,null);assert.equal(vm.latestDate,null);assert.equal(vm.cancelled,null);assert.equal(vm.rows[0].date,null);assert.equal(vm.rows[0].version,8);assert.equal(vm.link,null);
});
test("H3 participant details never map rejection to cancellation",()=>{
 const data={actorId:"p",initial:"P",name:"Person",org:null,role:null,status:"approved",hostAnswers:[],profile:[],matching:{published:false,tables:[],recommendations:[]}} as unknown as HostPersonResponse;
 const vm=personVM(data,"12/6 17:30");assert.equal(vm.canCancel,false);assert.equal(vm.score,null);assert.equal(vm.tables.length,0);assert.ok(nsText(vm.matching!,"en").includes("12/6 17:30"));
});
test("H3 fixture states cover all seven matching and five participant boards",async()=>{
 assert.equal(nsDesignFixtureOn("hostOps",{NODE_ENV:"development",ORBIT_REDESIGN_MOCK:"ns-hostOps"}),true);
 if(!nsDesignFixtureOn("hostOps",{NODE_ENV:"development",ORBIT_REDESIGN_MOCK:"ns-hostOps"}))return;
 const {nsHostMatchingDesignFixture}=await import("../../shared/mock/ns-design/host-matching");
 const {nsHostPeopleDesignFixture}=await import("../../shared/mock/ns-design/host-people");
 for(const name of ["empty","gen","draft","move","publish","pub","seat"]){const vm=nsHostMatchingDesignFixture(name);assert.equal(vm.fixture,true);assert.equal(vm.rounds.length,2);}
 for(const name of ["empty","few","menu","detail","cancel"]){const vm=nsHostPeopleDesignFixture(name);assert.equal(vm.fixture,true);assert.ok(vm.person);}
});
