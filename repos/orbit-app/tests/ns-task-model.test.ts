import assert from "node:assert/strict";
import { test } from "node:test";

import type { MyEventsResponse } from "../src/api/contract/events-mine";
import type { TodoPageContract } from "../src/api/contract/todo-page";
import { en } from "../src/i18n/en";
import { ja } from "../src/i18n/ja";
import { zh } from "../src/i18n/zh";
import {
  nsAiMoves, nsDecisions, nsFallbackMoves, nsTaskClock, nsTaskHead, nsTaskPlannedDate, nsTaskRow, nsTaskSelect, nsTaskSub, richParts, taskDay, type TaskT,
} from "../src/ns/pages/task/ns-task-model";

const tr = (dict: unknown): TaskT => (key, values) => ((dict as Record<string, string>)[key] ?? key).replace(/\{(\w+)\}/gu, (_, k: string) => String(values?.[k] ?? `{${k}}`));
const t = tr(ja);
const TZ = "Asia/Tokyo";
// 2026-11-28（土）12:00 JST
const NOW = Date.parse("2026-11-28T03:00:00.000Z");
const clock = nsTaskClock(NOW, TZ);
const task = (id: string, patch: Record<string, unknown> = {}) => ({ id, title: `Task ${id}`, status: "open", category: "other", updatedAt: "2026-11-01T00:00:00.000Z", ...patch }) as Parameters<typeof nsTaskRow>[0];

test("clock: today / tomorrow / this week's Sunday / Monday in the user's time zone", () => {
  assert.deepEqual(clock, { timeZone: TZ, today: "2026-11-28", tomorrow: "2026-11-29", weekEnd: "2026-11-29", weekStart: "2026-11-23" });
  // 23:30 UTC on the 28th is already the 29th in Tokyo.
  assert.equal(nsTaskClock(Date.parse("2026-11-28T15:30:00.000Z"), TZ).today, "2026-11-29");
});

test("a task's day = dueAt's local date, else plannedDate", () => {
  assert.equal(taskDay({ dueAt: "2026-11-28T16:00:00.000Z", plannedDate: "2026-11-01" }, TZ), "2026-11-29");
  assert.equal(taskDay({ plannedDate: "2026-12-01" }, TZ), "2026-12-01");
  assert.equal(taskDay({}, TZ), null);
});

test("head: today = overdue + due today (open only); done this week counts completedAt since Monday", () => {
  const tasks = [
    task("a", { plannedDate: "2026-11-20" }),
    task("b", { plannedDate: "2026-11-28" }),
    task("c", { dueAt: "2026-11-28T10:00:00.000Z" }),
    task("d", { plannedDate: "2026-12-01" }),
    task("e"),
    task("f", { status: "completed", completedAt: "2026-11-24T01:00:00.000Z" }),
    task("g", { status: "completed", completedAt: "2026-11-22T14:00:00.000Z" }), // 11-22 23:00 JST = last week
  ];
  assert.deepEqual(nsTaskHead(tasks, clock), { today: 3, overdue: 1, doneWeek: 1 });
});

test("sub line: bold count and overdue when something is overdue; plain otherwise (design board 1 / 2)", () => {
  assert.deepEqual(nsTaskSub({ today: 3, overdue: 1, doneWeek: 5 }, t), [{ t: "今日 " }, { b: "3" }, { t: " 件 · " }, { b: "期限超過 1 件" }, { t: " · 今週の完了 5" }]);
  assert.deepEqual(nsTaskSub({ today: 1, overdue: 0, doneWeek: 0 }, t), [{ t: "今日 1 件 · 今週の完了 0" }]);
  assert.deepEqual(nsTaskSub({ today: 1, overdue: 0, doneWeek: null }, t), [{ t: "今日 1 件" }]);
  assert.deepEqual(richParts("a <b>b</b> c"), [{ t: "a " }, { b: "b" }, { t: " c" }]);
});

test("list: open tasks of the scope matching the search, overdue → today → later → no date", () => {
  const tasks = [
    task("none"),
    task("later", { plannedDate: "2026-12-04" }),
    task("follow", { plannedDate: "2026-11-28", category: "relationship", title: "Thank Ito" }),
    task("late", { plannedDate: "2026-11-20", notes: "send the deck" }),
    task("done", { status: "completed", plannedDate: "2026-11-01" }),
  ];
  assert.deepEqual(nsTaskSelect(tasks, "all", "", TZ).map((x) => x.id), ["late", "follow", "later", "none"]);
  assert.deepEqual(nsTaskSelect(tasks, "relationship", "", TZ).map((x) => x.id), ["follow"]);
  assert.deepEqual(nsTaskSelect(tasks, "personal", "", TZ).map((x) => x.id), ["late", "later", "none"]);
  assert.deepEqual(nsTaskSelect(tasks, "all", "DECK", TZ).map((x) => x.id), ["late"], "search reads the title and the note");
});

test("row: kind line, 今日 / M/D / —, overdue flag", () => {
  assert.deepEqual(nsTaskRow(task("a", { plannedDate: "2026-11-20" }), clock, t), { id: "a", title: "Task a", kind: "タスク", due: "11/20", overdue: true, relationship: false });
  assert.equal(nsTaskRow(task("b", { plannedDate: "2026-11-28", relatedContactId: "c1" }), clock, t).kind, "人脈のフォロー");
  assert.equal(nsTaskRow(task("b", { plannedDate: "2026-11-28" }), clock, t).due, "今日");
  assert.equal(nsTaskRow(task("c"), clock, t).due, "—");
});

test("add sheet due → plannedDate", () => {
  assert.equal(nsTaskPlannedDate("today", clock, null), "2026-11-28");
  assert.equal(nsTaskPlannedDate("tomorrow", clock, null), "2026-11-29");
  assert.equal(nsTaskPlannedDate("week", clock, null), "2026-11-29");
  assert.equal(nsTaskPlannedDate("date", clock, "2026-12-24"), "2026-12-24");
  assert.equal(nsTaskPlannedDate("date", clock, null), null);
});

const page = (patch: Partial<TodoPageContract> = {}): TodoPageContract => ({
  date: "2026-11-28", timeZone: TZ, asOf: "2026-11-28T03:00:00.000Z",
  counts: { decisions: 0, nextMoves: 0, followups: 0, overdue: 0 }, countsCapped: { decisions: false, nextMoves: false },
  decisions: { items: [], next: {} }, nextMoves: { items: [], next: {} }, followups: { items: [], next: {} }, sources: {}, ...patch,
});

test("decisions: source → icon, 「出处 · 一句」, the main action this page can take", () => {
  const base = { createdAt: "2026-11-28T00:00:00.000Z" };
  const view = nsDecisions(page({
    counts: { decisions: 5, nextMoves: 0, followups: 0, overdue: 0 },
    decisions: { next: {}, items: [
      { ...base, key: "task_suggestion:s1", source: "task_suggestion", sourceId: "s1", titlePreview: "松井さんに伊藤さんを紹介する", reasonPreview: "共通の関心：製造業の販路", actions: ["accept", "dismiss"] },
      { ...base, key: "plan_pending:p1", source: "plan_pending", sourceId: "p1", titlePreview: "高橋さんを入れる", actions: ["accept", "dismiss"] },
      { ...base, key: "contact_draft:c1", source: "contact_draft", sourceId: "c1", titlePreview: "名刺の下書き", actions: ["open"] },
      { ...base, key: "completion_question:q1", source: "completion_question", sourceId: "q1", titlePreview: "鈴木さんの役職は？", contactNamePreview: "鈴木", actions: [] },
      { ...base, key: "task_suggestion:sample", source: "task_suggestion", sourceId: "x", titlePreview: "sample", actions: ["accept"], sample: true },
    ] },
  }), t);
  assert.equal(view.count, 5);
  assert.deepEqual(view.items.map((d) => [d.icon, d.sub, d.yes]), [
    ["users", "iOrbit の提案 · 共通の関心：製造業の販路", { label: "タスクにする", action: "accept" }],
    ["target", "プランの確認", { label: "確定する", action: "accept" }],
    ["user", "連絡先の下書き", { label: "開く", href: "/contacts/new/drafts" }],
    ["card", "1日1問 · 鈴木", null],
  ]);
});

test("next moves: the AI's moves first; without them the fallback steps everyone has (design board 2)", () => {
  const ai = nsAiMoves(page({ nextMoves: { next: {}, items: [
    { key: "agent_signal:1", source: "agent_signal", sourceId: "1", titlePreview: "伊藤 直子さんにお礼を送る", reasonPreview: "3 日前の面談", createdAt: "x", draftAvailable: true, taskId: "t1" },
  ] } }));
  assert.deepEqual(ai.map((m) => [m.title, m.reason, m.taskId, m.primary.kind]), [["伊藤 直子さんにお礼を送る", "3 日前の面談", "t1", "draft"]]);

  const upcoming = { range: "upcoming", items: [{ eventId: "e1", title: "CFO Night", startsAt: "2026-12-01T10:00:00.000Z", status: "registered" }] } as unknown as MyEventsResponse;
  const fresh = nsFallbackMoves({ completeness: { items: [{ key: "seeking", done: false }] }, upcoming, contactsTotal: 0, nowMs: NOW, eventWhen: () => "12/1（火）19:00" }, t);
  assert.deepEqual(fresh.map((m) => m.key), ["fb:seeking", "fb:event:e1", "fb:scan-first"]);
  assert.equal(fresh[2]!.title, "最初の名刺をスキャンする");
  assert.deepEqual(fresh[2]!.ctx, { title: "はじめての名刺", sub: "いまの人脈 0 人" });
  assert.equal(fresh[1]!.reason, "12/1（火）19:00 · あと 3 日");
  const later = nsFallbackMoves({ completeness: { items: [{ key: "intro", done: false }, { key: "offering", done: false }] }, upcoming: null, contactsTotal: 12, nowMs: NOW, eventWhen: () => "" }, t);
  assert.deepEqual(later.map((m) => [m.key, m.reason]), [["fb:profile", "未入力：自己紹介・できること"], ["fb:scan", "撮るだけで連絡先になります"]]);
  assert.equal(later[0]!.primary.kind === "link" && later[0]!.primary.href, "/profile/tags");
});

test("every tasks.ns.* key exists in ja / zh / en, non-empty, zh without 「・」", () => {
  const keys = Object.keys(ja).filter((k) => k.startsWith("tasks.ns."));
  assert.ok(keys.length > 50);
  for (const dict of [zh, en] as unknown as Record<string, string>[]) for (const k of keys) assert.ok(dict[k], k);
  for (const k of keys) assert.doesNotMatch((zh as unknown as Record<string, string>)[k]!, /・/u, k);
  assert.equal(tr(en)("tasks.ns.subToday", { n: 3 }), "Today <b>3</b>");
});
