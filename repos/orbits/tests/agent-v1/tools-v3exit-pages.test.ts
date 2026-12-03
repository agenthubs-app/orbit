/**
 * v3 exit (round 2, item G) — page sizes by record size: a contacts page holds at most 30, a notes / interactions page
 * at most 15 (others 50), whatever limit the model asks for; the schemas say so; the note about items of a cut page is
 * phrased as what to do next, never as a limit the model would repeat to the user.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { shapeResult } from "../../features/agent-v1/tools/loop";
import { HANDLERS, READ_TOOLS } from "../../features/agent-v1/tools/registry";
import { limitOf, newToolTurn, PAGE_MAX } from "../../features/agent-v1/tools/turn";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, contact, memo, smallWorld } from "./read-kit";

const noModel = (): typeof fetch => (async () => {
  throw new Error("no model call expected");
}) as typeof fetch;

function turnWith(extra: ReturnType<typeof contact>[]) {
  const world = smallWorld();
  world.records.push(...extra);
  const kit = graphKit(noModel(), { now: "2026-11-15T01:00:00.000Z", records: recordAccessOf(world) });
  return newToolTurn(kit.deps, { actorId: A, locale: "zh", message: "x", requestId: "agreq_pages", sessionId: "session:a" }, "Asia/Tokyo");
}

test("limitOf: the default never above the kind's page, an asked limit cut to it", () => {
  assert.equal(limitOf(undefined, 20, PAGE_MAX.memo), 15);
  assert.equal(limitOf(50, 20, PAGE_MAX.contact), 30);
  assert.equal(limitOf(10, 20, PAGE_MAX.contact), 10);
  assert.equal(limitOf(80), 50);
  assert.equal(limitOf(undefined), 20);
});

test("list_contacts: a page holds at most 30 even when 50 are asked for; the cursor reads on", async () => {
  const turn = turnWith(Array.from({ length: 45 }, (_, index) => contact(A, `contact:p${String(index).padStart(2, "0")}`, `人${String(index).padStart(2, "0")}`)));
  const page = (await HANDLERS.list_contacts(turn, { limit: 50 })) as { items: unknown[]; total: number; next_cursor: string | null; complete: boolean };
  assert.equal(page.items.length, 30);
  assert.equal(page.complete, false);
  const next = (await HANDLERS.list_contacts(turn, { cursor: page.next_cursor, limit: 50 })) as { items: unknown[] };
  assert.equal(page.items.length + next.items.length, page.total);
});

test("list_notes and list_interactions: at most 15 per page", async () => {
  const notes = Array.from({ length: 25 }, (_, index) => memo(A, `note:n${String(index).padStart(2, "0")}`, `第 ${index} 篇`, new Date(Date.UTC(2026, 9, 1 + index)).toISOString(), ["contact:c17"]));
  const turn = turnWith(notes);
  const page = (await HANDLERS.list_notes(turn, { limit: 40 })) as { items: unknown[] };
  assert.equal(page.items.length, 15);
  const interactions = (await HANDLERS.list_interactions(turn, { limit: 40 })) as { items: unknown[] };
  assert.ok(interactions.items.length <= 15);
});

test("the schemas say each kind's page size", () => {
  const limit = (name: string) => String(((READ_TOOLS.find((tool) => tool.function.name === name)!.function.parameters as { properties: Record<string, { description?: string }> }).properties.limit ?? {}).description);
  assert.match(limit("list_contacts"), /1–30 \(default 20\)/u);
  assert.match(limit("list_notes"), /1–15 \(default 15\)/u);
  assert.match(limit("list_interactions"), /1–15 \(default 15\)/u);
  assert.match(limit("list_todos"), /1–50 \(default 20\)/u);
});

test("a cut page's note says what to do next — not 'too long', not a limit", async () => {
  const turn = turnWith(Array.from({ length: 30 }, (_, index) => contact(A, `contact:q${String(index).padStart(2, "0")}`, `长名${index}`, { organization: "公".repeat(150), role: "职".repeat(150) })));
  const page = await HANDLERS.list_contacts(turn, { limit: 30 });
  const shaped = JSON.parse(shapeResult("list_contacts", { limit: 30 }, page, 6_000).text) as { page_note?: string };
  assert.ok(shaped.page_note, "the page was cut");
  assert.match(shaped.page_note!, /follow from next_cursor/u);
  assert.doesNotMatch(shaped.page_note!, /too long|limit|not shown/u);
});
