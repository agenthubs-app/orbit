import assert from "node:assert/strict";
import test from "node:test";
import { rankCandidates } from "../../features/agent-v1/functions/rank";
import { ACTOR, contact, runFn } from "./functions-kit";
import { memo } from "./read-kit";
import { graded } from "./judgment-kit";
import { contactTieKeys } from "../../features/agent-v1/functions/contact-ties";
import { rankDomainOf } from "../../features/agent-v1/graph/nodes/functions";
import type { GraphPart } from "../../features/agent-v1/graph/state";

test("ALG-B4 structured field hits precede relationship strength, which precedes recency; irrelevant text adds no strength", () => {
  const base = { industry: null, tags: ["日本渠道"], rankingFacts: [], interactionCount: 1, lastInteraction: "2026-01-01" };
  const keys = (extra: Partial<typeof base> = {}) => contactTieKeys("日本渠道", { ...base, ...extra });
  assert.ok(keys({ tags: ["日本渠道", "日本渠道"] }).every((v, i) => v === keys()[i]), "repeated tags do not manufacture hits");
  assert.ok(keys({ industry: "日本渠道" })[0] > keys()[0], "industry adds a distinct structured source");
  const relationship = contactTieKeys("日本渠道", { ...base, rankingFacts: [{ kind: "relationship", text: "日本渠道" }] });
  const unrelated = contactTieKeys("日本渠道", { ...base, rankingFacts: [{ kind: "relationship", text: "无关文字".repeat(100) }] });
  assert.ok(relationship[3] > unrelated[3]);
  assert.equal(keys({ lastInteraction: "bad" }).at(-1), 0);
});

test("ALG-B4 an explicit note summary or named contact does not become a people search", () => {
  const message = "谁能介绍日本渠道？";
  const base = { route: "read", quote: [0, message.length], refs: [], capabilities: ["contact.read", "memo.read"], plan: { deliverable: "summary" } } as unknown as GraphPart;
  assert.equal(rankDomainOf(base, message), null);
  assert.equal(rankDomainOf({ ...base, plan: { deliverable: "list" }, refs: [{ entity: "contact", recordId: "named" }] } as GraphPart, message), null);
});

test("ALG-B4 ties: level first, then domain keys, then rule score; input order cannot break a tie", async () => {
  const candidates = [
    { id: "weak", ref: "contact:weak", words: "日本渠道日本市场", keys: [0, 99, 99] },
    { id: "old", ref: "contact:old", words: "日本", keys: [1, 2, 1] },
    { id: "recent", ref: "contact:recent", words: "日本", keys: [1, 2, 2] },
    { id: "relationship", ref: "contact:relationship", words: "日本", keys: [1, 3, 0] },
    { id: "structured", ref: "contact:structured", words: "日本", keys: [2, 0, 0] },
    { id: "partial", ref: "contact:partial", words: "日本", keys: [99, 99, 99] },
  ];
  for (const list of [candidates, [...candidates].reverse()]) {
    const result = await rankCandidates({ candidates: list, count: 6, field: null, natural: { direction: "asc", value: c => c.id }, time: [], timeZone: "Asia/Tokyo", topic: "日本渠道日本市场",
      tieBreak: c => c.keys,
      judge: async sent => ({ durationMs: 0, inputTokens: 0, rejected: 0, sent: true, unavailable: null, verdicts: new Map(sent.map(({ key, candidate }) => [key, { key, question: "match.level" as const, answer: candidate.id === "partial" ? "partial" as const : "match" as const, raw: "match", confidence: .9, expected: candidate.id === "weak" ? 2 : 1.8, fallback: false, reason: null, threshold: .6 }])) }),
    });
    assert.deepEqual(result.ordered.map(i => i.candidate.id), ["structured", "relationship", "recent", "old", "weak", "partial"]);
  }
});

test("ALG-B4 equal domain evidence falls back to rules, not confidence within a level; unavailable judgment preserves rules", async () => {
  const candidates = [{ id: "rule", ref: "contact:rule", words: "日本渠道" }, { id: "confidence", ref: "contact:confidence", words: "日本" }];
  const request = { candidates, count: 2, field: null, natural: { direction: "asc" as const, value: (c: typeof candidates[number]) => c.id }, time: [], timeZone: "Asia/Tokyo", topic: "日本渠道", tieBreak: () => [0] };
  const result = await rankCandidates({ ...request, judge: async sent => ({ durationMs: 0, inputTokens: 0, rejected: 0, sent: true, unavailable: null, verdicts: new Map(sent.map(({ key, candidate }) => [key, { key, question: "match.level" as const, answer: "match" as const, raw: "match", confidence: .9, expected: candidate.id === "confidence" ? 2 : 1.8, fallback: false, reason: null, threshold: .6 }])) }) });
  assert.deepEqual(result.ordered.map(i => i.candidate.id), ["rule", "confidence"]);
  assert.deepEqual((await rankCandidates({ ...request, tieBreak: () => [99] })).ordered.map(i => i.candidate.id), ["rule", "confidence"]);
});

for (const [language, question] of [
  ["zh", "谁能介绍日本渠道？"], ["zh", "谁能帮我找到日本渠道？"],
  ["ja", "日本の販路を紹介できるのは誰？"], ["ja", "日本の販路を探すのを手伝えるのは誰？"],
  ["en", "Who can introduce me to Japanese sales channels?"], ["en", "Who can help me find Japanese sales channels?"],
] as const) test(`ALG-B4 ${language}: ${question} without fn.rank routes to people despite memo.read`, async () => {
  const run = await runFn(question, [{ sourceQuote: question, dataSources: ["orbit_records"], deliverable: "list", requiredCapabilities: ["contact.read", "memo.read"] }], {
    language, memories: [], judge: () => graded(.01, .01, .98), world: { events: [], records: [
      ...["a", "b", "c", "d"].map(id => contact(ACTOR, id, `Candidate ${id}`, { customTags: ["日本渠道 Japanese sales channels 日本の販路"] })),
      memo(ACTOR, "n", "a note which is not the requested deliverable", "2026-11-01T00:00:00Z", ["a"]),
    ] },
  });
  const people = run.result.blocks.flatMap(b => b.type === "records" ? b.items.filter(i => i.kind === "contact") : []);
  assert.equal(people.length, 3, run.result.text);
  assert.ok(run.events.some(e => e.type === "fn.rank"));
  assert.ok(people.every(p => run.result.sourceRefs.includes(`contact:${p.id}`)));
});

test("ALG-B4 structured supply precedes seeking; real interactions precede recency and verbose unrelated notes", async () => {
  const message = "谁能介绍日本渠道？";
  const rows = [
    contact(ACTOR, "supply", "Supply", { publicProfile: { offering: ["日本渠道"] } }),
    contact(ACTOR, "seeking", "Seeking", { publicProfile: { seeking: ["日本渠道"] }, notes: "日本渠道".repeat(50) }),
    ...["old", "recent", "frequent"].map(id => contact(ACTOR, id, id, { customTags: ["日本渠道"] })),
    memo(ACTOR, "old-note", "日本渠道", "2026-11-01T00:00:00Z", ["old"], { interaction: { actualContactIds: ["old"], occurredOn: "2026-11-01" } }),
    memo(ACTOR, "recent-note", "日本渠道", "2026-11-10T00:00:00Z", ["recent"], { interaction: { actualContactIds: ["recent"], occurredOn: "2026-11-10" } }),
    memo(ACTOR, "freq-1", "日本渠道", "2026-10-01T00:00:00Z", ["frequent"], { interaction: { actualContactIds: ["frequent"], occurredOn: "2026-10-01" } }),
    memo(ACTOR, "freq-2", "日本渠道", "2026-10-01T00:00:00Z", ["frequent"], { interaction: { actualContactIds: ["frequent"], occurredOn: "2026-10-01" } }),
  ];
  const run = await runFn(message.replace("？", "，挑五位"), [{ sourceQuote: message.replace("？", "，挑五位"), dataSources: ["orbit_records"], deliverable: "ranked_list", requiredCapabilities: ["contact.read", "fn.rank"], rank: { basis: "日本渠道" } }], { memories: [], judge: () => graded(.01, .01, .98), world: { records: rows, events: [] } });
  assert.deepEqual(run.events.filter(e => e.type === "fn.rank").at(-1)?.listed, ["contact:supply", "contact:frequent", "contact:recent", "contact:old", "contact:seeking"]);
});
