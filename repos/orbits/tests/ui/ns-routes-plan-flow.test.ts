import assert from "node:assert/strict";
import test from "node:test";

import { nsEnabledPages, nsKeepsOld, nsPageFor } from "../../app/(app)/app/orbit-ns/ns-routes";
import { nsLoadingActive } from "../../app/(app)/app/orbit-ns/ns-loading-active";

test("ns-routes: プランを作る (planGoal / planFlow) take over ?tab=plan&new=1 and /app/plans/flow/<id>; &legacy=1 keeps the old pages", () => {
  // Live-ready: the switch alone turns them on (same plan v2 API as the old pages).
  assert.deepEqual(nsEnabledPages({ NODE_ENV: "production", ORBIT_NS: "planGoal,planFlow" }), ["planGoal", "planFlow"]);
  const on = ["tasks", "taskCalendar", "taskMemo", "taskDetail", "taskPlan", "planType", "planDone", "planGoal", "planFlow"];
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=plan&new=1")), "planGoal");
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=plan")), "taskPlan");
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=calendar&new=1")), null);
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=plan&new=1&legacy=1")), null);
  assert.equal(nsPageFor("/app/plans/flow/x1", on), "planFlow");
  assert.equal(nsPageFor("/app/plans/flow/x1", on, new URLSearchParams("legacy=1")), null);
  assert.equal(nsPageFor("/app/plans/drafts/d1/edit", on), null);
  assert.equal(nsPageFor("/app/plans/p1/review", on), null);
  assert.equal(nsKeepsOld("planGoal", { new: "1", tab: "plan" }), false);
  assert.equal(nsKeepsOld("planGoal", { tab: "plan" }), true);
  assert.equal(nsKeepsOld("planGoal", { legacy: "1", new: "1", tab: "plan" }), true);
  assert.equal(nsKeepsOld("planFlow", {}), false);
  assert.equal(nsKeepsOld("planFlow", { legacy: "1" }), true);
  // Without the switch the old pages stay.
  assert.equal(nsPageFor("/app/plans/flow/x1", ["taskPlan"]), null);
  assert.equal(nsLoadingActive("planGoal"), "sparkle");
  assert.equal(nsLoadingActive("planFlow"), "sparkle");
});

test("ns-routes: 方案を見直す / プランを手動で編集 (planReview / planEdit, PF-WEB2) take over /app/plans/<id>/review and /app/plans/drafts/<id>/edit; &legacy=1 keeps the old pages", () => {
  assert.deepEqual(nsEnabledPages({ NODE_ENV: "production", ORBIT_NS: "planReview,planEdit" }), ["planReview", "planEdit"]);
  const on = ["taskPlan", "planType", "planDone", "planGoal", "planFlow", "planReview", "planEdit"];
  assert.equal(nsPageFor("/app/plans/p1/review", on), "planReview");
  assert.equal(nsPageFor("/app/plans/p1/review", on, new URLSearchParams("draft=d1")), "planReview");
  assert.equal(nsPageFor("/app/plans/p1/review", on, new URLSearchParams("draft=d1&legacy=1")), null);
  assert.equal(nsPageFor("/app/plans/drafts/d1/edit", on), "planEdit");
  assert.equal(nsPageFor("/app/plans/drafts/d1/edit", on, new URLSearchParams("legacy=1")), null);
  // drafts / flow / legacy are not plan ids; types / done stay with their own pages.
  assert.equal(nsPageFor("/app/plans/drafts/review", on), null);
  assert.equal(nsPageFor("/app/plans/flow/review", on), "planFlow");
  assert.equal(nsPageFor("/app/plans/p1/done", on), "planDone");
  assert.equal(nsPageFor("/app/plans/p1/types/t1", on), "planType");
  assert.equal(nsKeepsOld("planReview", { draft: "d1" }), false);
  assert.equal(nsKeepsOld("planEdit", { legacy: "1" }), true);
  assert.equal(nsPageFor("/app/plans/p1/review", ["planFlow"]), null);
  assert.equal(nsLoadingActive("planReview"), "sparkle");
  assert.equal(nsLoadingActive("planEdit"), "sparkle");
});
