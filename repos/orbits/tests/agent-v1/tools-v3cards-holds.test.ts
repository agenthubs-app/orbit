/**
 * v3 cards — held items, batches and duplicates:
 * - a held new contact's options tell same-name people apart (company, title, place); the user's own words that it is
 *   another person (user_said_new) release the hold like the click does; a later turn's card then carries the earlier
 *   card's items and adds the released one;
 * - find_people's pick from the details (not the user's) keeps the logged-interaction hold;
 * - more than one card holds: the first CARD_ITEMS go on the card, the rest are named to the model and code tells the user;
 * - the duplicate check folds scripts (traditional / simplified) and hands to-dos in another writing system to the model.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { buildCardOperationList, type CardOperationIntent } from "../../features/agent/runtime/card-operations";
import type { AgentCardAccess } from "../../features/agent-v1/graph/deps";
import { carriedIntentOf } from "../../features/agent-v1/tools/cards";
import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { HANDLERS } from "../../features/agent-v1/tools/registry";
import { newToolTurn } from "../../features/agent-v1/tools/turn";
import type { ToolCardRecord } from "../../features/agent-v1/tools/writes";
import { boundContactReader } from "../../features/agent-v1/domains/contact/types";
import type { AgentActionOperationPayload } from "../../features/agent/runtime/contract";
import type { AgentActionPreviewContract } from "../../shared/contract/agent-v1";
import { ACTOR, contactWorld, memoryContactAccess } from "./contact-kit";
import { graphKit, recordAccessOf } from "./graph-kit";
import { contact, smallWorld, todo, A } from "./read-kit";
import { NOW, reply, scripted, type Call } from "./tools-v3cards-kit";

function contactsKit(extra: Parameters<typeof contactWorld>[0] = () => undefined, fetchImplementation: typeof fetch = (async () => new Response("{}")) as typeof fetch) {
  const world = contactWorld(extra);
  const access = memoryContactAccess(world);
  const kit = graphKit(fetchImplementation, { now: NOW, records: { ...recordAccessOf(world), contacts: access } });
  kit.deps.now = () => NOW;
  return { access, kit, world };
}

const turnIn = (kit: ReturnType<typeof graphKit>, requestId = "agreq_h") => newToolTurn(kit.deps, { actorId: ACTOR, locale: "zh", message: "x", requestId, sessionId: "session:a" }, "Asia/Tokyo");

/** A small ledger: freezes with the product's card operations, closes (supersede), revises, and lists the history with intents. */
function fakeLedger(access: ReturnType<typeof memoryContactAccess>) {
  const reader = { async read() { return null; }, contacts: boundContactReader(access, ACTOR) };
  const store = new Map<string, { ops: AgentActionOperationPayload[]; status: string }>();
  const previewOf = (requestId: string): AgentActionPreviewContract => ({ actionId: `card:${requestId}`, operations: store.get(requestId)!.ops.map((op) => ({ ...op, status: "pending", text: op.preview })), payloadHash: "h", revision: 1, status: store.get(requestId)!.status, summary: "", title: "card" }) as unknown as AgentActionPreviewContract;
  const cards: AgentCardAccess = {
    async freeze(input) {
      if (!store.has(input.requestId)) store.set(input.requestId, { ops: (await buildCardOperationList(reader, { actionId: `card:${input.requestId}`, intents: input.intents, locale: input.locale, revision: 1 })).operations, status: "awaiting_confirmation" });
      return previewOf(input.requestId);
    },
    async supersede(input) {
      const card = store.get(input.requestId);
      if (!card || card.status !== "awaiting_confirmation") return false;
      card.status = "expired";
      return true;
    },
  };
  const history = async (ids: readonly string[]): Promise<ToolCardRecord[]> => ids.filter((id) => store.has(id)).map((id) => {
    const card = store.get(id)!;
    return { intents: card.ops.map((op) => carriedIntentOf(op, card.ops)), operations: card.ops.map((op) => ({ capability: op.capability ?? "", status: card.status === "awaiting_confirmation" ? "pending" : "skipped", text: op.preview })), requestId: id, status: card.status, title: "card" };
  });
  return { cards, history, store };
}

test("held new contact: options say company, title and place (no two the same); the user's words (user_said_new) or the click release it", async () => {
  const { kit } = contactsKit((records) => records.push(contact(ACTOR, "contact:c47", "王强", { location: "上海", organization: "远帆物流", role: "运营" })));
  const turn = turnIn(kit);
  const held = (await HANDLERS.propose_contact(turn, { ops: [{ action: "create", company: "远帆物流", name: "王强", title: "仓储主管" }] })) as { held?: unknown[]; note: string };
  assert.equal(turn.intents.length, 0, "held, not on the card");
  const labels = turn.held[0].choices!.map((choice) => choice.label.zh);
  assert.equal(new Set(labels).size, labels.length, `labels differ: ${labels.join(" / ")}`);
  assert.ok(labels.includes("王强（远帆物流 · 运营经理）"), labels.join(" / "));
  assert.ok(labels.includes("王强（远帆物流 · 运营 · 上海）"), labels.join(" / "));
  assert.match(held.note + JSON.stringify(held.held), /user_said_new: true/u, "the model is told how the user's words release it");

  const words = turnIn(kit);
  await HANDLERS.propose_contact(words, { ops: [{ action: "create", company: "远帆物流", name: "王强", title: "仓储主管", user_said_new: true }] });
  assert.equal(words.intents.length, 1, "the user's own words release the hold");
  assert.equal(words.held.length, 0);

  const click = turnIn(kit);
  click.picked = { label: "都不是，新建一位" };
  await HANDLERS.propose_contact(click, { ops: [{ action: "create", company: "远帆物流", name: "王强", title: "仓储主管" }] });
  assert.equal(click.intents.length, 1, "the click releases it too");
});

test("import with a same-name row held, then the user's words: one card with the two earlier rows carried and the released row added", async () => {
  const { access, kit } = contactsKit();
  const ledger = fakeLedger(access);
  kit.deps.cards = ledger.cards;
  kit.deps.cardHistory = ledger.history;
  const rows = [{ action: "create", company: "远帆物流", name: "王强", title: "运营经理" }, { action: "create", company: "山手出版", name: "高桥凉", title: "营业" }, { action: "create", company: "东和商事", name: "森田葵", title: "采购" }];
  const first = scripted([[{ args: { ops: rows }, name: "propose_contact" }], reply("两位在卡上，王强要先确认。")]);
  kit.deps.fetchImplementation = first.fetchImplementation;
  const one = await runToolsTurn(kit.deps, { actorId: ACTOR, cardPrepared: false, locale: "zh", message: "把这几位导入联系人", references: [], requestId: "agreq_i1", sessionId: "session:a" } as never);
  assert.equal(one.clarifications.length, 1, "the held row's question");
  assert.deepEqual(one.actionPreview?.operations.map((op) => op.text), ["新增联系人「高桥凉」：山手出版 · 营业", "新增联系人「森田葵」：东和商事 · 采购"]);
  const second = scripted([[{ args: { ops: [{ ...rows[0], user_said_new: true }] }, name: "propose_contact" }], reply("王强按新的人加上了。")]);
  kit.deps.fetchImplementation = second.fetchImplementation;
  const two = await runToolsTurn(kit.deps, { actorId: ACTOR, cardPrepared: false, locale: "zh", message: "第一行的王强不是同一个人，也新建", references: [], requestId: "agreq_i2", sessionId: "session:a" } as never);
  assert.equal(ledger.store.get("agreq_i1")?.status, "expired", "the earlier card is closed");
  assert.deepEqual(two.actionPreview?.operations.map((op) => op.text), ["新增联系人「高桥凉」：山手出版 · 营业", "新增联系人「森田葵」：东和商事 · 采购", "新增联系人「王强」：远帆物流 · 运营经理"]);
  assert.equal(two.clarifications.length, 0, "not asked again");
  assert.match(two.text, /旧卡上保留下来的：「新增联系人「高桥凉」：山手出版 · 营业」、「新增联系人「森田葵」：东和商事 · 采购」。新加的：「新增联系人「王强」/u);
});

test("find_people's pick from the details is not the user's: logging a call with that person is still held; the user's click on them releases it", async () => {
  const helper = scripted(['{"pick":"c1","why":"the quote to-do"}', '{"pick":"c1","why":"the quote to-do"}']);
  const { kit } = contactsKit((records) => records.push(contact(ACTOR, "contact:c60", "小林美咲", { organization: "星汉精密", role: "采购" })), helper.fetchImplementation);
  const turn = turnIn(kit);
  turn.input.message = "记下小林今天来过电话";
  const found = (await HANDLERS.find_people(turn, { said: "小林" })) as { result: string; person: { ref: string }; user_confirmed?: boolean };
  assert.equal(found.result, "found");
  assert.equal(found.user_confirmed, false);
  const note = { ops: [{ body: "小林今天来过电话", interaction: { channel: "phone", day: "2026-11-15", direction: "incoming", people: [found.person.ref] }, people: [found.person.ref] }] };
  await HANDLERS.propose_note(turn, note);
  assert.equal(turn.intents.length, 0, "the logged call waits for the user");
  assert.equal(turn.held.length, 1);
  assert.equal(turn.held[0].choices!.length, 2);

  const clicked = turnIn(kit);
  clicked.input.message = "记下小林今天来过电话";
  clicked.picked = { label: "小林健", ref: found.person.ref };
  await HANDLERS.find_people(clicked, { said: "小林" });
  await HANDLERS.propose_note(clicked, note);
  assert.equal(clicked.intents.length, 1, "the user's click settles who it was");
});

test("more than fit on one card: the first ten are proposed, the rest named to the model; code says what is left (never that it is on the card)", async () => {
  const kit = graphKit((async () => new Response("{}")) as typeof fetch, { now: NOW, records: recordAccessOf(smallWorld()) });
  const turn = newToolTurn(kit.deps, { actorId: A, locale: "zh", message: "x", requestId: "agreq_b", sessionId: "session:a" }, "Asia/Tokyo");
  const ops = Array.from({ length: 14 }, (_, index) => ({ action: "create", title: `整理第 ${index + 1} 批资料` }));
  const result = (await HANDLERS.propose_todo(turn, { ops })) as { proposed_now: number; not_on_card: string[]; ok: boolean };
  assert.equal(result.ok, true);
  assert.equal(result.proposed_now, 10);
  assert.deepEqual(result.not_on_card, ["整理第 11 批资料", "整理第 12 批资料", "整理第 13 批资料", "整理第 14 批资料"]);
  assert.equal(turn.intents.length, 10);

  const frozen: CardOperationIntent[][] = [];
  const stub = scripted([[{ args: { ops }, name: "propose_todo" } as Call], reply("前 10 条放上卡了。")]);
  const loop = graphKit(stub.fetchImplementation, { now: NOW, records: recordAccessOf(smallWorld()) });
  loop.deps.cards = { async freeze(input) { frozen.push([...input.intents]); return { actionId: "c", operations: input.intents.map((intent, index) => ({ capability: intent.capability, operationId: `o${index}`, status: "pending", text: `item ${index + 1}` })), payloadHash: "h", revision: 1, status: "awaiting_confirmation", summary: "", title: "t" } as never; } };
  const answer = await runToolsTurn(loop.deps, { actorId: A, cardPrepared: false, locale: "zh", message: "这 14 件都建成待办", references: [], requestId: "agreq_b2", sessionId: "session:a" } as never);
  assert.equal(frozen.length, 1);
  assert.equal(frozen[0].length, 10);
  assert.match(answer.text, /一张确认卡最多放 10 项，还有 4 项没放上。先确认这张，再说「继续」/u);
});

test("duplicate to-dos: traditional / simplified are the same title; a to-do in another writing system goes to the model to judge; not_duplicate lets it through", async () => {
  const world = smallWorld();
  world.records.push(todo(A, "task:t90", "Send the interview panel list to Kobayashi", { relatedContactId: "contact:c17" }));
  const kit = graphKit((async () => new Response("{}")) as typeof fetch, { now: NOW, records: recordAccessOf(world) });
  const turn = newToolTurn(kit.deps, { actorId: A, locale: "zh", message: "x", requestId: "agreq_d", sessionId: "session:a" }, "Asia/Tokyo");
  const same = (await HANDLERS.propose_todo(turn, { ops: [{ action: "create", people: ["contact:contact:c17"], title: "給小林發修訂報價" }] })) as { already_open?: { ref: string }[] };
  assert.deepEqual(same.already_open?.map((item) => item.ref), ["todo:task:t42"], "the same title in traditional characters");
  const other = (await HANDLERS.propose_todo(turn, { ops: [{ action: "create", people: ["contact:contact:c17"], title: "给小林发面试官名单" }] })) as { other_language?: { ref: string; title: string }[]; error?: string };
  assert.deepEqual(other.other_language?.map((item) => item.ref), ["todo:task:t90"], "only the to-do in another writing system, for the model to judge");
  assert.match(String(other.error), /NOT proposed yet/u);
  assert.equal(turn.intents.length, 0);
  await HANDLERS.propose_todo(turn, { ops: [{ action: "create", not_duplicate: true, people: ["contact:contact:c17"], title: "给小林发面试官名单" }] });
  assert.equal(turn.intents.length, 1);
});
