/**
 * D1 (b): no second confirmation card for the same item — the duplicate to-do check of v5g / v5h as ported in v7c
 * (an eval case: "add it again" must point at the to-do that exists). Tests taken from tools-v7c-duplicate, unchanged.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { emptySessionState } from "../../features/agent-v1/context/session-state";
import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { HANDLERS } from "../../features/agent-v1/tools/registry";
import { newToolTurn } from "../../features/agent-v1/tools/turn";
import { duplicateShownFor } from "../../features/agent-v1/tools/writes";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, smallWorld, todo } from "./read-kit";
import { kitOf, modelStub, NOW } from "./v3exit-kit";


/** The trace events of a run (through the eval hook the product's emitTrace already serves). */
async function traced<T>(run: () => Promise<T>): Promise<{ events: Record<string, unknown>[]; result: T }> {
  const holder = globalThis as { __orbitAgentEval?: unknown };
  const previous = holder.__orbitAgentEval;
  const events: Record<string, unknown>[] = [];
  holder.__orbitAgentEval = { emit: (event: Record<string, unknown>) => events.push(event) };
  try {
    return { events, result: await run() };
  } finally {
    holder.__orbitAgentEval = previous;
  }
}

const KOBAYASHI = "contact:contact:c17";
const TANAKA = "contact:contact:c30";
const SAME_TODO = { action: "create", people: [KOBAYASHI], title: "给小林发修订报价" };

/* ── H1: the gate remembers across turns, per contact ──────────────── */

test("H1: turn 1 shows the duplicate → turn 2 elsewhere → turn 3 the user insists: not_duplicate is taken and the card is proposed", async () => {
  const history: { role: string; text: string }[] = [];
  const stub = modelStub([
    // turn 1: the model proposes the to-do; the check shows the open one; the model tells the user
    [{ args: { ops: [SAME_TODO] }, name: "propose_todo" }],
    [{ args: { language: "zh", text: "已经有一条相同的待办：给小林发修订报价（11月18日）。" }, name: "reply" }],
    // turn 2: something else
    [{ args: { language: "zh", text: "好的。" }, name: "reply" }],
    // turn 3: the user says to add it anyway — the model sets not_duplicate at once
    [{ args: { ops: [{ ...SAME_TODO, not_duplicate: true }] }, name: "propose_todo" }],
    [{ args: { language: "zh", text: "好的，另建一条，请在卡片上确认。" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  kit.deps.loadMessages = async () => [...history] as never;
  const say = async (message: string, answer: (text: string) => void) => {
    const result = await runToolsTurn(kit.deps, kit.input(message));
    history.push({ role: "user", text: message }, { role: "assistant", text: result.text });
    answer(result.text);
    return result;
  };
  const first = await say("加个待办：给小林发修订报价", () => undefined);
  assert.equal(first.actionPreview, null, "turn 1: no card, the open one was shown");
  assert.equal(kit.frozen.length, 0);
  const afterFirst = await kit.sessionState.get(A, "session:a");
  assert.equal(afterFirst?.toolTurns?.at(-1)?.duplicateShownFor?.length, 1, "the contact is in turn 1's memo");
  await say("对了，明天天气怎么样？", () => undefined);
  const { events, result: third } = await traced(() => say("我知道已经有了，还是另建一条", () => undefined));
  assert.ok(third.actionPreview, "turn 3: the card is proposed");
  assert.equal(kit.frozen.length, 1);
  assert.deepEqual(kit.frozen[0].map((intent) => intent.capability), ["todo.create"]);
  assert.ok(events.some((event) => event.type === "tools.not_duplicate_after_earlier_turn"));
  assert.ok(!events.some((event) => event.type === "tools.not_duplicate_before_check"));
});

test("H1: a duplicate shown for one contact does not let another contact's duplicate through", async () => {
  const world = smallWorld();
  world.records.push(todo(A, "task:t50", "给田中发修订版", { relatedContactId: "contact:c30" }));
  const kit = graphKit((async () => new Response("{}")) as typeof fetch, { now: NOW, records: recordAccessOf(world) });
  const turnOf = (requestId: string) => newToolTurn(kit.deps, { actorId: A, locale: "zh", message: "x", requestId, sessionId: "session:a" }, "Asia/Tokyo");
  // an earlier turn showed 小林's open to-do
  const earlier = turnOf("agreq_h1_1");
  await HANDLERS.propose_todo(earlier, { ops: [SAME_TODO] });
  const shown = duplicateShownFor(earlier);
  assert.equal(shown.length, 1);
  const state = emptySessionState("session:a", NOW);
  state.toolTurns = [{ asked: false, at: NOW, duplicateShownFor: shown, reads: [], refs: [], requestId: "agreq_h1_1" }];
  // now: not_duplicate for 田中 (never shown) is still checked; for 小林 it counts
  const now = turnOf("agreq_h1_2");
  now.sessionState = state;
  const other = (await HANDLERS.propose_todo(now, { ops: [{ action: "create", not_duplicate: true, people: [TANAKA], title: "给田中发修订版" }] })) as { already_open?: { ref: string }[] };
  assert.equal(other.already_open?.[0].ref, "todo:task:t50", "another contact's duplicate is shown, not let through");
  assert.equal(now.intents.length, 0);
  const later = turnOf("agreq_h1_3");
  later.sessionState = state;
  await HANDLERS.propose_todo(later, { ops: [{ ...SAME_TODO, not_duplicate: true }] });
  assert.equal(later.intents.length, 1, "the contact shown earlier: the item goes on the card");
  // the same request id (a retry of that turn) does not count as an earlier turn
  const retry = turnOf("agreq_h1_1");
  retry.sessionState = state;
  await HANDLERS.propose_todo(retry, { ops: [{ ...SAME_TODO, not_duplicate: true }] });
  assert.equal(retry.intents.length, 0);
});

/* ── H2: the message when not_duplicate came before the check ───────── */

test("H2: not_duplicate set before the check showed the to-do gets its own message; a plain duplicate keeps the old one", async () => {
  const kit = graphKit((async () => new Response("{}")) as typeof fetch, { now: NOW, records: recordAccessOf(smallWorld()) });
  const turnOf = (requestId: string) => newToolTurn(kit.deps, { actorId: A, locale: "zh", message: "x", requestId, sessionId: "session:a" }, "Asia/Tokyo");
  const gated = (await HANDLERS.propose_todo(turnOf("agreq_h2_1"), { ops: [{ ...SAME_TODO, not_duplicate: true }] })) as { already_open?: { ref: string }[]; error?: string };
  assert.equal(gated.already_open?.[0].ref, "todo:task:t42");
  assert.match(String(gated.error), /^NOT proposed yet/u);
  assert.match(String(gated.error), /You set not_duplicate before this check showed the open to-do/u);
  assert.match(String(gated.error), /already been told it exists \(in this message or earlier in the conversation\) and still wants a separate one, call propose_todo again now with not_duplicate: true/u);
  const plain = (await HANDLERS.propose_todo(turnOf("agreq_h2_2"), { ops: [SAME_TODO] })) as { error?: string };
  assert.doesNotMatch(String(plain.error), /You set not_duplicate/u);
  assert.match(String(plain.error), /Only if the user clearly wants a separate one/u);
});


test("not_duplicate set before the check showed the open to-do: checked anyway; after it was shown it lets the item through", async () => {
  const kit = graphKit((async () => new Response("{}")) as typeof fetch, { now: NOW, records: recordAccessOf(smallWorld()) });
  const turn = newToolTurn(kit.deps, { actorId: A, locale: "zh", message: "x", requestId: "agreq_g", sessionId: "session:a" }, "Asia/Tokyo");
  const op = { action: "create", not_duplicate: true, people: ["contact:contact:c17"], title: "给小林发修订版报价" };
  const first = (await HANDLERS.propose_todo(turn, { ops: [op] })) as { already_open?: { ref: string }[]; error?: string };
  assert.equal(first.already_open?.[0].ref, "todo:task:t42", "the open to-do is shown first");
  assert.match(String(first.error), /NOT proposed/u);
  assert.equal(turn.intents.length, 0);
  await HANDLERS.propose_todo(turn, { ops: [op] });
  assert.equal(turn.intents.length, 1, "the user still wants another one: it goes on the card");
});
