/**
 * v3 exit (round 2, item E; user decision 2026-12-03) — a phone number or e-mail address the user typed in this
 * conversation (this message or an earlier one of theirs) reaches the tool engine's model as typed; contact values that
 * come from stored records (a note's body, a contact field) stay withheld; the assistant's own words open nothing.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { CONTACT_METHOD_PLACEHOLDER } from "../../features/agent-v1/domains/contact/field-grants";
import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { A, contact, memo } from "./read-kit";
import { kitOf, modelStub } from "./v3exit-kit";

const allText = (body: { messages: { content: string | null }[] }) => body.messages.map((message) => message.content ?? "").join("\n");

test("a phone number typed in this message (zh / ja / en) reaches the model unmasked", async () => {
  for (const [message, value, locale] of [["网上搜一下 090-1234-5678 这个号码是谁的", "090-1234-5678", "zh"], ["03-5555-0101 は誰の番号？", "03-5555-0101", "ja"], ["whose number is +81-90-2222-3333?", "+81-90-2222-3333", "en"]] as const) {
    const stub = modelStub([[{ args: { language: locale, text: "ok" }, name: "reply" }]]);
    const kit = kitOf(stub.fetchImplementation);
    await runToolsTurn(kit.deps, kit.input(message, undefined, locale));
    const sent = allText(stub.bodies[0]);
    assert.ok(sent.includes(value), `${locale}: the typed value is sent`);
    assert.ok(!sent.includes(CONTACT_METHOD_PLACEHOLDER), `${locale}: nothing withheld`);
  }
});

test("an e-mail typed in an earlier user message of the conversation stays visible; the same value in the assistant's words alone opens nothing", async () => {
  const stub = modelStub([[{ args: { language: "zh", text: "好。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation);
  kit.deps.loadMessages = async () => [
    { createdAt: "2026-11-15T00:50:00.000Z", role: "user", text: "新联系人王芳，邮箱 wang.fang@example.cn" },
    { createdAt: "2026-11-15T00:50:05.000Z", role: "assistant", text: "好的，王芳的邮箱是 wang.fang@example.cn；另一个 li.lei@example.cn 是谁？" },
    { createdAt: "2026-11-15T01:00:00.000Z", role: "user", text: "把她公司也加上：青叶设计" },
  ] as never;
  await runToolsTurn(kit.deps, kit.input("把她公司也加上：青叶设计"));
  const sent = allText(stub.bodies[0]);
  assert.ok(sent.includes("wang.fang@example.cn"), "the value the user typed earlier is sent");
  assert.ok(!sent.includes("li.lei@example.cn"), "a value only the assistant wrote is withheld");
  assert.ok(sent.includes(CONTACT_METHOD_PLACEHOLDER));
});

test("contact values inside stored records stay withheld (a note's body), even in a turn where the user typed another number", async () => {
  const stub = modelStub([[{ args: { contact: "contact:contact:c40" }, name: "list_notes" }], [{ args: { language: "zh", text: "好。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation, { extra: [contact(A, "contact:c40", "周明", { primaryPhone: "080-7777-8888" }), memo(A, "note:m40", "周明说新手机是 080-7777-8888，邮箱 zhou@example.jp。", "2026-11-12T01:00:00.000Z", ["contact:c40"])] });
  await runToolsTurn(kit.deps, kit.input("周明的笔记；我的新号码是 070-1111-2222"));
  const sent = allText(stub.bodies[1]);
  assert.ok(sent.includes("周明说新手机是"), "the note was read and sent");
  assert.ok(sent.includes("070-1111-2222"), "the user's own number is sent");
  assert.ok(!sent.includes("080-7777-8888") && !sent.includes("zhou@example.jp"), "the stored values are not");
  assert.ok(sent.includes(CONTACT_METHOD_PLACEHOLDER));
});
