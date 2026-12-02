import assert from "node:assert/strict";
import test from "node:test";
import { checkContactClaims } from "../../features/agent-v1/answer/contact-claims";
const contacts = [{ name: "刘佳宁", facts: ["Tags: 日本销售渠道", "Role: SI 伙伴"] }];
test("#7 generated denials are replaced with verifiable candidate facts in all reply languages", () => {
  for (const [language, text] of [["zh", "没有日本销售渠道的人。"], ["en", "No contacts have 日本销售渠道."], ["ja", "日本販売チャネルに関係する人はいません。"]] as const) {
    const facts = language === "ja" ? [{ name: "刘佳宁", facts: ["Tags: 日本販売チャネル"] }] : contacts;
    const checked = checkContactClaims(text, facts, language);
    assert.equal(checked.changed, true);
    assert.match(checked.text, /刘佳宁/u);
    assert.doesNotMatch(checked.text, /没有|No contacts|いません/u);
  }
});
test("#7 unrelated or unsupported denials stay unchanged; negative evidence is not turned into a positive claim", () => {
  assert.equal(checkContactClaims("没有物流行业的人。", contacts, "zh").changed, false);
  assert.equal(checkContactClaims("没有日本销售渠道的人。", [{ name: "刘佳宁", facts: ["没有日本销售渠道"] }], "zh").changed, false);
});

test("#7 graph delivery replaces a model denial that contradicts a contact tag and keeps the contact cited", async () => {
  const { graphKit, deepseekStub, json, part, recordAccessOf } = await import("./graph-kit");
  const { contact } = await import("./read-kit");
  const { runAgentGraph } = await import("../../features/agent-v1/graph/build");
  const message = "看看刘佳宁的资料，告诉我是否有日本销售渠道";
  const model = deepseekStub((call) => call.node === "understand" ? json({ parts: [part({ deliverable: "summary", dataSources: ["orbit_records"], objectClues: [{ entity: "contact", text: "刘佳宁" }], requiredCapabilities: ["contact.read"], sourceQuote: message })], plainChat: false }) : json({ segments: [{ partId: "p1", text: "没有日本销售渠道的人。", cites: [{ sourceRef: call.user.match(/s\d+/u)?.[0], sentenceIds: [1, 2] }] }] }));
  const kit = graphKit(model.fetchImplementation);
  kit.deps.records = recordAccessOf({ records: [contact("actor:a", "r1", "刘佳宁", { customTags: ["日本销售渠道"] })], events: [] });
  await kit.seeded;
  const result = await runAgentGraph(kit.deps, kit.input(message));
  assert.doesNotMatch(result.text, /没有日本销售渠道/u);
  assert.match(result.text, /刘佳宁|日本销售渠道/u);
  assert.ok(result.sourceRefs.includes("contact:r1"));
});
