import assert from "node:assert/strict";
import test from "node:test";

test("email verification groups previously verified and newly verified addresses", async () => {
  const { nsVerifyState } = await import("../src/ns/pages/auth/ns-auth-model");
  assert.equal(nsVerifyState({ outcome: "verified" }), "done");
  assert.equal(nsVerifyState({ outcome: "already" }), "done");
  assert.equal(nsVerifyState({ outcome: "expired" }), "expired");
  assert.equal(nsVerifyState(null), "fail");
});

test("mail preview uses the configured host and a redacted link, never a real token", async () => {
  const { nsMailLink } = await import("../src/ns/pages/auth/ns-auth-model");
  assert.equal(nsMailLink("https://test.orbit.example:8443", "verify"), "test.orbit.example:8443/verify-email#token=…");
  assert.equal(nsMailLink("https://test.orbit.example", "reset"), "test.orbit.example/app/account/reset-password#token=…");
  assert.equal(nsMailLink("invalid", "verify"), undefined);
});

test("the signup confirmation requires acknowledgement and the other sheets can close", async () => {
  const { nsSheetCanClose } = await import("../src/ns/pages/auth/ns-auth-model");
  assert.equal(nsSheetCanClose("signup-sent"), false);
  assert.equal(nsSheetCanClose("forgot-sent"), true);
  assert.equal(nsSheetCanClose("reset-done"), true);
});

test("the visual fixture covers the fourteen boards in order", async () => {
  const { nsAuthFixture } = await import("../fixtures/ns-auth-mobile");
  const states = Array.from({ length: 14 }, (_, index) => nsAuthFixture(index + 1).state);
  assert.deepEqual(states, [
    "landing", "login", "login", "signup", "signup", "signup-sent",
    "forgot", "forgot-sent", "reset", "reset-done", "reset-invalid",
    "done", "expired", "fail",
  ]);
  assert.ok(nsAuthFixture(3).error);
  assert.ok(nsAuthFixture(5).signupRefused);
  assert.ok(nsAuthFixture(9).confirmationError);
});
