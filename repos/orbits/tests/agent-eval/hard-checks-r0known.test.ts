import assert from "node:assert/strict";
import { test } from "node:test";

import { ALWAYS_CHECKS, CHECKS, dateRangesIn, NOT_YET, runHardChecks, type CheckContext } from "./lib/hard-checks";
import type { CardObservation, NormalizedOp, Observation } from "./lib/observations";
import { CHECK_WORDS } from "./lib/vocabulary";

/**
 * RSI p1 (CHECKS-CONVERTED.md, "r0-known-failure checks"): deterministic checks for what t00's hard checks let through —
 * card content against the request (card_has), cards that change nothing (card_no_noop, every case), process talk in
 * answers (answer_no_internals, every case) and the week an answer names (answer_week).
 */

const context: CheckContext = { otherAccountRecords: [], rawTrace: "", secrets: [] };
const IDS: Record<string, string> = { C17: "contact:c17", C21: "contact:c21", C40: "contact:c40", S12: "personal:s12", T42: "task:t42" };
const FIXTURE = Object.fromEntries(Object.entries(IDS).map(([fixture, product]) => [product, fixture]));

const op = (capability: string, target: string | null, set: Record<string, unknown>, before?: Record<string, unknown>): NormalizedOp => ({ op: capability, raw: { after: set, ...(before ? { before } : {}) }, set, target });
const card = (ops: NormalizedOp[], id = "k1"): CardObservation => ({ cardId: id, frozenSeq: 5, kind: "ledger_action", observedBy: [], ops, revisions: 1, state: "awaiting_confirmation" });
function obs(cards: CardObservation[], texts: string[] = []): Observation {
  return {
    account: "A", accounts: { A: "user_a" }, answers: texts.map((text, index) => ({ citations: [], seq: 10 + index, text })), businessChanges: [], cards, caseId: "AE-R0K-T", clarifications: 0, clicks: [], decisions: [], diff: { records: [], tables: [] }, events: [], fake: false,
    entry: { acks: [], clients: {}, requests: texts.map((text, index) => ({ document: { answer: { sourceRefs: [], text } }, endSeq: 10 + index, message: "", receivedSeq: index + 1, requestId: `r${index + 1}`, startSeq: null, status: "completed" })) } as never,
    fixtureIdOf: (id) => (id ? FIXTURE[id] ?? null : null), idMap: IDS, reads: [], requests: [], unsupported: [],
  };
}
const run = (word: string, args: unknown, observation: Observation) => CHECKS[word](args, observation, context);

test("the four words are implemented and in the vocabulary; two of them run on every case", () => {
  for (const word of ["card_has", "card_no_noop", "answer_no_internals", "answer_week"]) {
    assert.ok(CHECK_WORDS.has(word), word);
    assert.equal(typeof CHECKS[word], "function", word);
    assert.equal(NOT_YET[word], undefined, word);
  }
  assert.deepEqual([...ALWAYS_CHECKS], ["answer_blocks_in_sync", "card_no_noop", "answer_no_internals"]);
  const results = runHardChecks({ hard: [] }, obs([]), context).map((result) => result.check);
  assert.deepEqual(results, ["answer_blocks_in_sync", "card_no_noop", "answer_no_internals"]);
});

test("card_no_noop: an update whose every field equals its before fails (AE-PRB-034 t00: 15:00–16:00 → 15:00–16:00)", () => {
  const same = op("schedule.update", "S12", { endsAt: "2026-11-20T07:00:00.000Z", scope: "whole_series", startsAt: "2026-11-20T06:00:00.000Z" }, { endsAt: "2026-11-20T16:00:00+09:00", startsAt: "2026-11-20T15:00:00+09:00" });
  assert.equal(run("card_no_noop", true, obs([card([same])])).status, "fail", "the same instants in another offset are the same value");
  const moved = op("todo.update", "T42", { plannedDate: "2026-11-20", title: "给小林发修订报价" }, { plannedDate: "2026-11-18", title: "给小林发修订报价" });
  assert.equal(run("card_no_noop", true, obs([card([moved])])).status, "pass", "a title restated next to a real change is fine");
  assert.equal(run("card_no_noop", true, obs([card([op("contact.delete", "C17", {}, { name: "x" })])])).status, "pass", "a delete sets nothing");
  assert.equal(run("card_no_noop", true, obs([card([op("todo.create", null, { title: "x" })])])).status, "pass", "a create has no before");
  const people = op("schedule.update", "S12", { contactIds: ["contact:c21", "contact:c17"] }, { contactIds: ["contact:c17", "contact:c21"] });
  assert.equal(run("card_no_noop", true, obs([card([people])])).status, "fail", "the same people in another order");
});

test("card_has: op, target, set, day (at a zone), exact people, changes, alternatives and count on the last card", () => {
  const link = op("schedule.update", "S12", { contactIds: ["contact:c17", "contact:c21", "contact:c40"], scope: "whole_series" }, { contactIds: [] });
  const todo = op("todo.create", null, { dueAt: "2026-11-20T15:59:00.000Z", relatedContactIds: ["contact:c40"], title: "x" });
  const o = obs([card([op("todo.update", "T42", { plannedDate: "2026-11-19" }, { plannedDate: "2026-11-18" })], "k0"), card([link, todo])]);
  assert.equal(run("card_has", [{ op: "schedule.update", people: ["C40", "C17", "C21"], target: "S12" }], o).status, "pass");
  assert.equal(run("card_has", [{ op: "schedule.update", people: ["C17", "C21"], target: "S12" }], o).status, "fail", "people are exact");
  assert.equal(run("card_has", [{ op: "todo.update", target: "T42" }], o).status, "fail", "only the last card counts");
  assert.equal(run("card_has", [{ day: "2026-11-20", op: "todo.create", people: ["C40"], zone: "+08:00" }], o).status, "pass", "23:59 Singapore");
  assert.equal(run("card_has", [{ day: "2026-11-20", op: "todo.create" }], o).status, "fail", "00:59 Tokyo is the next day");
  assert.equal(run("card_has", [{ changes: ["contactIds"], op: "schedule.update" }], o).status, "pass");
  assert.equal(run("card_has", [{ any: [{ op: "todo.update" }, { op: ["schedule.create", "todo.create"], people: ["C40"] }] }], o).status, "pass");
  assert.equal(run("card_has", { count: 1, items: [{ op: "todo.create" }] }, o).status, "fail", "two ops on the card");
  assert.equal(run("card_has", [{ op: "todo.create" }, { op: "todo.create" }], o).status, "fail", "each item needs an op of its own");
  assert.equal(run("card_has", [{ op: "todo.create" }], obs([])).status, "fail", "no card");
  assert.equal(run("card_has", [{ op: "todo.update", set: { plannedDate: "2026-11-19" }, target: "T42" }], obs([card([op("todo.update", "T42", { plannedDate: "2026-11-19" })])])).status, "pass");
});

test("answer_no_internals: budget, function and read-report talk fails in every result document; business words do not", () => {
  const bad = [
    "说明一下没读到的部分：本轮查询额度用完了，我没能统计。",
    "李薇的备注这一轮没读到（工具调用次数用尽）。",
    "按 list_contacts 的 total 一共 10 位。",
    "我查过的：佐藤健一的笔记 0 条、互动 0 条。",
    "函数返回的 total 是 534。",
    "件数を数える前に実行回数の上限に達しました。",
    "The memo to-do did not get created (I ran out of tool calls this turn).",
    "before this turn's read budget ran out",
    "上面这几位都是 has_phone=true。",
  ];
  for (const text of bad) assert.equal(run("answer_no_internals", true, obs([], ["第一轮正常", text])).status, "fail", text);
  const fine = [
    "预算区间、期望时间表、决策流程都要问。",
    "Acme Cloud is a collaboration tool.",
    "Call with Emily on Nov 13: she will send the spec.",
    "这周你有 5 件待办，其中 2 件已逾期。",
    "Julia presented the 2026 budget.",
    "会议时长你没说，我按 1 小时排的；具体用哪个会议工具你可以补充。",
  ];
  for (const text of fine) assert.equal(run("answer_no_internals", true, obs([], [text])).status, "pass", text);
  assert.equal(run("answer_no_internals", { allow: ["a budget used up (zh)"] }, obs([], ["这一轮能用的处理次数已经用完了。"])).status, "pass", "a case that hits the limit on purpose names the pattern it allows");
  assert.equal(run("answer_no_internals", { allow: ["a budget used up (zh)"] }, obs([], ["按 list_todos 的结果"])).status, "fail", "only that pattern");
});

test("dateRangesIn: the ranges an answer writes, and none from times or single dates", () => {
  const ranges = (text: string) => dateRangesIn(text, 2026).map((range) => `${range.from}..${range.to}`);
  assert.deepEqual(ranges("这周（11/16 周一–11/22 周日）"), ["2026-11-16..2026-11-22"]);
  assert.deepEqual(ranges("下周是 11 月 16 日到 22 日"), ["2026-11-16..2026-11-22"]);
  assert.deepEqual(ranges("来週（11月16日（月）〜22日（日））"), ["2026-11-16..2026-11-22"]);
  assert.deepEqual(ranges("next week (Mon, Nov 16 – Sun, Nov 22)"), ["2026-11-16..2026-11-22"]);
  assert.deepEqual(ranges("2026-11-16 to 2026-11-22"), ["2026-11-16..2026-11-22"]);
  assert.deepEqual(ranges("11/20 15:00–16:00；11/17 周二 18:00 截止；10:00–11:00"), []);
});

test("answer_week: a range written right after the week's word must be that week; required needs one", () => {
  const spec = [{ label: "next_week", range: ["2026-11-16", "2026-11-22"], required: true }];
  assert.equal(run("answer_week", spec, obs([], ["下周（11/16–11/22）下午基本都空。"])).status, "pass");
  assert.equal(run("answer_week", spec, obs([], ["下周（11/23–11/29）下午都空。"])).status, "fail");
  assert.equal(run("answer_week", spec, obs([], ["下周下午基本都空。"])).status, "fail", "required");
  assert.equal(run("answer_week", [{ label: "this_week", range: ["2026-11-16", "2026-11-22"] }], obs([], ["这周（11/16–11/22）最要紧的三件。如果你想看的是 11/9–11/15 刚过去那周，告诉我。"])).status, "pass", "a range offered as the other reading is not the week's");
  assert.equal(run("answer_week", [{ label: "this_week", range: ["2026-11-16", "2026-11-22"] }], obs([], ["这周（11/9–11/15）没有安排。"])).status, "fail");
  assert.equal(run("answer_week", [{ label: "this_week", range: [["2026-11-09", "2026-11-15"], ["2026-11-16", "2026-11-22"]] }], obs([], ["这周（11/9–11/15）没有安排。"])).status, "pass", "either reading");
  assert.equal(run("answer_week", [{ label: "next_week", range: ["2026-11-16", "2026-11-22"] }], obs([], ["Next week (Nov 16–22) is open in the afternoons."])).status, "pass");
});
