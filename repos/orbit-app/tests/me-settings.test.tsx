import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
test("R18a OS permission action requests only undetermined and opens Settings after denial", async () => {
  const module = await import("./fixtures/legacy-me/permission-action").catch(() => null); assert.ok(module);
  const calls: string[] = [];
  const adapter = { request: async () => { calls.push("request"); }, openSettings: async () => { calls.push("settings"); } };
  await module.actOnPermission("undetermined", adapter); await module.actOnPermission("denied", adapter); await module.actOnPermission("granted", adapter);
  assert.deepEqual(calls, ["request", "settings", "settings"]);
});
test("the dynamic settings fallback and private NS permissions routes remain available", () => {
  const route = readFileSync("app/settings/[section].tsx", "utf8"); assert.match(route, /AccountPreparingScreen/);
  const permissions = readFileSync("app/account/permissions.tsx", "utf8");
  assert.match(permissions, /withOrbitPrivateRoute\(NsPermissionsSettingsScreen\)/u);
  // G2: /settings is the NS settings index (overlays-settings-mobile 43).
  assert.equal(readFileSync("app/settings.tsx", "utf8").includes("ns/pages/settings/NsSettingsProfileScreens"), true);
});
