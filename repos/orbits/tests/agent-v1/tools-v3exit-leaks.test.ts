/**
 * v3 exit (round 2, item B) — no leaks: a plain-text ending that is the reply's arguments is read as the reply (never
 * shown as JSON); record refs, code annotations and ref markup never reach the user (their refs become cards); earlier
 * answers go to the model as their own words, with code's note about them in the next user message instead.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { refsIn, replyArgsInText, stripInternals } from "../../features/agent-v1/tools/hygiene";
import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { A } from "./read-kit";
import { blocksInSync, kitOf, modelStub, shownWords } from "./v3exit-kit";

const INTERNAL = /contact:contact|memo:note|todo:task|\[records in this message|what this turn read|<\/?records>|<br>|\{"|"blocks"|"conclusion"/u;

test("stripInternals: refs, annotations and ref markup out, the words kept (zh / ja / en); times, dates and URLs untouched", () => {
  const zh = stripInternals("田中浩（contact:contact:63af4f06a63f517ac1177170）还欠两件事。\n[records in this message: contact:contact:63af4f06a63f517ac1177170, todo:task:b8b52b6ffb52513be1a117c4]");
  assert.equal(zh.text, "田中浩还欠两件事。");
  assert.deepEqual(zh.refs, ["contact:contact:63af4f06a63f517ac1177170", "todo:task:b8b52b6ffb52513be1a117c4"]);
  const ja = stripInternals("初めての編集者さんには丁寧な文面が無難です。\n\n<br>\n\n<records>\n・contact:contact:dc62e45fbc6a9800a5e27c41\n</records>");
  assert.equal(ja.text, "初めての編集者さんには丁寧な文面が無難です。");
  assert.deepEqual(ja.refs, ["contact:contact:dc62e45fbc6a9800a5e27c41"]);
  const en = stripInternals("You meet at 10:00-11:00 on 2026-11-20, see https://example.com/event:abc12345 for details.\nrecords\n- memo:note:m31");
  assert.equal(en.text, "You meet at 10:00-11:00 on 2026-11-20, see https://example.com/event:abc12345 for details.");
  assert.deepEqual(en.refs, ["memo:note:m31"]);
  assert.deepEqual(refsIn("schedule:10:00 and event:evt_9f3a2b1c"), ["event:evt_9f3a2b1c"]);
});

test("replyArgsInText: reply arguments written as text, with the words around them; none in ordinary text", () => {
  const found = replyArgsInText("好的。\n```json\n{\"conclusion\":\"已放进确认卡。\",\"blocks\":[{\"type\":\"paragraph\",\"text\":\"点确认才会改。\"}],\"ask\":null}\n```");
  assert.equal(found?.args.conclusion, "已放进确认卡。");
  assert.equal(found?.around, "好的。");
  assert.equal(replyArgsInText("会议在 {周三} 下午。"), null);
});

test("a plain-text ending that is the reply's JSON (zh) is read as the reply: no JSON shown, its cards made", async () => {
  const json = JSON.stringify({ ask: null, blocks: [{ text: "这条原定 11-18 做；另一条还开着。", type: "paragraph" }, { refs: ["todo:task:t42"], type: "records" }], conclusion: "我已把「给小林发修订报价」放到确认卡里，点确认后才会标为完成。" });
  const stub = modelStub([[{ args: { contact: "contact:contact:c17" }, name: "list_todos" }], { text: json }]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("小林那条标完成"));
  assert.equal(stub.bodies.length, 2, "taken as the reply, not sent back");
  assert.doesNotMatch(shownWords(result), INTERNAL);
  assert.equal((result.blocks[0] as { text: string }).text, "我已把「给小林发修订报价」放到确认卡里，点确认后才会标为完成。");
  assert.deepEqual(result.sourceRefs, ["todo:task:t42"]);
  assert.deepEqual(blocksInSync(result), []);
});

test("a plain-text answer that lists refs (ja: records + id lines; en: <records> tags) shows no id; the refs become cards", async () => {
  for (const [text, language] of [["春の展示会で名刺交換したのは小林さんです。\n\nrecords\n・memo:note:m31\n・contact:contact:c17", "ja"], ["Kobayashi is the one you met.\n<br>\n<records>\n- contact:contact:c17\n</records>", "en"]] as const) {
    const stub = modelStub([[{ args: { said: "小林" }, name: "find_people" }, { args: { contact: "contact:contact:c17" }, name: "list_notes" }], { text }, { text }]);
    const kit = kitOf(stub.fetchImplementation);
    const result = await runToolsTurn(kit.deps, kit.input(language === "ja" ? "展示会で会ったのは誰？" : "who did I meet?", undefined, language));
    assert.doesNotMatch(shownWords(result), INTERNAL, language);
    assert.ok(result.sourceRefs.includes("contact:contact:c17"), `${language}: the ref written in the text is a card`);
    assert.deepEqual(blocksInSync(result), [], language);
  }
});

test("a reply whose text copies a code annotation shows nothing of it", async () => {
  const stub = modelStub([[{ args: { contact: "contact:contact:c17" }, name: "list_notes" }], [{ args: { language: "zh", refs: ["memo:note:m31"], text: "小林最近在谈报价。\n[what this turn read (from code): list_notes(contact=contact:contact:c17) → 2]" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("小林最近怎么样"));
  assert.doesNotMatch(shownWords(result), INTERNAL);
  assert.match(result.text, /小林最近在谈报价。/u);
});

test("history: the earlier answer is the assistant's own words (no annotation, no card lines); code's note opens the next user message", async () => {
  const messages: { role: "user" | "assistant"; text: string; createdAt: string; id?: string; recordRefs?: string[] }[] = [];
  const first = modelStub([[{ args: { contact: "contact:contact:c17" }, name: "list_notes" }], [{ args: { language: "zh", refs: ["memo:note:m31", "memo:note:m32"], text: "小林有两篇笔记，都和报价有关。" }, name: "reply" }]]);
  const kit = kitOf(first.fetchImplementation);
  kit.deps.loadMessages = async () => [...messages];
  messages.push({ createdAt: "2026-11-15T01:00:00.000Z", role: "user", text: "小林的笔记" });
  const one = await runToolsTurn(kit.deps, { actorId: A, cardPrepared: false, locale: "zh", message: "小林的笔记", references: [], requestId: "agreq_h1", sessionId: "session:a" } as never);
  assert.ok(one.text.split("\n").some((line) => line.startsWith("・")), "the first answer's text version has card lines");
  messages.push({ createdAt: "2026-11-15T01:00:05.000Z", id: "assistant:agreq_h1", recordRefs: one.sourceRefs, role: "assistant", text: one.text });
  messages.push({ createdAt: "2026-11-15T01:01:00.000Z", role: "user", text: "第一篇说了什么" });
  const second = modelStub([[{ args: { language: "zh", refs: ["memo:note:m31"], text: "说的是报价初稿。" }, name: "reply" }]]);
  kit.deps.fetchImplementation = second.fetchImplementation;
  await runToolsTurn(kit.deps, { actorId: A, cardPrepared: false, locale: "zh", message: "第一篇说了什么", references: [], requestId: "agreq_h2", sessionId: "session:a" } as never);
  const body = second.bodies[0].messages;
  const earlier = body.find((message) => message.role === "assistant")!;
  assert.equal(earlier.content, "小林有两篇笔记，都和报价有关。", "only the assistant's own words");
  const current = String(body.at(-1)!.content);
  assert.match(current, /^\[Orbit's code, about your previous answer \(not the user's words\) — cards shown under it: .+ \| its records: memo:note:m3\d, memo:note:m3\d \| what this turn read \(from code\): list_notes\(contact=contact:contact:c17\) → 2\]\n第一篇说了什么$/u);
  assert.equal(body.length, 5, "system, context, earlier user, earlier answer, current — no extra message");
});
