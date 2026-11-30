import assert from "node:assert/strict";
import test from "node:test";
import { nsEnabledPages, nsKeepsOld, nsPageFor } from "../../app/(app)/app/orbit-ns/ns-routes";

test("G1c plan opt-in accepts live data and preserves the legacy design route", () => {
  const enabled = nsEnabledPages({ NODE_ENV: "production", ORBIT_NS: "settingsPlan" });
  assert.equal(nsPageFor("/app/settings/plan", enabled), "settingsPlan");
  assert.equal(nsPageFor("/app/settings/plan", enabled, new URLSearchParams("design=free")), null);
  assert.equal(nsPageFor("/app/settings/plan", nsEnabledPages({ ORBIT_NS: "" })), null);
});

test("G1c notification failure is fixture-only; normal notifications and pending prefs retain the legacy shell", () => {
  const live = nsEnabledPages({ NODE_ENV: "production", ORBIT_NS: "all", ORBIT_REDESIGN_MOCK: "all" });
  for (const key of ["settingsSchedule", "settingsAppearance", "settingsNotifications"] as const) assert.equal(live.includes(key), false);
  const enabled = nsEnabledPages({ NODE_ENV: "development", ORBIT_NS: "settingsNotifications", ORBIT_REDESIGN_MOCK: "ns-settingsNotifications" });
  assert.equal(nsPageFor("/app/settings/notifications", enabled, new URLSearchParams()), null);
  assert.equal(nsPageFor("/app/settings/notifications", enabled, new URLSearchParams("nsfx=fail")), "settingsNotifications");
  assert.equal(nsKeepsOld("settingsNotifications", new URLSearchParams("nsfx=free")), true);
});
