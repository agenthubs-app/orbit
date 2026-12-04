/**
 * v3b (1) — repeated text in the answer. The model's text beside the reply call is used whole only when the reply has
 * no words of its own (or as the fallback of a reply that was sent back); beside a reply with words, only what the
 * reply does not already say is kept, and an aside that re-words the reply is dropped. The assembled answer never
 * says a sentence twice (width, case, spaces and punctuation folded), and a question asked after the answer is not
 * also said in it. Made-up people and wording; zh / ja / en.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { asideToKeep, folded, sentencesOf, withoutRepeats } from "../../features/agent-v1/tools/repeats";
import { captureTrace } from "./graph-kit";
import { A, contact, memo } from "./read-kit";
import { kitOf, modelStub } from "./v3exit-kit";

const WORLD = [contact(A, "contact:z01", "周岚", { organization: "青石物流" }), memo(A, "note:z11", "和周岚聊了样品，她希望先寄两箱，下周再确认。", "2026-11-06T02:00:00.000Z", ["contact:z01"])];

const count = (haystack: string, needle: string) => folded(haystack).split(folded(needle)).length - 1;

/* ── asideToKeep ──────────────────────────────────────────────────────── */

test("zh: an aside that re-words the reply (other punctuation, one word changed) is dropped whole", () => {
  const aside = "上次和周岚的交流是 10 月 3 日（周五）的样品讨论：她希望先寄两箱，约定下周再确认。\n\n- 10 月 3 日：聊了样品，周岚希望先寄两箱。";
  const reply = "上次和周岚的交流是 10 月 3 日（周五）聊样品：她希望先寄两箱，约定下周再确认。\n- 10 月 3 日：聊了样品。周岚希望先寄两箱。";
  assert.deepEqual(asideToKeep(aside, reply).kept, "");
});

test("ja: an aside that repeats the reply in full-width forms is dropped", () => {
  const aside = "森さんとの最後のやり取りは１０月３日（金）の電話でした。見積もりの再送を頼まれています。";
  const reply = "森さんとの最後のやり取りは10月3日(金)の電話です。見積もりの再送を頼まれています。";
  assert.equal(asideToKeep(aside, reply).kept, "");
});

test("en: an aside that is the reply's own draft (case and punctuation aside) is dropped", () => {
  const aside = "Here are a few polite ways to ask: \"Could you resend the file when you get a chance?\" Giving a reason keeps it friendly.";
  const reply = "A polite request gives a reason. \"Could you resend the file when you get a chance?\" Giving a reason keeps it friendly, and a thank-you helps.";
  assert.equal(asideToKeep(aside, reply).kept, "");
});

test("a distinct fact beside the reply is kept once (zh conclusion, en detail), filler and empty lead-ins are not", () => {
  assert.equal(asideToKeep("大阪做物流的联系人只有三位。", "细节如下。").kept, "大阪做物流的联系人只有三位。");
  const kept = asideToKeep("Sure.\nThe draft is below:\n- Subject: Revised sample plan\n- Opening: Thank you for your time last week.", "Write to Mr Ito first; his reply decides the order date.").kept;
  assert.match(kept, /Subject: Revised sample plan/u);
  assert.match(kept, /The draft is below:/u, "a lead-in stays when what it leads into stays");
  assert.doesNotMatch(kept, /^Sure\./u, "filler goes");
  assert.equal(asideToKeep("内容如下：\n上次和周岚聊了样品。", "上次和周岚聊了样品。").kept, "", "a lead-in into nothing kept goes");
});

test("an aside mostly said already is a re-wording: its leftover sentence is not merged either", () => {
  const reply = "周岚有两条待办：寄样品（10 月 20 日截止）和确认报价（10 月 22 日截止）。寄样品更急。";
  const aside = "周岚有两条待办：寄样品（10 月 20 日截止）和确认报价（10 月 22 日截止）。寄样品更急一些。我看了她的记录。";
  assert.equal(asideToKeep(aside, reply).kept, "");
});

/* ── withoutRepeats ───────────────────────────────────────────────────── */

test("no sentence twice: zh / ja / en, folded for width, case and punctuation; a short sentence inside an earlier one goes", () => {
  const { blocks, dropped } = withoutRepeats([
    { text: "周岚下周三有空。", type: "conclusion" },
    { text: "周岚下周三有空！她上午在开会。", type: "paragraph" },
    { items: [{ text: "森さんは来週水曜が空いています。" }, { text: "森さんは来週水曜が空いています" }], type: "points" },
    { text: "Ito is free on Wednesday. ITO IS FREE ON WEDNESDAY!", type: "paragraph" },
    { text: "她上午在开会", type: "paragraph" },
  ]);
  assert.equal(dropped, 4);
  assert.deepEqual(blocks.map((block) => (block.type === "points" ? block.items.map((item) => item.text) : (block as { text: string }).text)), ["周岚下周三有空。", "她上午在开会。", ["森さんは来週水曜が空いています。"], "Ito is free on Wednesday."]);
});

test("a sentence that repeats the question asked after the answer goes; cards are untouched", () => {
  const { blocks } = withoutRepeats([
    { text: "有两件和周岚有关的事。要先处理哪一件？", type: "paragraph" },
    { items: [{ title: "寄样品", top: "10月20日" }] as never, shown: 1, type: "records" },
  ], ["要先处理哪一件？"]);
  assert.equal((blocks[0] as { text: string }).text, "有两件和周岚有关的事。");
  assert.equal(blocks[1].type, "records");
});

test("sentencesOf keeps quotes and brackets whole", () => {
  assert.deepEqual(sentencesOf("她说「明天见。再联系！」然后挂了。Fine. Next"), ["她说「明天见。再联系！」然后挂了。", "Fine.", "Next"]);
});

/* ── the turn ─────────────────────────────────────────────────────────── */

test("zh turn: a reply with words and a re-worded aside — the lead is said once, the aside is dropped (traced)", async () => {
  const trace = captureTrace();
  try {
    const stub = modelStub([
      [{ args: { contact: "contact:contact:z01" }, name: "list_notes" }],
      { calls: [{ args: { language: "zh", refs: ["memo:note:z11"], text: "最近一次是 11 月 6 日聊样品：周岚希望先寄两箱，下周再确认一次。\n- 先寄两箱。" }, name: "reply" }], text: "最近一次是 11 月 6 日（周五）的样品讨论：周岚希望先寄两箱，下周再确认一次。\n- 需要先寄两箱。" },
    ]);
    const kit = kitOf(stub.fetchImplementation, { extra: WORLD });
    const result = await runToolsTurn(kit.deps, kit.input("上次和周岚聊了什么"));
    assert.equal(count(result.text, "下周再确认一次"), 1);
    assert.equal(count(result.text, "两箱"), 2, "the lead's mention and the reply's own point, nothing from the aside");
    assert.ok(trace.events.some((event) => event.type === "tools.aside_text_dropped"));
  } finally {
    trace.restore();
  }
});

test("ja turn: the aside holds the draft the reply leaves out — kept once, before the reply's own text", async () => {
  const stub = modelStub([
    { calls: [{ args: { language: "ja", text: "最初に森さんへ送るのがよいと思います。" }, name: "reply" }], text: "件名：サンプル送付のご相談\n本文：先日はお時間をいただきありがとうございました。" },
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("森さんへのメールの書き出しを考えて", undefined, "ja"));
  assert.equal(count(result.text, "サンプル送付のご相談"), 1);
  assert.equal(count(result.text, "最初に森さんへ送るのがよいと思います"), 1);
  assert.ok(result.text.indexOf("件名") < result.text.indexOf("最初に"), "the aside comes where the model wrote it, before the reply");
});

test("en turn: the reply repeats its own lead later and its question in the text — each said once", async () => {
  const stub = modelStub([
    [{ args: { ask: { kind: "clarify", options: [{ label: "The sample shipment" }, { label: "The price check" }], question: "Which one did you mean?" }, language: "en", text: "Ito has two open matters. The sample shipment is due first.\nIto has two open matters!\nWhich one did you mean?" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("Handle the Ito thing", undefined, "en"));
  assert.equal(count(result.text, "Ito has two open matters"), 1);
  assert.equal(count(result.text, "Which one did you mean"), 1);
  assert.equal(result.status, "waiting_user");
});

test("an offer the text already says is not added again at the end", async () => {
  const stub = modelStub([
    [{ args: { ask: "要我再看看她的日程吗？", language: "zh", text: "周岚这周没有待办。要我再看看她的日程吗？" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("周岚这周有什么事"));
  assert.equal(result.status, "completed");
  assert.equal(count(result.text, "要我再看看她的日程吗"), 1);
});

test("a reply with no words still takes the aside whole (unchanged)", async () => {
  const stub = modelStub([
    [{ args: { contact: "contact:contact:z01" }, name: "list_notes" }],
    { calls: [{ args: { language: "zh", refs: ["memo:note:z11"] }, name: "reply" }], text: "周岚最近在谈样品。" },
  ]);
  const kit = kitOf(stub.fetchImplementation, { extra: WORLD });
  const result = await runToolsTurn(kit.deps, kit.input("周岚最近怎么样"));
  assert.equal((result.blocks[0] as { text: string }).text, "周岚最近在谈样品。");
});
