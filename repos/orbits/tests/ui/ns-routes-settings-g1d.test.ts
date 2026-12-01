import assert from "node:assert/strict";
import test from "node:test";
import { nsEnabledPages, nsPageFor } from "../../app/(app)/app/orbit-ns/ns-routes";

test("G1e opens real iOrbit settings only behind its live-ready flag", () => {
 const live=nsEnabledPages({NODE_ENV:"production",ORBIT_NS:"all",ORBIT_REDESIGN_MOCK:"all"});
 assert.equal(nsPageFor("/app/settings/iorbit",live),"settingsIorbit");
 const fixture=nsEnabledPages({NODE_ENV:"development",ORBIT_NS:"all",ORBIT_REDESIGN_MOCK:"ns-settingsIorbit"});
 assert.equal(nsPageFor("/app/settings/iorbit",fixture),"settingsIorbit");
});
test("G1d task list and creation use the new shell while existing task detail retains its shell",()=>{
 const live=nsEnabledPages({NODE_ENV:"production",ORBIT_NS:"all"});
 assert.equal(nsPageFor("/app/settings/tasks",live),"settingsTaskList");
 assert.equal(nsPageFor("/app/settings/tasks/new",live),"settingsTaskCreate");
 assert.equal(nsPageFor("/app/settings/tasks/existing-id",live),null);
 const fixture=nsEnabledPages({NODE_ENV:"development",ORBIT_NS:"all",ORBIT_REDESIGN_MOCK:"ns-settingsTasks"});
 assert.equal(nsPageFor("/app/settings/tasks/existing-id",fixture,new URLSearchParams()),null);
});
test("G1d preferences and integrations remain opt-in and read real data in production",()=>{
 const live=nsEnabledPages({NODE_ENV:"production",ORBIT_NS:"all"});
 for(const path of ["integrations","agent-connections","notifications","appearance","schedule"]){
  assert.ok(nsPageFor(`/app/settings/${path}`,live));
  assert.equal(nsPageFor(`/app/settings/${path}`,nsEnabledPages({NODE_ENV:"production",ORBIT_NS:""})),null);
 }
});
