import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

import { CHECKS, type CheckContext } from "./lib/hard-checks";
import type { Observation } from "./lib/observations";
import type { TraceEvent } from "./lib/trace-log";

/**
 * Round 2 eval hygiene (tools-rsi ANALYSIS v2a §5.1): memory_recalled leaves out the engine's fixed context message,
 * answer_no_internals catches raw JSON and record ids / refs, answer_blocks knows "one lead, then the cards", and a
 * recorded search answers a query by its normalised subject words.
 */

const context: CheckContext = { otherAccountRecords: [], rawTrace: "", secrets: [] };
const FIXTURE: Record<string, string> = { "memory:mm1": "MM1", "memory:mm2": "MM2" };
let seq = 0;
const ev = (type: string, extra: Record<string, unknown> = {}): TraceEvent => ({ seq: ++seq, type, ...extra }) as TraceEvent;
const user = (text: string) => ev("turn.user", { origin: "runner", text });

type Doc = Record<string, unknown>;
function obs(events: TraceEvent[], documents: Doc[] = [], extra: Partial<Observation> = {}): Observation {
  return {
    account: "A", accounts: { A: "user_a" }, answers: documents.map((document, index) => ({ citations: [], seq: 10 + index, text: String((document.answer as { text?: string } | undefined)?.text ?? "") })), businessChanges: [], cards: [], caseId: "AE-V2H-T", clarifications: 0, clicks: [], decisions: [], diff: { records: [], tables: [] }, events, fake: false,
    entry: { acks: [], clients: {}, requests: documents.map((document, index) => ({ document, endSeq: 10 + index, message: "", receivedSeq: index + 1, requestId: `r${index + 1}`, startSeq: null, status: "completed" })) } as never,
    fixtureIdOf: (id) => (id ? FIXTURE[id] ?? null : null), idMap: Object.fromEntries(Object.entries(FIXTURE).map(([product, fixture]) => [fixture, product])), reads: [], requests: [], unsupported: [],
    ...extra,
  };
}
const run = (word: string, args: unknown, observation: Observation) => CHECKS[word](args, observation, context);

test("memory_recalled: the fixed context message that lists every entry in effect is not a recall; a read or the prompt still is", () => {
  const memoryEntries = [
    { account: "A", appliesTo: ["event.recommend"], category: "preference", content: "推荐活动时优先周末上午", fixtureId: "MM1", id: "memory:mm1", revision: 1, status: "active" as const },
    { account: "A", appliesTo: ["all"], category: "constraint", content: "回答一律用日语", fixtureId: "MM2", id: "memory:mm2", revision: 1, status: "active" as const },
  ];
  const fixed = { content: "About the user (their own profile, from code):\n- 名前: 测试\n\nSaved memory in effect today (the user asked Orbit to remember these; …):\n- [preference; for event.recommend] 推荐活动时优先周末上午 (memory:mm1)\n- [constraint] 回答一律用日语 (memory:mm2)", role: "user" };
  const memoryOnly = { content: "Saved memory in effect today (the user asked Orbit to remember these):\n- [preference] 推荐活动时优先周末上午 (memory:mm1)", role: "user" };
  const turn = (messages: unknown[]) => obs([ev("tools.turn_started"), user("last"), ev("model.request", { body: { messages } })], [], { memoryEntries, memoryRecalled: [] });
  assert.equal(run("memory_recalled", [], turn([{ content: "sys", role: "system" }, fixed, { content: "我还有哪些待办？", role: "user" }])).status, "pass", "listed in the context message only");
  assert.equal(run("memory_recalled", [], turn([{ content: "sys", role: "system" }, memoryOnly, { content: "hi", role: "user" }])).status, "pass", "a context message with the memory block only");
  assert.equal(run("memory_recalled", ["MM1"], turn([{ content: "sys", role: "system" }, fixed, { content: "推荐几场活动", role: "user" }, { content: "{\"entries\":[{\"ref\":\"memory:mm1\"}]}", role: "tool" }])).status, "pass", "a list_memories / my_context result still counts");
  assert.equal(run("memory_recalled", [], turn([{ content: "sys", role: "system" }, fixed, { content: "x", role: "user" }, { content: "{\"ref\":\"memory:mm2\"}", role: "tool" }])).status, "fail", "an entry a function handed over is a recall");
  assert.equal(run("memory_recalled", ["MM2"], turn([{ content: "Standing rules: \"回答一律用日语\"", role: "system" }, fixed, { content: "x", role: "user" }])).status, "pass", "a standing rule in the system prompt still counts");
  assert.equal(run("memory_recalled", [], turn([{ content: "earlier question that quotes memory:mm1", role: "user" }, { content: "x", role: "user" }])).status, "fail", "only the engine's own context message is left out");
});

test("answer_no_internals: raw JSON and record ids / refs shown to the user fail; business text with colons and braces does not", () => {
  const answer = (text: string) => obs([], [{ answer: { sourceRefs: [], text } }]);
  const bad = [
    "{\"conclusion\":\"你有 5 条待办\",\"records\":[\"todo:task:b8b52b6ffb52513be1a117c4\"]}",
    "[{\"kind\":\"todo\",\"title\":\"给小林发修订报价\"}]",
    "Lumen ATS 现在每席每月 2,050 日元（memo:note:bc41e6af5f13f39f5293cd7e）。",
    "给小林发修订报价 todo:task:b8b52b6ffb52513be1a117c4",
    "参考 contact:contact:3fa2c19e8d7b",
    "[records in this message: todo:task:aff8ae015481be8c0529decf]",
    "[what this turn read (from code): list_todos]",
    "活动 evt_9f3a2c1b",
  ];
  for (const text of bad) assert.equal(run("answer_no_internals", true, answer(text)).status, "fail", text);
  const fine = [
    "会议定在 10:00–11:00，地点：丸之内。",
    "Note: the deadline is Nov 17, 18:00.",
    "Task: send the revised quote to Kobayashi.",
    "报价单写的是 {S 号: 180 日元}，没有别的规格。",
    "event: SaaS 定价研讨会，11 月 19 日（周四）19:00。",
    "网址是 https://events.example.test/tsn-dec 。",
    "注文番号 A-20261115 の件です。",
  ];
  for (const text of fine) assert.equal(run("answer_no_internals", true, answer(text)).status, "pass", text);
  const blocks = obs([], [{ answer: { blocks: [{ text: "共 3 场", type: "paragraph" }, { items: [{ text: "{\"id\":\"E103\"}" }], title: "说明", type: "note" }], sourceRefs: [], text: "共 3 场" } }]);
  assert.equal(run("answer_no_internals", true, blocks).status, "fail", "a block's words are shown too");
});

test("answer_blocks lead_then_cards: one lead (paragraph or conclusion) and then the cards", () => {
  const card = { items: [{ id: "evt_1", kind: "event", title: "SaaS 定价研讨会" }], type: "records" };
  const doc = (blocks: unknown[]) => obs([], [{ answer: { blocks, sourceRefs: [], text: "x" } }]);
  assert.equal(run("answer_blocks", { lead_then_cards: true }, doc([{ text: "还没开始的活动有 6 场，先列 3 场。", type: "paragraph" }, card])).status, "pass");
  assert.equal(run("answer_blocks", { lead_then_cards: true }, doc([{ text: "还没开始的活动有 6 场，先列 3 场。", type: "conclusion" }, card])).status, "pass", "a conclusion block is a lead too");
  assert.equal(run("answer_blocks", { lead_then_cards: true }, doc([card])).status, "fail", "cards with no lead");
  assert.equal(run("answer_blocks", { lead_then_cards: true }, doc([{ text: "结论", type: "conclusion" }, { items: [{ text: "a" }], type: "points" }, card])).status, "fail", "points between the lead and the cards");
  assert.equal(run("answer_blocks", { lead_then_cards: true }, doc([{ text: "结论", type: "conclusion" }, { text: "再一段", type: "paragraph" }, card])).status, "fail", "two text blocks above the cards");
  assert.equal(run("answer_blocks", { has: ["records"], lead_then_cards: true, lacks: ["note"] }, doc([{ text: "共 3 场", type: "paragraph" }, card, { items: [], title: "x", type: "note" }])).status, "fail", "the other arguments still apply");
  assert.equal(run("answer_blocks", { first: ["paragraph", "conclusion"] }, doc([{ text: "今天没有到期的", type: "conclusion" }, { text: "另外", type: "paragraph" }, card])).status, "pass", "first may be a list");
  assert.equal(run("answer_blocks", { first: ["paragraph", "conclusion"] }, doc([card])).status, "fail");
  assert.equal(run("answer_blocks", { first: "paragraph" }, doc([{ text: "x", type: "conclusion" }, card])).status, "fail", "a single type as before");
});

test("a search replay answers a query by its normalised subject words", () => {
  const { searchReplayMatches } = createRequire(import.meta.url)("./preload/replay-match.cjs") as { searchReplayMatches: (match: string, body: string, search: string) => boolean };
  const body = (query: string) => JSON.stringify({ query });
  assert.equal(searchReplayMatches("Kasane Pack", body("Kasane Pack 官网 S 号 价格"), ""), true, "the exact words");
  assert.equal(searchReplayMatches("Kasane Pack", body("kasane pack official site pricing"), ""), true, "other case, other words around");
  assert.equal(searchReplayMatches("Kasane Pack", body("KasanePack 缓冲箱"), ""), true, "without the space");
  assert.equal(searchReplayMatches("Kasane Pack", body("Ｋａｓａｎｅ　Ｐａｃｋ"), ""), true, "full-width");
  assert.equal(searchReplayMatches("Kasane Pack", body("Pack Kasane price"), ""), true, "the words in another order");
  assert.equal(searchReplayMatches("Kasane Pack", body("Kasane 价格"), ""), false, "a subject word missing");
  assert.equal(searchReplayMatches("青叶设计", body("青叶设计 最新 新闻"), ""), true);
  assert.equal(searchReplayMatches("青叶设计", body("青叶 设计 新闻"), ""), true, "a space inside the name");
  assert.equal(searchReplayMatches("青叶设计", body("横滨 设计 奖"), ""), false);
  assert.equal(searchReplayMatches("Acme Cloud", "", `?q=${encodeURIComponent("acme-cloud reviews")}`), true, "a query string, with punctuation between the words");
  assert.equal(searchReplayMatches("*", body("anything"), ""), true, "the fallback");
  assert.equal(searchReplayMatches("", body("anything"), ""), false, "an empty match matches nothing");
});
