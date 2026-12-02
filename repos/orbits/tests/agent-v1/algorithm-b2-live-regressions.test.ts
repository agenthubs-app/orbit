/** Replays the actual first-layer shapes observed from DeepSeek, without paid calls. */
import assert from "node:assert/strict";
import test from "node:test";
import { runAgentGraph } from "../../features/agent-v1/graph/build";
import { deepseekStub, graphKit, json, part, recordAccessOf } from "./graph-kit";
import { contact, memo, platformEvent } from "./read-kit";

test("ALG-B2 missing prior boundary cannot be overwritten by the model-added memo read", async () => {
  const message = "我以前的人脉里，谁能帮我找到日本的销售渠道、SI 伙伴或制造业客户？";
  const model = deepseekStub([json({ language: "zh", plainChat: false, parts: [part({ sourceQuote: message, requiredCapabilities: ["contact.read", "memo.read", "view.recentInteraction", "fn.rank"], dataSources: ["orbit_records"], deliverable: "ranked_list", rank: { basis: "能帮我找到日本的销售渠道、SI 伙伴或制造业客户", within: "日本" } })] })]);
  const kit = graphKit(model.fetchImplementation);
  kit.deps.records = recordAccessOf({ records: [contact("actor:a", "new", "田中健一", { addedAt: "2026-11-14T00:00:00Z" }), memo("actor:a", "new-note", "田中有日本渠道", "2026-11-15T00:00:00Z", ["new"])], events: [] });
  const result = await runAgentGraph(kit.deps, kit.input(message));
  assert.match(result.text, /哪场活动|哪一天/u);
  assert.doesNotMatch(result.text, /田中健一/u);
  assert.equal(model.calls.length, 1, "no unfiltered answer generation");
});

test("ALG-B2 plain contact list plus attendance capability still filters by addedAt before the selected event", async () => {
  const message = "活动前就认识的人里谁做制造业？";
  const model = deepseekStub([json({ language: "zh", plainChat: false, parts: [part({ sourceQuote: message, requiredCapabilities: ["attendance.read", "contact.read"], dataSources: ["orbit_records"], deliverable: "list", readFilter: { text: "制造业" }, objectClues: [{ entity: "event", text: "活动", referenceId: "r1" }, { entity: "contact", text: "认识的人" }] })] })]);
  const kit = graphKit(model.fetchImplementation, { references: [{ id: "event:demo", name: "演示活动", type: "event" }] });
  kit.deps.records = recordAccessOf({ records: [contact("actor:a", "old", "木村真理", { addedAt: "2026-10-01T00:00:00Z", primaryIndustryId: "manufacturing_supply_chain" }), contact("actor:a", "new", "田中健一", { addedAt: "2026-11-14T10:00:00Z", primaryIndustryId: "manufacturing_supply_chain" }), contact("actor:a", "advisor", "高桥顾问", { addedAt: "2026-10-01T00:00:00Z", primaryIndustryId: "professional_services", notes: "制造业客户引荐" })], events: [platformEvent("event:demo", "演示活动", "2026-11-14T09:00:00Z", "东京")] });
  const result = await runAgentGraph(kit.deps, kit.input(message, { references: [{ id: "event:demo", type: "event" }] }));
  assert.match(result.text, /木村真理/u);
  assert.doesNotMatch(result.text, /田中健一|高桥顾问/u);
  assert.equal(model.calls.length, 1);
});

test("ALG-B2 recent investor list uses addedAt and role evidence rather than text search over contact names", async () => {
  const message = "最近一个月认识的投资人有哪些？";
  const model = deepseekStub([json({ language: "zh", plainChat: false, parts: [part({ sourceQuote: message, requiredCapabilities: ["contact.read"], dataSources: ["orbit_records"], deliverable: "list", readFilter: { text: "投资人", order: "newest", from: "2026-10-15", to: "2026-11-15" } })] })]);
  const kit = graphKit(model.fetchImplementation);
  kit.deps.records = recordAccessOf({ records: [contact("actor:a", "new", "周明远", { addedAt: "2026-11-01T00:00:00Z", role: "投资合伙人" }), contact("actor:a", "old", "旧投资人", { addedAt: "2026-09-01T00:00:00Z", role: "投资经理" })], events: [] });
  const result = await runAgentGraph(kit.deps, kit.input(message));
  assert.match(result.text, /周明远/u);
  assert.doesNotMatch(result.text, /旧投资人/u);
  assert.equal(model.calls.length, 1);
});

test("ALG-B2 who can introduce channels remains a contact ranking when the model omits the rank object", async () => {
  const message = "谁能介绍日本渠道？";
  const model = deepseekStub([json({ language: "zh", plainChat: false, parts: [part({ sourceQuote: message, requiredCapabilities: ["contact.read", "profile.read", "fn.rank"], dataSources: ["orbit_records"], deliverable: "ranked_list" })] })]);
  const kit = graphKit(model.fetchImplementation);
  kit.deps.records = recordAccessOf({ records: [contact("actor:a", "liu", "刘佳宁", { customTags: ["日本销售渠道"] })], events: [] });
  const result = await runAgentGraph(kit.deps, kit.input(message));
  assert.match(result.text, /刘佳宁/u);
  assert.equal(model.calls.length, 1);
});

test("ALG-B2 contact qualification searches ranking facts instead of only a narrow SI text search", async () => {
  const message = "我认识的人里有没有日本 SI 伙伴？";
  const model = deepseekStub([json({ language: "zh", plainChat: false, parts: [part({ sourceQuote: message, requiredCapabilities: ["contact.read"], dataSources: ["orbit_records"], deliverable: "list", readFilter: { text: "SI" } })] })]);
  const kit = graphKit(model.fetchImplementation);
  kit.deps.records = recordAccessOf({ records: [contact("actor:a", "nakamura", "中村拓也", { customTags: ["日本SI伙伴"] })], events: [] });
  const result = await runAgentGraph(kit.deps, kit.input(message));
  assert.match(result.text, /中村拓也/u);
  assert.equal(model.calls.length, 1);
});
