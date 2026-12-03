import assert from "node:assert/strict";
import test from "node:test";

import { signedInHref } from "../src/view-models/account-auth";
import { resolveLegacyDeepLinkHref } from "../src/view-models/legacy-route";
import { adjustOrganizerFollowers, organizerLoginHref, shouldFollowOnReturn } from "../src/ns/pages/public/ns-public-model";

test("the native login link keeps the organizer and follow intent in next", () => {
  const login = new URL(organizerLoginHref("local host", true), "https://orbit.example");
  assert.equal(login.pathname, "/account/login");
  assert.equal(login.searchParams.get("next"), "/o/local%20host?follow=1");
});

test("return follow requires a signed-in viewer and takes effect once", () => {
  const intent = { follow: "1", signedIn: true, following: false, owner: false, handled: false };
  assert.equal(shouldFollowOnReturn(intent), true);
  for (const changed of [{ handled: true }, { following: true }, { owner: true }, { signedIn: false }, { follow: "0" }]) {
    assert.equal(shouldFollowOnReturn({ ...intent, ...changed }), false);
  }
});

test("optimistic follower counts never become negative", () => {
  assert.equal(adjustOrganizerFollowers(0, false), 0);
  assert.equal(adjustOrganizerFollowers(3, true), 4);
  assert.equal(adjustOrganizerFollowers(3, false), 2);
});

test("the native auth return and legacy Web-shaped link preserve the follow intent", () => {
  const login = new URL(organizerLoginHref("nicchu", true), "https://orbit.example");
  const next = login.searchParams.get("next");
  assert.equal(signedInHref({ next: next ?? undefined }), "/profile/onboarding?next=%2Fo%2Fnicchu%3Ffollow%3D1");
  assert.equal(resolveLegacyDeepLinkHref("/app/o/nicchu", { follow: "1" }), "/o/nicchu?follow=1");
});
