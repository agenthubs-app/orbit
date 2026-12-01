import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { nsEnabledPages, nsPageFor } from "../../app/(app)/app/orbit-ns/ns-routes";
import { EVENT_AREA_ONLINE, EVENT_PRICE_FREE } from "../../shared/compute/event-score-input";
import { importedDraft } from "../../app/(app)/app/orbit-ns/host/form/form-vm";
import { nsHostFormDesignFixture } from "../../shared/mock/ns-design/host-form";

test("H2 routes remain isolated behind their fixture gates and retain legacy rendering", () => {
 const enabled = nsEnabledPages({NODE_ENV:"development",ORBIT_NS:"hostNew,hostEdit,hostProfiles",ORBIT_REDESIGN_MOCK:"ns-hostNew,ns-hostEdit,ns-hostProfiles"});
 for (const [path,key] of [["/app/events/center/new","hostNew"],["/app/events/private%2Fid/edit","hostEdit"],["/app/events/center/profiles","hostProfiles"],["/app/events/center/profiles/one","hostProfiles"]]) assert.equal(nsPageFor(path,enabled),key);
 const prod=nsEnabledPages({NODE_ENV:"production",ORBIT_NS:"hostNew,hostEdit,hostProfiles",ORBIT_REDESIGN_MOCK:"all"});
 // 12-02：H2 进 NS_LIVE_READY，生产开关打开即生效。
 assert.deepEqual(prod,["hostNew","hostEdit","hostProfiles"].filter((k)=>prod.includes(k as never)));
 assert.equal(prod.length,3);
 for(const path of ["center/new","[id]/edit","center/profiles","center/profiles/[id]"]) {
  const source=readFileSync(`app/(app)/app/events/${path}/page.tsx`,"utf8");
  assert.ok(source.indexOf('if (!session?.user?.id)') < source.indexOf('nsEnabledPages().includes('));
  assert.match(source,/return <Host(?:EventForm|Profiles)/);
  assert.match(source,/if \(!nsDesignFixtureOn\(/);
  assert.match(source,/await import\(/);
 }
});
test("announcement import never invents missing time, description, cover, fee or contact facts", () => {
 const before=nsHostFormDesignFixture("blank").draft;
 const mapped=importedDraft({...before,description:"Written by host",wechatId:"host-id",feeAmount:"4000",feeKind:"pay_at_door"},{title:"Imported",startsAt:"2026-12-06T09:30:00Z",venue:"Venue",price:"unreadable"});
 assert.equal(mapped.draft.date,"2026-12-06"); assert.equal(mapped.draft.start,"18:30"); assert.equal(mapped.draft.end,"");
 assert.equal(mapped.draft.description,"Written by host"); assert.equal(mapped.draft.wechatId,"host-id");
 assert.equal(mapped.draft.feeKind,"pay_at_door");assert.equal(mapped.draft.feeAmount,"4000");
 assert.ok(!mapped.fields.includes("end"));assert.ok(!mapped.fields.includes("description"));assert.ok(!mapped.fields.includes("feeKind"));
 assert.equal(before.title,"");assert.equal(before.end,"21:30");
});
test("announcement agenda accepts only returned rows and normalizes ISO times in Tokyo",()=>{
 const before=nsHostFormDesignFixture("blank").draft;
 const mapped=importedDraft(before,{agenda:[{at:"2026-12-06T10:20:00Z",title:"Talk",detail:"Host note"}],price:"2000"});
 assert.deepEqual(mapped.draft.agenda,[{at:"19:20",title:"Talk",detail:"Host note"}]);
 assert.equal(mapped.draft.feeKind,"amount");assert.equal(mapped.draft.feeAmount,"2000");
});

test("announcement import follows canonical free/online facts rather than translated literals",()=>{
 const mapped=importedDraft(nsHostFormDesignFixture("read").draft,{price:EVENT_PRICE_FREE,area:EVENT_AREA_ONLINE});
 assert.equal(mapped.draft.feeKind,"free");assert.equal(mapped.draft.feeAmount,"");assert.equal(mapped.draft.online,true);
});
