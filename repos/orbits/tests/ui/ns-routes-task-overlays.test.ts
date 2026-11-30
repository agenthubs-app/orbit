import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { nsEnabledPages, nsKeepsOld, nsPageFor } from "../../app/(app)/app/orbit-ns/ns-routes";

// NSW4-E part 3（task-detail 稿 #6–#12、#15–#20、#46）：カレンダー「予定を追加」/ メモ「メモを追加・編集」两个入口改由新页面 + 浮层接手；
// 其余浮层（予定の詳細、To-do 的 下書き / 送りましたか / ひとこと / まとめて明日へ / フォロー完了 / 日程提案、空 / 読み込み失敗）挂在已有键的页面上。
test("ns-routes: taskCalendarAdd / taskMemoEdit take over only the add / edit entries", () => {
  assert.deepEqual(nsEnabledPages({ ORBIT_NS: "taskCalendarAdd,taskMemoEdit", NODE_ENV: "production" }), ["taskCalendarAdd", "taskMemoEdit"]);
  const on = ["tasks", "taskCalendar", "taskMemo", "taskDetail", "taskPlan", "taskCalendarAdd", "taskMemoEdit"];
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=calendar&new=1&date=2026-11-30")), "taskCalendarAdd");
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=memo&new=1")), "taskMemoEdit");
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=memo&edit=1&memo=n1")), "taskMemoEdit");
  // The plain tabs stay with their own keys.
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=calendar")), "taskCalendar");
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=memo&memo=n1")), "taskMemo");
  assert.equal(nsPageFor("/app/tasks", on), "tasks");
  // Not redesigned: adding from a contact (?contactId=), editing without a memo id.
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=calendar&new=1&contactId=c1")), null);
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=memo&edit=1")), null);
  assert.equal(nsKeepsOld("taskCalendarAdd", { tab: "calendar" }), true);
  assert.equal(nsKeepsOld("taskMemoEdit", { tab: "memo", new: "1" }), false);
});

test("task overlays: paid AI is never called and the drafts never send", () => {
  const read = (p: string) => readFileSync(new URL(`../../app/(app)/app/orbit-ns/tasks/overlays/${p}`, import.meta.url), "utf8");
  const sources = ["todo-overlays.tsx", "todo-overlays-live.tsx", "calendar-overlays.tsx", "memo-add.tsx"].map(read).join("\n");
  // 書き直す（AI）has no handler; the draft only copies / opens the mail app (mailto), never posts a message.
  assert.doesNotMatch(sources, /\/api\/(?:agent|ai|todo\/draft|drafts?\/generate|intro-drafts?)/u);
  assert.doesNotMatch(sources, /\/messages["`]/u);
  assert.match(read("todo-overlays-live.tsx"), /draftMailto\(/u);
});
