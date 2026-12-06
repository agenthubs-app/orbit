import assert from "node:assert/strict";
import test from "node:test";

import { iorbitResumeForTest, rememberIOrbitResume, takeIOrbitResumeDraft } from "../src/ns/pages/iorbit/iorbit-resume";
import { iorbitFsCopy } from "../src/ns/pages/iorbit/iorbit-fs-copy";
import { nsFollowCountOf, nsHasActivePlan, nsIOrbitSuggestions, nsOpenTasksOf, nsSuggestCards, nsUpcomingOf, NS_SUGGEST_PATHS } from "../src/ns/pages/iorbit/ns-iorbit-suggest-model";

test("suggestion stack: same conditions and order as Web iorbitSuggestions", () => {
  assert.deepEqual(nsIOrbitSuggestions(3, 5, 2, false).map((s) => s.key), ["follow", "tasks", "events", "plan"]);
  assert.deepEqual(nsIOrbitSuggestions(0, 0, 0, true), [], "zero counts and an active plan = greeting only");
  assert.deepEqual(nsIOrbitSuggestions(null, 0, 0, null), [{ key: "follow", n: null }], "unreadable count keeps the card; unknown plan hides it");
  assert.deepEqual(nsIOrbitSuggestions(3, 0, 0, true), [{ key: "follow", n: 3 }]);
});

test("suggestion data: same endpoints and fields as Web", () => {
  assert.equal(NS_SUGGEST_PATHS.tasks, "/api/tasks/page?status=open&scope=all&limit=1");
  assert.equal(NS_SUGGEST_PATHS.events, "/api/events/discover?period=upcoming&sort=date");
  assert.equal(nsFollowCountOf({ tabCounts: { needsFollowUp: 3 } }), 3);
  assert.equal(nsFollowCountOf({}), null);
  assert.equal(nsOpenTasksOf({ counts: { open: 5 } }), 5);
  assert.equal(nsUpcomingOf({ total: 2 }), 2);
  assert.equal(nsUpcomingOf({ total: -1 }), null);
  assert.equal(nsHasActivePlan({ current: { id: "p" }, goals: [] }), true);
  assert.equal(nsHasActivePlan({ current: null, goals: [{ status: "active" }] }), true);
  assert.equal(nsHasActivePlan({ current: null, goals: [{ status: "done" }] }), false);
  assert.equal(nsHasActivePlan({ current: null }), false);
  assert.equal(nsHasActivePlan(null), null);
});

test("suggestion cards: notes per language, none for plan or unknown counts", () => {
  const ja = nsSuggestCards(nsIOrbitSuggestions(3, 1, 2, false), iorbitFsCopy.ja, () => undefined);
  assert.deepEqual(ja.map((c) => c.note), ["要フォロー 3 人", "未完了のタスク 1 件", "これから 2 件", null]);
  assert.deepEqual(ja.map((c) => c.icon), ["users", "task", "ticket", "flag"]);
  const en = nsSuggestCards(nsIOrbitSuggestions(null, 1, 0, true), iorbitFsCopy.en, () => undefined);
  assert.deepEqual(en.map((c) => c.note), [null, "1 open task"]);
});

test("each open is a new chat unless an answer is generating or a draft is unsent", () => {
  iorbitResumeForTest.reset();
  rememberIOrbitResume({ session: "s1", generating: false, draft: "" });
  assert.equal(iorbitResumeForTest.peek(), null);
  rememberIOrbitResume({ session: "s1", generating: true, draft: "" });
  assert.deepEqual(iorbitResumeForTest.peek(), { kind: "session", id: "s1", draft: "" });
  rememberIOrbitResume({ session: "s1", generating: false, draft: "" });
  assert.equal(iorbitResumeForTest.peek(), null, "answer finished = next open is a new chat");
  rememberIOrbitResume({ session: "s2", generating: false, draft: "続き" });
  assert.equal(takeIOrbitResumeDraft("s1"), null);
  assert.equal(takeIOrbitResumeDraft("s2"), "続き");
  assert.equal(iorbitResumeForTest.peek(), null, "taken once");
  rememberIOrbitResume({ session: null, generating: false, draft: "下書き" });
  assert.equal(takeIOrbitResumeDraft(null), "下書き");
});
