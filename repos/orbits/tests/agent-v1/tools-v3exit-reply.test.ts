/**
 * v3 exit (round 2, item A) — reply robustness: ask as a string is the question; blocks as a string is parsed as ONE JSON
 * array (a broken one is sent back once with the reason, never cut to a prefix); a reply must have words (cards alone
 * are sent back once); a sent-back reply's side text opens the next one; a reply in the same step as a proposal that
 * failed or was held is sent back once; a proposal after the reply in the same step still runs.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { kitOf, modelStub } from "./v3exit-kit";

test("ask given as a string (zh / ja / en) is the question — no send-back for its shape", async () => {
  for (const [message, ask, language] of [["周五订会议室", "要不要顺便把田中也约上？", "zh"], ["金曜に会議室を予約", "田中さんも誘いますか？", "ja"], ["book a room on Friday", "Should I invite Tanaka too?", "en"]] as const) {
    const stub = modelStub([[{ args: { ask, language, text: language === "en" ? "The room booking is noted." : language === "ja" ? "会議室の件は承知しました。" : "订会议室的事记下了。" }, name: "reply" }]]);
    const kit = kitOf(stub.fetchImplementation);
    const result = await runToolsTurn(kit.deps, kit.input(message));
    assert.equal(stub.bodies.length, 1, `${language}: one model call, the string ask was not sent back`);
    assert.ok(result.text.endsWith(ask), `${language}: the question is in the answer`);
  }
});

test("blocks given as a string holding a valid JSON array are read whole — cards kept", async () => {
  const blocks = JSON.stringify([{ text: "小林さんのメモは2件あります。", type: "conclusion" }, { refs: ["memo:note:m31", "memo:note:m32"], type: "records" }]);
  const stub = modelStub([[{ args: { contact: "contact:contact:c17" }, name: "list_notes" }], [{ args: { blocks, language: "ja" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("小林さんのメモ", undefined, "ja"));
  assert.equal(stub.bodies.length, 2);
  assert.deepEqual(result.sourceRefs.sort(), ["memo:note:m31", "memo:note:m32"]);
  assert.equal(result.blocks[0].type, "conclusion");
});

test("blocks as a broken JSON string (an extra ]) is sent back once with the reason; the next reply is delivered whole", async () => {
  const broken = `[{"type":"conclusion","text":"Kobayashi has 2 notes."}],{"type":"records","refs":["memo:note:m31","memo:note:m32"]}]`;
  const stub = modelStub([
    [{ args: { contact: "contact:contact:c17" }, name: "list_notes" }],
    { calls: [{ args: { blocks: broken, language: "en" }, name: "reply" }], text: "Kobayashi has two notes from this week." },
    [{ args: { language: "en", refs: ["memo:note:m31", "memo:note:m32"], text: "Both are about the quote." }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("Kobayashi's notes?"));
  assert.equal(stub.bodies.length, 3, "sent back once");
  const error = stub.bodies[2].messages.filter((message) => message.role === "tool").at(-1)!;
  assert.match(String(error.content), /blocks was given as a string that is not valid JSON/u);
  assert.equal(result.sourceRefs.length, 2, "the records of the second reply are cards — nothing was cut away");
  assert.equal((result.blocks[0] as { text: string }).text, "Kobayashi has two notes from this week.", "the first reply's side text opens the answer");
});

test("a broken blocks string twice: everything it says is delivered (all texts and refs), never a prefix", async () => {
  const broken = `[{"type":"conclusion","text":"小林有两篇笔记。"},{"type":"paragraph","text":"都和报价有关。"}],{"type":"records","refs":["memo:note:m31","memo:note:m32"]}]`;
  const stub = modelStub([
    [{ args: { contact: "contact:contact:c17" }, name: "list_notes" }],
    [{ args: { blocks: broken, language: "zh" }, name: "reply" }],
    [{ args: { blocks: broken, language: "zh" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("小林的笔记"));
  assert.match(result.text, /小林有两篇笔记。/u);
  assert.match(result.text, /都和报价有关。/u);
  assert.equal(result.sourceRefs.length, 2, "the refs after the stray ] are not lost");
  assert.doesNotMatch(result.text, /[[\]{}"]/u);
});

test("cards alone are sent back once; the words of the next reply are delivered", async () => {
  const stub = modelStub([
    [{ args: { contact: "contact:contact:c17" }, name: "list_notes" }],
    [{ args: { language: "zh", refs: ["memo:note:m31"], text: "" }, name: "reply" }],
    [{ args: { language: "zh", refs: ["memo:note:m31"], text: "最近一篇是 11 月 12 日的报价初稿。" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("小林最近的笔记"));
  assert.equal(stub.bodies.length, 3);
  assert.match(String(stub.bodies[2].messages.filter((message) => message.role === "tool").at(-1)!.content), /the reply has no words/u);
  assert.equal(result.blocks[0].type, "conclusion");
  assert.equal(result.blocks.at(-1)!.type, "records");
});

test("cards alone twice: the cards go out under code's one-line lead (ja)", async () => {
  const stub = modelStub([
    [{ args: { contact: "contact:contact:c17" }, name: "list_notes" }],
    [{ args: { language: "ja", refs: ["memo:note:m31"] }, name: "reply" }],
    [{ args: { language: "ja", refs: ["memo:note:m31"] }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("小林さんの最新メモ", undefined, "ja"));
  assert.deepEqual(result.blocks.map((block) => block.type), ["conclusion", "records"]);
  assert.equal((result.blocks[0] as { text: string }).text, "該当する記録は次のとおりです。");
});

test("reply in the same step as a proposal that failed is sent back once — the answer then says what is not on the card", async () => {
  const stub = modelStub([
    [{ args: { ops: [{ action: "complete", ref: "todo:task:nope" }] }, name: "propose_todo" }, { args: { language: "zh", text: "已经放进确认卡了。" }, name: "reply" }],
    [{ args: { language: "zh", text: "没找到这条待办，所以没有放进确认卡。" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("把那条待办标完成"));
  assert.equal(stub.bodies.length, 2);
  assert.match(String(stub.bodies[1].messages.filter((message) => message.role === "tool").at(-1)!.content), /did not all go on the card/u);
  assert.match(result.text, /没有放进确认卡/u);
  assert.equal(kit.frozen.length, 0);
});

test("reply in the same step as a held proposal is sent back once (en); code then asks the held item's question", async () => {
  const stub = modelStub([
    [{ args: { language: "en", text: "Added Kobayashi Ken to the card." }, name: "reply" }, { args: { ops: [{ action: "create", company: "北辰软件", name: "小林健" }] }, name: "propose_contact" }],
    [{ args: { language: "en", text: "A contact with that name already exists, so I need to check first." }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("Add contact Kobayashi Ken at 北辰软件"));
  assert.equal(stub.bodies.length, 2, "the proposal after the reply in the same step ran, and its hold sent the reply back");
  assert.ok(stub.bodies[1].messages.some((message) => message.role === "tool" && /held, NOT on the card/u.test(String(message.content))), "the reply's result names the held item");
  assert.doesNotMatch(result.text, /Added Kobayashi Ken to the card/u);
  assert.equal(result.status, "waiting_user");
  assert.ok(result.clarifications[0].options.length >= 2, "the held item's own question and options");
});

test("a proposal written after the reply in the same step still goes on the card (it is no longer refused)", async () => {
  const stub = modelStub([[{ args: { language: "zh", text: "确认卡上有一条新待办：周五订会议室。" }, name: "reply" }, { args: { ops: [{ action: "create", planned_day: "2026-11-20", title: "订会议室" }] }, name: "propose_todo" }]]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("周五订会议室"));
  assert.equal(kit.frozen.length, 1);
  assert.ok(result.actionPreview);
});
