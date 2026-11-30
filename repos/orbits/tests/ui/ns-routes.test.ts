import assert from "node:assert/strict";
import test from "node:test";

import { nsEnabledPages, nsKeepsOld, nsPageFor } from "../../app/(app)/app/orbit-ns/ns-routes";

test("ns-routes: events opens only with the switch, and is live-ready (no fixture needed)", () => {
  assert.deepEqual(nsEnabledPages({ ORBIT_NS: "events", NODE_ENV: "production" }), ["events"]);
  assert.deepEqual(nsEnabledPages({ NODE_ENV: "production" }), []);
});

test("ns-routes: /app/events 探す is new style; 参加イベント / 評価 / private panel stay on the old page and shell", () => {
  const on = ["events"];
  assert.equal(nsPageFor("/app/events", on), "events");
  assert.equal(nsPageFor("/app/events", on, new URLSearchParams("period=past&themes=saas")), "events");
  assert.equal(nsPageFor("/app/events", on, new URLSearchParams("tab=going")), null);
  assert.equal(nsPageFor("/app/events", on, new URLSearchParams("tab=assess")), null);
  assert.equal(nsPageFor("/app/events", on, new URLSearchParams("privateEvent=x")), null);
  assert.equal(nsPageFor("/app/events/abc", on), null);
  assert.equal(nsKeepsOld("events", { tab: "going" }), true);
  assert.equal(nsKeepsOld("events", { tab: ["discover"] }), false);
  assert.equal(nsKeepsOld("home", { tab: "going" }), false);
});
