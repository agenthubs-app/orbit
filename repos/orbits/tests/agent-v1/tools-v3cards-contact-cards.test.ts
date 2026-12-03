/**
 * v3 (user decision 2026-12-03) — contact cards in the answer show the contact's stored phone / e-mail, written by code
 * at delivery; the model never receives them (not in a function result, not in the answer text the next turn's history
 * holds); a contact no function returned this turn gets nothing.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { memoryContactAccess } from "./contact-kit";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, smallWorld } from "./read-kit";
import { NOW, reply, scripted } from "./tools-v3cards-kit";

test("contact cards show the stored phone and e-mail; the model never receives them (this turn's calls, nor the next turn's history)", async () => {
  const world = smallWorld();
  const access = memoryContactAccess(world);
  const first = scripted([[{ args: { said: "小林健" }, name: "find_people" }], [{ args: { blocks: [{ text: "这是小林健。", type: "conclusion" }, { refs: ["contact:contact:c17"], type: "records" }], language: "zh" }, name: "reply" }]]);
  const kit = graphKit(first.fetchImplementation, { now: NOW, records: { ...recordAccessOf(world), contacts: access } });
  const messages: { role: "user" | "assistant"; text: string; createdAt: string }[] = [{ createdAt: NOW, role: "user", text: "小林健的资料" }];
  kit.deps.loadMessages = async () => [...messages];
  const one = await runToolsTurn(kit.deps, { actorId: A, cardPrepared: false, locale: "zh", message: "小林健的资料", references: [], requestId: "agreq_c1", sessionId: "session:a" } as never);
  const card = one.blocks.flatMap((block) => (block.type === "records" ? block.items : [])).find((item) => item.kind === "contact")!;
  assert.equal(card.sub, "电话 +81-90-0000-0000 · 邮箱 contact:c17@example.test", "the card shows what is stored");
  assert.ok(!one.text.includes("+81-90") && !one.text.includes("@example.test"), "never in the answer text");
  messages.push({ createdAt: NOW, role: "assistant", text: one.text }, { createdAt: NOW, role: "user", text: "他在哪家公司？" });
  const second = scripted([reply("北辰软件。")]);
  kit.deps.fetchImplementation = second.fetchImplementation;
  await runToolsTurn(kit.deps, { actorId: A, cardPrepared: false, locale: "zh", message: "他在哪家公司？", references: [], requestId: "agreq_c2", sessionId: "session:a" } as never);
  const sent = JSON.stringify([...first.bodies, ...second.bodies]);
  assert.ok(!sent.includes("+81-90-0000-0000") && !sent.includes("c17@example.test"), "no model input holds a stored contact method");

  // a contact the deny list holds, or one no function returned this turn, gets nothing
  const denied = scripted([[{ args: { said: "小林健" }, name: "find_people" }], [{ args: { blocks: [{ text: "这是小林健。", type: "conclusion" }, { refs: ["contact:contact:c17"], type: "records" }], language: "zh" }, name: "reply" }]]);
  const records = { ...recordAccessOf(world), contacts: access };
  const blocked = graphKit(denied.fetchImplementation, { now: NOW, records: { ...records, deniedReads: () => new Set(["contact:c17"]) } });
  const none = await runToolsTurn(blocked.deps, { actorId: A, cardPrepared: false, locale: "zh", message: "小林健的资料", references: [], requestId: "agreq_c3", sessionId: "session:a" } as never);
  assert.ok(!JSON.stringify(none.blocks).includes("+81-90-0000-0000"));
});
