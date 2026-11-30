import assert from "node:assert/strict";
import test from "node:test";

import { nsEnabledPages, nsKeepsOld, nsPageFor } from "../../app/(app)/app/orbit-ns/ns-routes";

test("ns-routes: 参加イベント / 評価 (eventGoing / eventAssess) are live-ready and take over only their tab", () => {
  assert.deepEqual(nsEnabledPages({ ORBIT_NS: "eventGoing,eventAssess", NODE_ENV: "production" }), ["eventGoing", "eventAssess"]);
  const on = ["events", "eventGoing", "eventAssess"];
  assert.equal(nsPageFor("/app/events", on), "events");
  assert.equal(nsPageFor("/app/events", on, new URLSearchParams("tab=going")), "eventGoing");
  assert.equal(nsPageFor("/app/events", on, new URLSearchParams("tab=assess&url=https%3A%2F%2Fx")), "eventAssess");
  assert.equal(nsPageFor("/app/events", on, new URLSearchParams("tab=going&privateEvent=x")), null);
  assert.equal(nsKeepsOld("eventGoing", { tab: "assess" }), true);
  assert.equal(nsKeepsOld("eventAssess", { tab: ["assess"] }), false);
  // 键没开时，参加イベント / 評価 仍走旧页面与旧壳。
  assert.equal(nsPageFor("/app/events", ["events"], new URLSearchParams("tab=going")), null);
});

test("ns-routes: イベント詳細 / 参加登録 / 会場モード / 会う準備 / 参加者一覧 / ふりかえり are live-ready; host and non-event routes stay old", () => {
  const keys = ["eventDetail", "eventRegister", "eventLive", "eventPrep", "eventPeople", "eventAfter"];
  assert.deepEqual(nsEnabledPages({ ORBIT_NS: keys.join(","), NODE_ENV: "production" }), keys);
  assert.equal(nsPageFor("/app/events/ev-1", keys), "eventDetail");
  assert.equal(nsPageFor("/app/events/ev-1/register", keys), "eventRegister");
  assert.equal(nsPageFor("/app/events/ev-1/live", keys), "eventLive");
  assert.equal(nsPageFor("/app/events/ev-1/prep", keys), "eventPrep");
  assert.equal(nsPageFor("/app/events/ev-1/people", keys), "eventPeople");
  assert.equal(nsPageFor("/app/events/ev-1/after", keys), "eventAfter");
  for (const path of ["/app/events/center", "/app/events/center/new", "/app/events/assessments/a1", "/app/events/ev-1/operations", "/app/events/ev-1/edit", "/app/events/ev-1/analytics"]) assert.equal(nsPageFor(path, keys), null, path);
  // 开关没开时全部走旧页面。
  assert.equal(nsPageFor("/app/events/ev-1", []), null);
});
