import assert from "node:assert/strict";
import test from "node:test";
import { runAgentGraph } from "../../features/agent-v1/graph/build";
import { contactCandidates } from "../../features/agent-v1/graph/nodes/functions";
import { rankCandidates } from "../../features/agent-v1/functions/rank";
import { graphKit, deepseekStub, json, part, recordAccessOf } from "./graph-kit";
import { contact, memo, platformEvent, WORKSPACE } from "./read-kit";
import { access, judgeStub, score, TEST_THRESHOLDS } from "./judgment-kit";
import type { MemoryRecord } from "../../features/agent-v1/domains/source";

const ACTOR = "actor:a";
async function find(message: string, records: MemoryRecord[], options: { event?: boolean; judge?: boolean; from?: string; to?: string } = {}) {
  const model = deepseekStub(() => json({ parts: [part({ dataSources: ["orbit_records"], deliverable: "ranked_list", rank: { basis: "日本销售渠道 SI 伙伴", count: 3 }, readFilter: { ...(options.from ? { from: options.from } : {}), ...(options.to ? { to: options.to } : {}) }, requiredCapabilities: ["contact.read", "fn.rank"], sourceQuote: message })], plainChat: false }));
  const kit = graphKit(model.fetchImplementation);
  kit.deps.records = recordAccessOf({ records, events: options.event ? [platformEvent("event:demo", "演示活动", "2026-11-14T09:00:00Z")] : [] });
  const judge = judgeStub(() => score(0, 0.99));
  kit.deps.judgment = options.judge ? access(judge.fetchImplementation) : { apiKey: null, thresholds: TEST_THRESHOLDS };
  await kit.seeded;
  return runAgentGraph(kit.deps, kit.input(message));
}

test("#12 no judgment model: rule hits retain rank and explain the recorded field, without pretending a semantic judgment", async () => {
  const result = await find("挑出能提供日本销售渠道的三个人", [contact(ACTOR, "r1", "刘佳宁", { notes: "日本销售渠道" }), contact(ACTOR, "r2", "罗诗雨", { role: "顾问" })]);
  assert.equal(result.sourceRefs[0], "contact:r1");
  assert.match(result.text, /记录字段：日本销售渠道/u);
  assert.doesNotMatch(result.text, /记录直接对得上/u);
});

test("#6 before an identified event filters by addedAt before ranking, even when newer contacts have stronger keywords", async () => {
  const result = await find("从演示活动前就认识的人里，挑能提供日本销售渠道的三个人", [
    contact(ACTOR, "old", "刘佳宁", { addedAt: "2026-11-01T00:00:00Z", customTags: ["销售渠道"] }),
    contact(ACTOR, "new", "新认识的人", { addedAt: "2026-11-14T09:00:00Z", customTags: ["日本销售渠道", "SI伙伴"] }),
  ], { event: true });
  assert.match(result.text, /刘佳宁/u);
  assert.doesNotMatch(result.text, /新认识的人/u);
});

test("#6 an event meeting channel and explicit recent window are hard conditions", async () => {
  const result = await find("最近在活动认识的人里，挑能提供日本销售渠道的三个人", [
    contact(ACTOR, "event", "活动认识", { addedAt: "2026-11-14T00:00:00Z", metKind: "event", customTags: ["日本销售渠道"] }),
    contact(ACTOR, "referral", "朋友介绍", { addedAt: "2026-11-14T00:00:00Z", metKind: "referral", customTags: ["日本销售渠道", "SI伙伴"] }),
    contact(ACTOR, "old", "以前认识", { addedAt: "2026-10-01T00:00:00Z", metKind: "event", customTags: ["日本销售渠道", "SI伙伴"] }),
  ], { from: "2026-11-01", to: "2026-11-15" });
  assert.match(result.text, /活动认识/u);
  assert.doesNotMatch(result.text, /朋友介绍|以前认识/u);
});

test("#5 summaries and profile supply/demand enter the pre-cut ranking; foreign and denied summaries never do", async () => {
  const records: MemoryRecord[] = Array.from({ length: 55 }, (_, i) => contact(ACTOR, `a${i}`, `普通联系人${i}`));
  records.push(contact(ACTOR, "target", "中村拓也", { publicProfile: { offering: ["日本销售渠道"], seeking: ["制造业客户"] } }));
  records.push({ collection: "connections", id: "connection", userId: ACTOR, workspaceId: WORKSPACE, payload: { contactId: "target", summary: "日本 SI 伙伴" } });
  records.push(memo(ACTOR, "communication", "日本销售渠道", "2026-11-14T00:00:00Z", ["target"], { summary: "销售渠道", interaction: { actualContactIds: ["target"], occurredOn: "2026-11-14", channel: "meeting", direction: "mutual", precision: "day" } }));
  const candidates = await contactCandidates(recordAccessOf({ records, events: [] }), ACTOR, false);
  const target = candidates.find((c) => c.id === "target")!;
  assert.match(target.words, /日本销售渠道/u);
  assert.match(target.words, /日本 SI 伙伴/u);
  const ranked = await rankCandidates({ candidates, count: 3, field: null, natural: { value: () => null, direction: "asc" }, time: [], timeZone: "Asia/Tokyo", topic: "日本销售渠道 SI 伙伴" });
  assert.equal(ranked.ordered[0].candidate.id, "target");
});

test("#7 judgment cannot deny a candidate's verifiable matching fields", async () => {
  const result = await find("挑出能提供日本销售渠道的三个人", [contact(ACTOR, "r1", "刘佳宁", { notes: "日本销售渠道" })], { judge: true });
  assert.match(result.text, /日本销售渠道/u);
  assert.doesNotMatch(result.text, /记录里看不出和这个主题直接相关|没有.*日本.*渠道|都没有直接相关|没有直接对上/u);
});

test("#6 vague prior/recent scope asks for a boundary instead of silently searching everyone", async () => {
  for (const message of ["以前的人脉里挑日本销售渠道的人", "最近认识的人里挑日本销售渠道的人"]) {
    const result = await find(message, [contact(ACTOR, "new", "不可擅自列出", { addedAt: "2026-11-15T00:00:00Z", customTags: ["日本销售渠道"] })]);
    assert.doesNotMatch(result.text, /不可擅自列出/u);
    assert.match(result.text, /哪场活动|哪一天|哪段日期/u);
  }
});

test("#6 a recent-interaction ordering must not be mistaken for when contacts were added", async () => {
  const { contactFilter } = await import("../../features/agent-v1/functions/contact-filter");
  const filter = contactFilter("按最近一次往来排序，挑三个人", { events: [], eventIds: [], now: "2026-11-15T00:00:00Z", midnight: (day) => `${day}T00:00:00Z` });
  assert.equal(filter.unresolved, null);
  assert.equal(filter.test({ addedAt: null }), true);
});

test("#5 ranking respects the record adapter deny list for contacts and relationship summaries", async () => {
  const records: MemoryRecord[] = [contact(ACTOR, "c", "允许"), contact(ACTOR, "blocked", "不可读取"), { collection: "connections", id: "hidden-summary", userId: ACTOR, workspaceId: WORKSPACE, payload: { contactId: "c", summary: "不可读取的日本渠道" } }];
  const access = recordAccessOf({ records, events: [] }, { denied: new Set(["blocked", "hidden-summary"]) });
  const candidates = await contactCandidates(access, ACTOR, false);
  assert.deepEqual(candidates.map((c) => c.id), ["c"]);
  assert.doesNotMatch(candidates[0].words, /不可读取/u);
});
