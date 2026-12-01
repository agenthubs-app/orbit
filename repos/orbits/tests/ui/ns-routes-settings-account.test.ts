import assert from "node:assert/strict";
import test from "node:test";
import { nsDesignFixtureOn, nsEnabledPages, nsPageFor } from "../../app/(app)/app/orbit-ns/ns-routes";

const keys = ["settingsAccount", "settingsDelete", "settingsPending", "settingsDeleted", "settingsProfileEditor"] as const;
test("G1f account rights routes are live-ready; profile editor remains fixture-only", () => {
  const env = { NODE_ENV: "production", ORBIT_NS: "all", ORBIT_REDESIGN_MOCK: keys.map(k => `ns-${k}`).join(",") };
  for (const key of keys) {
    assert.equal(nsEnabledPages(env).includes(key), key !== "settingsProfileEditor");
    assert.equal(nsDesignFixtureOn(key, env), false);
  }
});
test("G1b fixture editor and account result routes match their existing URLs", () => {
  const enabled = nsEnabledPages({ NODE_ENV: "development", ORBIT_NS: "all", ORBIT_REDESIGN_MOCK: keys.map(k => `ns-${k}`).join(",") });
  for (const [url, key] of [["/app/settings/account","settingsAccount"],["/app/settings/account/delete","settingsDelete"],["/app/account/pending","settingsPending"],["/app/account/deleted","settingsDeleted"]]) assert.equal(nsPageFor(url,enabled),key);
  assert.equal(nsPageFor("/app/profile",enabled,new URLSearchParams("edit=1&nsfx=edit")),"settingsProfileEditor");
  assert.equal(nsPageFor("/app/profile",["settingsProfileEditor"],new URLSearchParams("edit=1")),null);
  assert.equal(nsPageFor("/app/profile",["settingsProfileEditor"],new URLSearchParams("edit=1&nsfx=edit&design=50")),null);
});
