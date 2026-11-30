import assert from "node:assert/strict";
import test from "node:test";

import { nsEnabledPages, nsKeepsOld, nsPageFor } from "../../app/(app)/app/orbit-ns/ns-routes";

test("ns-routes: プラン (taskPlan / planType / planDone) take over only the plan tab, the type page and the done page", () => {
  // Live-ready: the switch alone turns them on (same plan v2 API as the old pages).
  assert.deepEqual(nsEnabledPages({ NODE_ENV: "production", ORBIT_NS: "taskPlan,planType,planDone" }), ["taskPlan", "planType", "planDone"]);
  const on = ["tasks", "taskCalendar", "taskMemo", "taskDetail", "taskPlan", "planType", "planDone"];
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=plan")), "taskPlan");
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=plan&plan=p1")), "taskPlan");
  assert.equal(nsPageFor("/app/tasks", on), "tasks");
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=calendar")), "taskCalendar");
  // 目標入力（プランを作る ①）is not redesigned in this batch.
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=plan&new=1")), null);
  assert.equal(nsPageFor("/app/plans/p1/types/i1", on), "planType");
  assert.equal(nsPageFor("/app/plans/p1/done", on), "planDone");
  // The generation flow, drafts, reviews and legacy plans stay on the old pages.
  assert.equal(nsPageFor("/app/plans/flow/x1", on), null);
  assert.equal(nsPageFor("/app/plans/drafts/d1/edit", on), null);
  assert.equal(nsPageFor("/app/plans/p1/review", on), null);
  assert.equal(nsPageFor("/app/plans/legacy/p0", on), null);
  assert.equal(nsKeepsOld("taskPlan", { tab: "plan" }), false);
  assert.equal(nsKeepsOld("taskPlan", { tab: "todo" }), true);
});
