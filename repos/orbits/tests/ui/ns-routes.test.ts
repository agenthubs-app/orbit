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

test("ns-routes: /app/tasks To-do is new style; カレンダー / プラン / メモ, the old task list and a selected task stay on the old page and shell", () => {
  const on = ["tasks"];
  assert.deepEqual(nsEnabledPages({ ORBIT_NS: "tasks", NODE_ENV: "production" }), ["tasks"]);
  assert.equal(nsPageFor("/app/tasks", on), "tasks");
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=todo")), "tasks");
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("new=1")), "tasks");
  for (const tab of ["calendar", "plan", "memo"]) assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams(`tab=${tab}`)), null);
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=todo&view=all")), null);
  assert.equal(nsPageFor("/app/tasks", on, new URLSearchParams("tab=todo&task=t1")), null);
  assert.equal(nsPageFor("/app/tasks/abc", on), null);
  assert.equal(nsKeepsOld("tasks", { tab: "plan", plan: "p1" }), true);
  assert.equal(nsKeepsOld("tasks", { tab: "todo" }), false);
  assert.equal(nsKeepsOld("tasks", {}), false);
});

test("ns-routes: /app/inbox メッセージ / 通知 is new style and live-ready; a compose draft (?compose=1) stays on the old page and shell", () => {
  const on = ["inbox"];
  assert.deepEqual(nsEnabledPages({ ORBIT_NS: "inbox", NODE_ENV: "production" }), ["inbox"]);
  assert.equal(nsPageFor("/app/inbox", on), "inbox");
  assert.equal(nsPageFor("/app/inbox", on, new URLSearchParams("tab=notifications&filter=reminder")), "inbox");
  assert.equal(nsPageFor("/app/inbox", on, new URLSearchParams("tab=messages&thread=c1")), "inbox");
  assert.equal(nsPageFor("/app/inbox", on, new URLSearchParams("compose=1")), null);
  assert.equal(nsPageFor("/app/inbox/sources/x", on), null);
  assert.equal(nsKeepsOld("inbox", { compose: "1" }), true);
  assert.equal(nsKeepsOld("inbox", { tab: "notifications" }), false);
});

test("ns-routes: /app/agent (iOrbit) is new style and live-ready; sub pages (/app/agent/actions …) stay old", () => {
  const on = ["agent"];
  assert.deepEqual(nsEnabledPages({ ORBIT_NS: "agent", NODE_ENV: "production" }), ["agent"]);
  assert.equal(nsPageFor("/app/agent", on), "agent");
  assert.equal(nsPageFor("/app/agent", on, new URLSearchParams("session=s1")), "agent");
  assert.equal(nsPageFor("/app/agent", on, new URLSearchParams("history=1")), "agent");
  assert.equal(nsPageFor("/app/agent/actions", on), null);
  assert.equal(nsKeepsOld("agent", { draftId: "d1" }), false);
});

test("ns-routes: /app/contacts/<id> (人物ページ) is new style and live-ready; non-person routes and the event-line entries stay old", () => {
  const on = ["contact"];
  assert.deepEqual(nsEnabledPages({ ORBIT_NS: "contact", NODE_ENV: "production" }), ["contact"]);
  assert.equal(nsPageFor("/app/contacts/contact%3Abusiness-card%3Aabc", on), "contact");
  assert.equal(nsPageFor("/app/contacts/iorbit-qa:contact_001/", on), "contact");
  assert.equal(nsPageFor("/app/contacts", on), null);
  for (const path of ["/app/contacts/new", "/app/contacts/new/scan", "/app/contacts/dashboard", "/app/contacts/analysis", "/app/contacts/analysis/industry/x", "/app/contacts/abc/edit"]) assert.equal(nsPageFor(path, on), null, path);
  assert.equal(nsPageFor("/app/contacts/abc", on, new URLSearchParams("capture=meeting-memo")), null);
  assert.equal(nsPageFor("/app/contacts/abc", on, new URLSearchParams("appointmentId=a&eventId=e")), null);
  assert.equal(nsKeepsOld("contact", { capture: "meeting-memo" }), true);
  assert.equal(nsKeepsOld("contact", {}), false);
  assert.equal(nsPageFor("/app/contacts/abc", ["network"]), null);
});

test("ns-routes: 人脈分析 (/app/contacts/dashboard) and its 名簿 (/app/contacts/analysis/<dim>/<bucket>) are new style and live-ready", () => {
  assert.deepEqual(nsEnabledPages({ ORBIT_NS: "analysis,drill", NODE_ENV: "production" }), ["analysis", "drill"]);
  const on = ["network", "analysis", "drill", "contact"];
  assert.equal(nsPageFor("/app/contacts/dashboard", on), "analysis");
  assert.equal(nsPageFor("/app/contacts/dashboard", on, new URLSearchParams("tab=insight")), "analysis");
  assert.equal(nsPageFor("/app/contacts/analysis/industry/finance", on), "drill");
  assert.equal(nsPageFor("/app/contacts/analysis/opportunity/reconnect/", on), "drill");
  assert.equal(nsPageFor("/app/contacts/analysis", on), null);
  assert.equal(nsPageFor("/app/contacts/analysis/industry", on), null);
  assert.equal(nsPageFor("/app/contacts", on), "network");
  assert.equal(nsPageFor("/app/contacts/abc", on), "contact");
  assert.equal(nsPageFor("/app/contacts/dashboard", ["network", "contact"]), null);
});

test("ns-routes: 人を追加する (scan / batch / ?add= / import / import batch / 更新の提案) are new style and live-ready; イベントから stays old", () => {
  const keys = ["scan", "scanBatch", "add", "import", "importBatch", "suggestions"];
  assert.deepEqual(nsEnabledPages({ ORBIT_NS: keys.join(","), NODE_ENV: "production" }), keys);
  const on = ["network", "contact", ...keys];
  assert.equal(nsPageFor("/app/contacts/new/scan", on), "scan");
  assert.equal(nsPageFor("/app/contacts/new/scan/bcb2%3Aabc", on), "scanBatch");
  assert.equal(nsPageFor("/app/contacts/new", on, new URLSearchParams("add=manual")), "add");
  assert.equal(nsPageFor("/app/contacts/new/import", on, new URLSearchParams("method=linkedin")), "import");
  assert.equal(nsPageFor("/app/contacts/new/import", on, new URLSearchParams("method=event")), null);
  assert.equal(nsKeepsOld("import", { method: "event" }), true);
  assert.equal(nsPageFor("/app/contacts/new/import/42", on, new URLSearchParams("step=review")), "importBatch");
  assert.equal(nsPageFor("/app/profile/suggestions", on), "suggestions");
  assert.equal(nsPageFor("/app/profile", on), null);
  assert.equal(nsPageFor("/app/contacts/new/scan", ["network", "contact"]), null);
});
