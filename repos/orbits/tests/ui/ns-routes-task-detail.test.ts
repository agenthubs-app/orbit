import assert from "node:assert/strict";
import test from "node:test";

import { nsEnabledPages, nsKeepsOld, nsPageFor } from "../../app/(app)/app/orbit-ns/ns-routes";

test("ns-routes: Task 二级 (taskCalendar / taskMemo / taskDetail) are live-ready and take over only their own tab or ?task=", () => {
  assert.deepEqual(nsEnabledPages({ ORBIT_NS: "taskCalendar,taskMemo,taskDetail", NODE_ENV: "production" }), ["taskCalendar", "taskMemo", "taskDetail"]);
  const on = ["tasks", "taskCalendar", "taskMemo", "taskDetail"];
  assert.equal(nsPageFor("/app/tasks", on), "tasks");
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=calendar")), "taskCalendar");
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=calendar&date=2026-11-30")), "taskCalendar");
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=memo&memo=n1")), "taskMemo");
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=todo&view=all&task=t1")), "taskDetail");
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("task=t1")), "taskDetail");
  // Not redesigned in this batch: プラン, the add / edit entries, the completed list and the plain old task list.
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=plan")), null);
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=calendar&new=1&date=2026-11-30")), null);
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=memo&new=1")), null);
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=memo&edit=1&memo=n1")), null);
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("view=all&task=t1&edit=1")), null);
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=todo&view=completed&task=t1")), null);
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("view=all")), null);
  // Keys off: the tabs stay on the old page.
  assert.equal(nsPageFor("/app/tasks", ["tasks"], new URLSearchParams("tab=calendar")), null);
  assert.equal(nsKeepsOld("taskCalendar", { tab: "calendar" }), false);
  assert.equal(nsKeepsOld("taskMemo", { tab: "calendar" }), true);
  assert.equal(nsKeepsOld("taskDetail", {}), true);
});
