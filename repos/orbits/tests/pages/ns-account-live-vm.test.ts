import assert from "node:assert/strict";
import test from "node:test";
import { nsAccountLiveVM } from "../../app/(app)/app/orbit-ns/settings/account/account-live";
import { nsText } from "../../app/(app)/app/orbit-ns/ns-text";
import { accountDeletionSummarySchema } from "../../shared/api-schema/account-deletion-summary";

test("live account rows use real counts/providers and localize dates and voice qualifiers", () => {
  const summary = accountDeletionSummarySchema.parse({ contacts:{count:12,withCardImages:2}, memos:{count:4,voice:0},
    plans:{goals:3,progressLogs:6,tasks:8}, connections:["microsoft"], events:{attended:9,hosted:1},
    hostBlockers:[{eventId:"event",title:"Live event",startsAt:"2026-12-18T10:00:00Z",registered:7}] });
  const deletion = { requestedAt:"2026-12-01T00:00:00Z",purgeAfter:"2026-12-31T00:00:00Z",status:"pending" as const };
  const answer = {summary,deletion,profile:null,method:"google" as const};
  const me = {name:"Real name",email:"real@example.test",seed:"user:real",tier:"" as const};
  for(const language of ["ja","zh","en"] as const){
    const vm=nsAccountLiveVM(answer,me,language,new Date("2026-12-11T00:00:00Z"));
    assert.equal(vm.daysLeft,20);assert.ok(vm.progressPercent!>33&&vm.progressPercent!<34);
    assert.match(nsText(vm.rows[0].sub,language),/12/);assert.match(nsText(vm.rows[2].sub,language),/8/);
    assert.match(nsText(vm.rows[3].sub,language),/Microsoft/);assert.ok(!nsText(vm.rows[3].sub,language).includes("Gmail"));
    assert.equal(nsText(vm.rows[1].sub,language).includes(" · "),false);
    assert.match(nsText(vm.host.sub,language),/7/);assert.equal(vm.host.name,"Live event");
    if(language==="en")assert.match(vm.purgeOn,/December/);
  }
  summary.memos.voice=2;
  assert.match(nsText(nsAccountLiveVM(answer,me,"en").rows[1].sub,"en"),/including 2 voice memos/);
});
