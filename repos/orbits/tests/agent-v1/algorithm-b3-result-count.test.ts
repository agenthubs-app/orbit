import assert from "node:assert/strict";
import test from "node:test";
import { ACTOR, contact, runFn } from "./functions-kit";
import { graded } from "./judgment-kit";
import { broadContactQuery, contactCountSaidIn } from "../../features/agent-v1/functions/contact-result-count";
import { platformEvent } from "./read-kit";

const world = () => ({ events: [], records: Array.from({ length: 8 }, (_, i) => contact(ACTOR, `b3-${i}`, `候选${i}`, { addedAt: "2026-11-01T00:00:00Z", location: "东京", role: "销售总监", primaryIndustryId: "manufacturing_supply_chain", customTags: ["拓展日本市场", "expand into the Japanese market", "日本市場を開拓", "日文技术资料", "日本渠道"] })) });

async function check(message: string, rank: Record<string, unknown>, expected: number, language: "zh" | "ja" | "en" = "zh", readFilter?: Record<string, unknown>) {
  const run = await runFn(message, [{ sourceQuote: message, dataSources: ["orbit_records"], deliverable: "ranked_list", requiredCapabilities: ["contact.read", "fn.rank"], rank, ...(readFilter ? { readFilter } : {}) }], { language, world: world(), judge: () => graded(0.01, 0.01, 0.98), memories: [] });
  const ids = run.events.filter(e => e.type === "fn.rank").at(-1)?.listed as string[];
  assert.equal(ids?.length, expected, run.result.text);
  assert.equal(run.result.sourceRefs.filter(ref => ref.startsWith("contact:")).length, expected);
  const blocks = run.result.blocks?.filter(b => b.type === "records") ?? [];
  assert.equal(blocks.length, 1);
  const cards = blocks[0].items;
  assert.equal(cards.length, expected);
  assert.equal(blocks[0].shown, Math.min(expected, 5));
  assert.deepEqual(cards.map(c => c.id), ids.map(id => id.replace(/^contact:/u, "")));
  assert.match(run.result.text, new RegExp(`${expected}\\s*(?:位|人|contacts)`));
}

for (const [language, message, basis] of [
  ["zh", "最近认识的人里，谁能帮我拓展日本市场？", "帮我拓展日本市场"],
  ["ja", "知り合いの中で、日本市場を開拓するのを手伝えるのは誰？", "日本市場を開拓"],
  ["en", "Who among my contacts can help me expand into the Japanese market?", "expand into the Japanese market"],
] as const) {
  test(`ALG-B3 ${language}: generic goal → five, including model-inferred default count`, () => check(message, { basis, count: 3 }, 5, language, language === "zh" ? { from: "2026-10-15", to: "2026-11-15" } : undefined));
}

test("ALG-B3 industry condition → three", () => check("制造业的人里谁能帮我拓展日本市场？", { basis: "拓展日本市场", within: "制造业" }, 3));
test("ALG-B3 role condition → three", () => check("销售总监里谁能帮我拓展日本市场？", { basis: "拓展日本市场", within: "销售总监" }, 3));
test("ALG-B3 candidate region → three; a target market is not their location", () => check("东京的人里谁能帮我拓展日本市场？", { basis: "拓展日本市场", within: "东京" }, 3));
test("ALG-B3 specific need → three", () => check("谁讨论过日文技术资料，能帮我拓展日本市场？", { basis: "拓展日本市场" }, 3, "zh", { text: "日文技术资料" }));
test("ALG-B3 specific basis → three", () => check("谁能介绍日本渠道？", { basis: "介绍日本渠道" }, 3));
for (const [language, message, basis] of [
  ["zh", "帮我选两位能拓展日本市场的人", "拓展日本市场"],
  ["ja", "日本市場を開拓する人を2人選んで", "日本市場を開拓"],
  ["en", "Pick two contacts to expand into the Japanese market", "expand into the Japanese market"],
] as const) test(`ALG-B3 ${language}: explicit count wins over model count`, () => check(message, { basis, count: 5 }, 2, language));

test("ALG-B3 only membership is broad; unknown concrete criteria remain specific", () => {
  for (const within of ["活动前就认识的人", "最近认识的人", "在交流活动上认识的人", "イベントで知り合った人", "met at the event", "contacts before the event"]) {
    assert.equal(broadContactQuery({ within, hard: false }), true, within);
  }
  for (const basis of ["半导体封装", "日本 SI 伙伴", "联合参展和客户边界", "automotive supply chain", "日文技術資料"]) {
    assert.equal(broadContactQuery({ basis, hard: false }), false, basis);
  }
  assert.equal(broadContactQuery({ basis: "拓展日本市场", hard: true }), false);
});

test("ALG-B3 exact broad question keeps the selected event boundary and shows five old contacts", async () => {
  const message = "活动前就认识的人里，谁能帮我拓展日本市场？";
  const records = world().records;
  records.push(contact(ACTOR, "new", "活动后新增", { addedAt: "2026-11-14T00:00:00Z", customTags: ["拓展日本市场"] }));
  const run = await runFn(message, [{ sourceQuote: message, dataSources: ["orbit_records"], deliverable: "ranked_list", requiredCapabilities: ["contact.read", "event.read", "attendance.read", "fn.rank"], objectClues: [{ entity: "event", text: "活动", referenceId: "r1" }], rank: { basis: "能帮我拓展日本市场", within: "活动前就认识的人" } }], {
    references: [{ id: "event:b3", name: "交流会", type: "event" }],
    world: { records, events: [platformEvent("event:b3", "交流会", "2026-11-13T00:00:00Z", "东京")] },
    judge: () => graded(0.01, 0.01, 0.98), memories: [],
  });
  assert.equal(run.result.sourceRefs.filter(ref => ref.startsWith("contact:")).length, 5);
  assert.doesNotMatch(run.result.text, /活动后新增/u);
  assert.match(run.result.text, /挑了5位/u);
});

test("ALG-B3 an explicit seven is not capped at five", () => check("帮我挑七位能拓展日本市场的人", { basis: "拓展日本市场" }, 7));

test("ALG-B3 compound explicit counts stay grounded instead of becoming a default or trailing digit", () => {
  assert.equal(contactCountSaidIn("挑十五位", 5), 15);
  assert.equal(contactCountSaidIn("十五人選んで", 5), 15);
  assert.equal(contactCountSaidIn("Pick twelve contacts", null), 12);
  assert.equal(contactCountSaidIn("Pick twenty-one people", 1), 21);
  assert.equal(contactCountSaidIn("met in the last twelve days", null), null);
});
test("ALG-B3 an explicit twelve beats an inferred default three", () => check("Pick twelve contacts to expand into the Japanese market", { basis: "expand into the Japanese market", count: 3 }, 8, "en"));
