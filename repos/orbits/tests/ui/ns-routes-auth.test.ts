import assert from "node:assert/strict";
import test from "node:test";

import { nsDesignFixtureOn, nsEnabledPages, nsPageFor } from "../../app/(app)/app/orbit-ns/ns-routes";

const KEYS = ["authLanding", "authLogin", "authSignup", "authForgot", "authReset", "verifyEmail", "onboarding", "start"];

test("ns-routes: 認証・オンボーディング (NSW4-auth) keys match only their own routes", () => {
  assert.equal(nsPageFor("/", KEYS), "authLanding");
  assert.equal(nsPageFor("/app", KEYS), "authLanding");
  assert.equal(nsPageFor("/app/account/login", KEYS), "authLogin");
  assert.equal(nsPageFor("/app/account/signup", KEYS), "authSignup");
  assert.equal(nsPageFor("/app/account/forgot-password", KEYS), "authForgot");
  assert.equal(nsPageFor("/app/account/reset-password", KEYS), "authReset");
  assert.equal(nsPageFor("/verify-email", KEYS), "verifyEmail");
  assert.equal(nsPageFor("/app/profile/onboarding", KEYS), "onboarding");
  assert.equal(nsPageFor("/app/start", KEYS), "start");
  for (const path of ["/app/home", "/app/account/change-password", "/app/account/pending", "/app/profile", "/app/profile/continue", "/app/login-admin", "/app/register/abc"]) assert.equal(nsPageFor(path, KEYS), null, path);
  assert.equal(nsPageFor("/app/start", []), null);
});

test("ns-routes: NSW4-auth pages are live-ready (real data wired) but only open with the switch; production never uses the design fixture", () => {
  assert.deepEqual(nsEnabledPages({ ORBIT_NS: KEYS.join(","), NODE_ENV: "production" }), KEYS);
  assert.deepEqual(nsEnabledPages({ NODE_ENV: "production" }), []);
  assert.equal(nsDesignFixtureOn("start", { NODE_ENV: "production", ORBIT_REDESIGN_MOCK: "all" }), false);
  assert.equal(nsDesignFixtureOn("start", { NODE_ENV: "development", ORBIT_REDESIGN_MOCK: "ns-start" }), true);
});
