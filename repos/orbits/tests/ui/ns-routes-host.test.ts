import assert from "node:assert/strict";
import test from "node:test";
import { nsEnabledPages, nsKeepsOld, nsPageFor } from "../../app/(app)/app/orbit-ns/ns-routes";
import { hcVM } from "../../app/(app)/app/orbit-ns/host/center/center-live";
import { hostConsoleVM } from "../../app/(app)/app/orbit-ns/host/console/console-live";
import { nsText } from "../../app/(app)/app/orbit-ns/ns-text";
import type { HostCenterResponse } from "../../shared/contract/host-events";
import type { HostOverviewResponse } from "../../shared/contract/host-console";

test("host H1 keeps unfinished tabs, cohosts and explicit legacy navigation in their existing shell",()=>{
 const enabled=nsEnabledPages({ORBIT_NS:"hostOps,hostCenter",ORBIT_REDESIGN_MOCK:"ns-hostOps,ns-hostCenter",NODE_ENV:"development"});
 assert.equal(nsPageFor("/app/events/e/operations",enabled,new URLSearchParams("tab=overview")),"hostOps");
 for(const query of ["tab=matching","tab=people","tab=setup","tab=report","drawer=cohosts","legacy=1"]) {
  assert.equal(nsKeepsOld("hostOps",new URLSearchParams(query)),true);
  assert.equal(nsPageFor("/app/events/e/operations",enabled,new URLSearchParams(query)),null);
 }
 // 12-02：H1–H4 进 NS_LIVE_READY（用户「没有真实用户，可以先开」）：生产里开关打开即生效，示例数据仍关。
 assert.ok(nsEnabledPages({ORBIT_NS:"hostOps,hostCenter",NODE_ENV:"production",ORBIT_REDESIGN_MOCK:"all"}).includes("hostOps"));
});

test("host center next-event date resolves the nested date in all three languages",()=>{
 const row={eventId:"e",title:"Event",status:"upcoming",startsAt:"2026-12-06T09:30:00Z",venue:"Venue",applied:4,capacity:10,note:{kind:"none"},action:"open_console"};
 const data={filterCounts:{all:1,upcoming:1,live:0,ended:0,inactive:0},summary:{eventCount:1,activeCount:1,appliedThisMonth:4},events:[row],todo:[],page:1,pageCount:1} as unknown as HostCenterResponse;
 const vm=hcVM(data,data.events,null,Date.parse("2026-12-01T00:00:00Z"),{filter:"all",q:"",newestFirst:false});
 for(const lang of ["ja","zh","en"] as const){const text=nsText(vm.nextM!.line,lang);assert.ok(text.includes("12/6"));assert.ok(!text.includes("undefined"));assert.ok(text.includes("5"));}
});

test("host overview uses server counts and leaves unavailable summaries absent",()=>{
 const data={event:{eventId:"e",title:"Event",status:"upcoming",startsAt:"2026-12-06T09:30:00Z",venueName:"Venue",cohostCount:0},applied:12,capacity:20,matchable:9,checkedIn:0,trend:[0,0,0,0,0,0,2,1,2,0,0,1,3,3],trendStartDate:"2026-11-17",currentStep:"generation",completedSteps:["registration"],todos:[{kind:"profile_incomplete",count:3}],matching:{state:"none"}} as unknown as HostOverviewResponse;
 const vm=hostConsoleVM(data,Date.parse("2026-12-01T00:00:00Z"));
 assert.equal(vm.head.numbers[0].value,"12");assert.equal(vm.actions[1].count,9);assert.equal(vm.actions[1].total,12);
 assert.equal(vm.trend?.week,10);assert.equal(vm.trend?.previous,2);assert.equal(vm.mix,null);assert.deepEqual(vm.absent,[]);assert.equal(vm.link,null);
});
