import assert from "node:assert/strict";
import test from "node:test";
import { reportVM } from "../../app/(app)/app/orbit-ns/host/report/report-live";
import { cohostsVM } from "../../app/(app)/app/orbit-ns/host/cohosts/cohosts-live";
import { nsEnabledPages,nsPageFor,nsDesignFixtureOn } from "../../app/(app)/app/orbit-ns/ns-routes";
import type { HostReportResponse } from "../../shared/contract/host-console";
import type { HostCohostsResponse } from "../../shared/contract/host-cohosts";
import type { HostConsoleVM } from "../../app/(app)/app/orbit-ns/host/console/console-vm";
const consoleVM={head:{title:"Event",when:"",numbers:[]}} as unknown as HostConsoleVM;
test("H5 fixture route and shell select report and cohosts and are live in production (12-02 用户开关)",()=>{
 const enabled=nsEnabledPages({NODE_ENV:"development",ORBIT_NS:"all",ORBIT_REDESIGN_MOCK:"ns-hostOps,ns-hostReport,ns-hostCohosts"}),path="/app/events/e/operations";
 for(const q of ["tab=report","tab=report&view=mine","tab=report&view=me"])assert.equal(nsPageFor(path,enabled,new URLSearchParams(q)),"hostReport");
 for(const q of ["drawer=cohosts","tab=report&drawer=cohosts"])assert.equal(nsPageFor(path,enabled,new URLSearchParams(q)),"hostCohosts");
 for(const q of ["tab=report&legacy=1","drawer=cohosts&legacy=1","tab=report&drawer=other","tab=people&drawer=cohosts"])assert.equal(nsPageFor(path,enabled,new URLSearchParams(q)),null);
 for(const env of [{NODE_ENV:"production",ORBIT_NS:"all",ORBIT_REDESIGN_MOCK:"all"},{NODE_ENV:"development",ORBIT_NS:"all"}]){
  assert.ok(nsEnabledPages(env).includes("hostReport"));assert.ok(nsEnabledPages(env).includes("hostCohosts"));
 }
});
test("H5 report retains privacy suppression and does not infer counts from percentages",()=>{
 const data={view:"all",mine:null,all:{state:"after",trend:[],trendLabels:[],applied:10,checkedIn:null,checkInRate:null,exchanges:null,exchangesPerPerson:null,exchangeRate:null,tables:[{round:1,exchanges:null},{round:2,exchanges:9}],funnel:{exchanged:null,drafted:null,followed:null,meetings:null},standing:[{label:"Role",percent:null},{label:"Role2",percent:60}],suppressedBelow:5}} as unknown as HostReportResponse;
 // N6 reads real report records: suppressed aggregates remain null, not sample data.
 const vm=reportVM(data,consoleVM);assert.equal(vm.checkInRate,null);assert.equal(vm.checkedIn,null);assert.equal(vm.absent,null);assert.deepEqual(vm.tables,[null]);assert.deepEqual(vm.funnel,[null,null,null,null]);assert.equal(vm.standing[0].value,null);assert.equal(vm.standing[1].value,60);assert.equal(vm.standing[1].unit,"%");assert.equal(vm.suppressedBelow,5);assert.equal(vm.sample,false);
});
test("H5 mine uses the current personal response and leaves unsupported no-plan facts absent",()=>{
 const data={view:"mine",all:null,mine:{met:9,exchanged:9,followed:4,followTotal:9,contributionLabel:null,unfollowed:[{name:"Person",initial:"P",org:null,role:null,table:null,contactId:null}],daysSinceExchange:null}} as unknown as HostReportResponse;
 const vm=reportVM(data,consoleVM);assert.equal(vm.state,"mine");assert.equal(vm.noPlan,true);assert.deepEqual(vm.contributions,[]);assert.equal(vm.followed,4);assert.equal(vm.total,9);assert.equal(vm.people[0].contactId,null);assert.equal(vm.days,null);
 const withPlan=reportVM({...data,mine:{...data.mine!,contributionLabel:"My goal",contributionHave:2,contributionTarget:7,contributionGoal:"Investors",contributionDetail:null}},consoleVM);assert.equal(withPlan.noPlan,false);assert.equal(withPlan.contributions.length,1);
});
test("H5 co-hosts preserves management permission, owner status and mutation revision",()=>{
 const data={canManage:false,members:[{actorId:"owner",name:"Owner",initial:"O",role:"owner",revision:8,isMe:true}],history:[],invites:[{inviteId:"not-a-direct-add"}]} as unknown as HostCohostsResponse;
 const vm=cohostsVM(data,consoleVM);assert.equal(vm.canManage,false);assert.equal(vm.members[0].role,"owner");assert.equal(vm.members[0].revision,8);assert.equal(vm.members[0].self,true);assert.equal(vm.found,null);assert.equal(vm.notFound,false);assert.equal(vm.target,"");
});
test("H5 fixtures cover four reports and both account lookup states",async()=>{
 if(!nsDesignFixtureOn("hostReport",{NODE_ENV:"development",ORBIT_REDESIGN_MOCK:"ns-hostReport"}))return;
 const {nsHostReportDesignFixture}=await import("../../shared/mock/ns-design/host-report");
 const {nsHostCohostsDesignFixture}=await import("../../shared/mock/ns-design/host-cohosts");
 assert.equal(nsHostReportDesignFixture("before").state,"before");assert.equal(nsHostReportDesignFixture("all").state,"all");assert.equal(nsHostReportDesignFixture("me").people.length,5);assert.equal(nsHostReportDesignFixture("meNP").contributions.length,3);assert.equal(nsHostReportDesignFixture("meNP").noPlan,true);
 assert.equal(nsHostCohostsDesignFixture("found").found?.name,"山田 健太");assert.equal(nsHostCohostsDesignFixture("not-found").found,null);assert.equal(nsHostCohostsDesignFixture("not-found").notFound,true);
});

test("H5 before-event chart uses the report's latest fourteen dated daily values",()=>{
 const data={event:{status:"upcoming",startsAt:"2026-12-06T09:30:00Z"},view:"all",mine:null,all:{state:"before",trend:Array.from({length:21},(_,i)=>i+1),trendStartDate:"2026-11-01",trendLabels:[],applied:48,checkedIn:null,tables:[],funnel:{},standing:[],suppressedBelow:5}} as unknown as HostReportResponse;
 const frame={...consoleVM,progress:{steps:[{label:"Registration",time:"Published",state:"done",flex:3}]}} as unknown as HostConsoleVM;
 const vm=reportVM(data,frame);assert.equal(vm.state,"before");assert.equal(vm.console.trend!.values.length,14);assert.equal(vm.console.trend!.from,"11/8");assert.equal(vm.console.trend!.to,"11/21");assert.equal(vm.console.trend!.week,126);assert.equal(vm.console.trend!.previous,77);assert.equal(vm.console.progress.steps.length,3);
});
test("H5 historical invitations remain invitations rather than being reported as direct additions",()=>{
 const data={canManage:true,members:[],history:[{at:"2026-11-20T01:00:00Z",subjectName:"Person",action:"invited",role:"check_in",reason:"",byName:"Owner"}],invites:[]} as unknown as HostCohostsResponse;
 const vm=cohostsVM(data,consoleVM);assert.ok("t" in (vm.history[0].title as object));
 const title=vm.history[0].title as {t:{en:string}};assert.ok(title.t.en.startsWith("Invited"));assert.equal(vm.members.length,0);
});
