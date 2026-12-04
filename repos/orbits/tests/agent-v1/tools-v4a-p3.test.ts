/**
 * v4a P3 (fallback only): a change that is not available here comes back from the function as a plain "cannot be done
 * here", with the instruction not to make another kind of record stand in for it; the fixed rules list what is not
 * available. No new write function. Made-up requests.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { systemPromptParts } from "../../features/agent-v1/tools/prompt";
import { newToolTurn, ToolArgumentError, type ToolTurn } from "../../features/agent-v1/tools/turn";
import { NOT_SUPPORTED, proposeMemoryOrRule, proposeNote, proposeSchedule, proposeTodo } from "../../features/agent-v1/tools/writes";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, schedule, smallWorld } from "./read-kit";

function turnOf(message: string): ToolTurn {
  const world = smallWorld();
  world.records.push(schedule(A, "personal:s20", "和小林的周会", "2026-11-18T02:00:00.000Z"));
  const kit = graphKit((async () => { throw new Error("no model"); }) as typeof fetch, { now: "2026-11-15T01:00:00.000Z", records: recordAccessOf(world) });
  return newToolTurn(kit.deps, { actorId: A, locale: "zh", message, requestId: "agreq_p3", sessionId: "session:a" }, "Asia/Tokyo");
}

async function refusal(run: (turn: ToolTurn) => Promise<unknown>, message: string): Promise<string> {
  const turn = turnOf(message);
  try {
    await run(turn);
  } catch (error) {
    assert.ok(error instanceof ToolArgumentError, String(error));
    assert.equal(turn.intents.length, 0, "nothing is on the card");
    return error.message;
  }
  throw new Error("expected a refusal");
}

const cases: { name: string; message: string; run: (turn: ToolTurn) => Promise<unknown> }[] = [
  { message: "把昨天那条笔记补一句：报价已确认", name: "changing an existing note", run: (turn) => proposeNote(turn, { ops: [{ action: "update", body: "报价已确认", title: "补充" }] }) },
  { message: "每周一提醒我看新活动", name: "a new scheduled task", run: (turn) => proposeMemoryOrRule(turn, { ops: [{ action: "create_rule", content: "每周一看新活动" }] }) },
  { message: "把田中加到和小林的周会里", name: "adding a person to an existing schedule item", run: (turn) => proposeSchedule(turn, { ops: [{ action: "update", people: ["contact:contact:c30"], ref: "schedule:personal:s20" }] }) },
  { message: "我去过 SaaS 定价研讨会", name: "marking an event attended", run: (turn) => proposeSchedule(turn, { ops: [{ action: "create", kind: "attendance", starts: "2026-11-14", title: "SaaS 定价研讨会" }] }) },
  { message: "把这条待办挂到 SaaS 定价研讨会上", name: "linking a to-do to an event", run: (turn) => proposeTodo(turn, { ops: [{ action: "update", event: "event:e103", ref: "todo:task:t42" }] }) },
];

for (const item of cases) {
  test(`not available: ${item.name} — said plainly, no stand-in record`, async () => {
    const message = await refusal(item.run, item.message);
    assert.ok(message.includes(NOT_SUPPORTED), message);
    assert.match(message, /Do NOT make another kind of record stand in for it/u);
  });
}

test("the fixed rules list what is not available and forbid a stand-in record (the same text every turn)", () => {
  const one = systemPromptParts({ locale: "zh", now: "2026-11-15T01:00:00.000Z", state: "", timeZone: "Asia/Tokyo" });
  const two = systemPromptParts({ locale: "en", now: "2026-12-01T01:00:00.000Z", state: "x", timeZone: "Europe/Paris" });
  assert.equal(one.fixed, two.fixed);
  assert.match(one.fixed, /Not available here: marking an event as attended \(我去过\)/u);
  assert.match(one.fixed, /Never make another kind of record \(a note, a memory entry, a to-do, a second schedule item\) stand in/u);
});
