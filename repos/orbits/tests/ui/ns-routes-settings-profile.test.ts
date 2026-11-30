import assert from "node:assert/strict";
import test from "node:test";
import { nsDesignFixtureOn, nsEnabledPages, nsKeepsOld, nsPageFor } from "../../app/(app)/app/orbit-ns/ns-routes";

test("G1a settings/profile read pages are live-ready (real data + field sources); edit / design links keep the old page", () => {
  const live = nsEnabledPages({ NODE_ENV: "production", ORBIT_NS: "settings,profile" });
  assert.equal(live.includes("profile"), true);
  assert.equal(live.includes("settings"), true);
  assert.deepEqual(nsEnabledPages({ NODE_ENV: "production" }), []);
  assert.equal(nsDesignFixtureOn("profile", { NODE_ENV: "production", ORBIT_REDESIGN_MOCK: "ns-profile" }), false);
  const fixtures = nsEnabledPages({ NODE_ENV: "development", ORBIT_NS: "settings,profile", ORBIT_REDESIGN_MOCK: "ns-settings,ns-profile" });
  assert.equal(nsPageFor("/app/settings", fixtures), "settings");
  assert.equal(nsPageFor("/app/profile", fixtures), "profile");
  for (const query of ["edit=1", "design=50"]) {
    assert.equal(nsKeepsOld("profile", new URLSearchParams(query)), true);
    assert.equal(nsPageFor("/app/profile", fixtures, new URLSearchParams(query)), null);
  }
});
