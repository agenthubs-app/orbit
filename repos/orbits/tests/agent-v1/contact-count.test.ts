import assert from "node:assert/strict";
import test from "node:test";

import { runAgentGraph } from "../../features/agent-v1/graph/build";
import { byNode } from "./functions-kit";
import { deepseekStub, graphKit, json, part, recordAccessOf } from "./graph-kit";
import { contact, memo } from "./read-kit";

/**
 * 2026-12-01 live: 「我现在有几个人脉」 on an account with one contact and one note answered "no contacts were read" from the
 * note. A contact question naming no one reads the account's contacts (the list, counted), never notes in their place.
 */

const ACTOR = "actor:a";
const NOW = "2026-12-01T09:44:00.000Z";

function account() {
  return recordAccessOf({ events: [], records: [
    contact(ACTOR, "contact:card1", "佐藤健", { organization: "東京商事" }),
    memo(ACTOR, "note:n1", "明天去涩谷参加创业分享活动", "2026-10-25T01:00:00.000Z", ["contact:card1"]),
  ] });
}

test("「我现在有几个人脉」: the contacts are read and counted, the note is not read in their place", async () => {
  let materials = "";
  const message = "我现在有几个人脉";
  const model = deepseekStub(byNode({
    answer: (call) => {
      materials = call.user;
      return json({ segments: [{ cites: [], partId: "p1", text: "你现在有 1 位人脉。" }] });
    },
    understand: () => json({ parts: [part({ dataSources: ["orbit_records"], requiredCapabilities: ["contact.read"], sourceQuote: message })], plainChat: false }),
  }));
  const kit = graphKit(model.fetchImplementation, { now: NOW, records: account() });
  const result = await runAgentGraph(kit.deps, kit.input(message));
  assert.match(materials, /佐藤健/u, "the contact is in the materials");
  assert.doesNotMatch(materials, /涩谷/u, "the note is not read instead");
  const coverage = result.partResults[0].coverage ?? [];
  assert.deepEqual(coverage.map((item) => [item.kind, item.total]), [["contact", 1]]);
  assert.doesNotMatch(result.text, /没有读到|没有找到/u);
});

test("contacts named by the part's words (「東京商事的人脉有几个」) are narrowed by them", async () => {
  const records = recordAccessOf({ events: [], records: [
    contact(ACTOR, "contact:a1", "佐藤健", { organization: "東京商事" }),
    contact(ACTOR, "contact:a2", "王芳", { organization: "北辰咨询" }),
  ] });
  let materials = "";
  const message = "東京商事的人脉有几个";
  const model = deepseekStub(byNode({
    answer: (call) => {
      materials = call.user;
      return json({ segments: [{ cites: [], partId: "p1", text: "1 位。" }] });
    },
    understand: () => json({ parts: [part({ dataSources: ["orbit_records"], readFilter: { text: "東京商事" }, requiredCapabilities: ["contact.read"], sourceQuote: message })], plainChat: false }),
  }));
  const kit = graphKit(model.fetchImplementation, { now: NOW, records });
  const result = await runAgentGraph(kit.deps, kit.input(message));
  assert.match(materials, /佐藤健/u);
  assert.doesNotMatch(materials, /王芳/u);
  assert.equal(result.partResults[0].coverage?.find((item) => item.kind === "contact")?.total, 1);
});
