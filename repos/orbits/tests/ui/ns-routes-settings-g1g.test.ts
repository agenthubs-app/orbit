import assert from "node:assert/strict";
import test from "node:test";
import { nsDesignFixtureOn, nsEnabledPages, nsPageFor } from "../../app/(app)/app/orbit-ns/ns-routes";

test("G1g exports / meeting are live in production (12-02 用户开关)",()=>{
 const env={NODE_ENV:"production",ORBIT_NS:"all",ORBIT_REDESIGN_MOCK:"all"};
 const enabled=nsEnabledPages(env);
 assert.equal(enabled.includes("settingsExports"),true);
 assert.equal(enabled.includes("settingsMeeting"),true);
 assert.equal(nsDesignFixtureOn("settingsMeeting",env),false);
 assert.equal(nsPageFor("/app/settings/help",enabled),"settingsHelp");
 assert.equal(nsPageFor("/app/settings/meeting/a",enabled),"settingsMeeting");
});
test("G1g individual fixture keys and opt-out preserve route boundaries",()=>{
 const enabled=nsEnabledPages({NODE_ENV:"development",ORBIT_NS:"all",ORBIT_REDESIGN_MOCK:"ns-settingsExports,ns-settingsMeeting"});
 assert.equal(nsPageFor("/app/settings/exports",enabled),"settingsExports");
 assert.equal(nsPageFor("/app/settings/meeting/a",enabled),"settingsMeeting");
 assert.equal(nsPageFor("/app/settings/meeting/a/more",enabled),null);
 assert.equal(nsPageFor("/app/settings/help",nsEnabledPages({ORBIT_NS:""})),null);
});
