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
