/**
 * v2 core (R1): a function result over the size limit is never cut inside a record. The page facts (complete, total,
 * returned, read_so_far, not_read_yet, next_cursor) come before the items; whole trailing items are dropped and
 * next_cursor reads on from the first item not shown, with the same function.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { shapeResult } from "../../features/agent-v1/tools/loop";
import { HANDLERS } from "../../features/agent-v1/tools/registry";
import { decodeCursor, encodeCursor, newToolTurn } from "../../features/agent-v1/tools/turn";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, contact, memo, smallWorld } from "./read-kit";

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

test("property: any clipped list still parses, keeps total, page facts before items, and a cursor to the first item not shown", () => {
  const random = seeded(7);
  for (let round = 0; round < 300; round += 1) {
    const count = 1 + Math.floor(random() * 50);
    const start = Math.floor(random() * 100);
    const items = Array.from({ length: count }, (_, index) => ({ body: "字".repeat(Math.floor(random() * 900)), name: `item ${index} "quoted" \\ ${"x".repeat(Math.floor(random() * 50))}`, ref: `contact:contact:g${index}` }));
    const total = start + count + Math.floor(random() * 200);
    const value = { complete: false, items, next_cursor: encodeCursor({ id: "offset", key: "offset", seen: start + count }), total };
    const args = start ? { cursor: encodeCursor({ id: "offset", key: "offset", seen: start }) } : {};
    const limit = 2_000 + Math.floor(random() * 12_000);
    const { text } = shapeResult("list_contacts", args, value, limit);
    assert.ok(text.length <= limit, `round ${round}: ${text.length} > ${limit}`);
    const parsed = JSON.parse(text) as { total: number; returned: number; items: { ref: string }[]; next_cursor: string | null; read_so_far?: number; not_read_yet?: number };
    assert.equal(parsed.total, total);
    assert.equal(parsed.returned, parsed.items.length);
    assert.deepEqual(parsed.items.map((item) => item.ref), items.slice(0, parsed.items.length).map((item) => item.ref), "whole items from the front, in order");
    assert.ok(parsed.next_cursor, "a partial page always carries a cursor");
    assert.equal(decodeCursor(parsed.next_cursor)?.seen, start + parsed.returned, "the cursor reads on from the first item not shown");
    assert.equal(parsed.read_so_far, start + parsed.returned);
    assert.equal(parsed.not_read_yet, total - start - parsed.returned);
    const keys = Object.keys(parsed);
    assert.ok(keys.indexOf("total") < keys.indexOf("items") && keys.indexOf("next_cursor") < keys.indexOf("items"));
  }
});

test("a non-list result over the limit stays valid JSON (arrays and long strings cut, never mid-record)", () => {
  const value = { days: Array.from({ length: 60 }, (_, index) => ({ busy: [{ title: "会".repeat(200) }], day: `2026-12-${index}` })), note: "n".repeat(5000) };
  const { text } = shapeResult("free_time", {}, value, 3000);
  assert.ok(text.length <= 3000);
  const parsed = JSON.parse(text) as { days: unknown[]; days_not_shown?: number };
  assert.ok(parsed.days.length < 60 && parsed.days_not_shown! > 0);
});

function noModel(): typeof fetch {
  return (async () => {
    throw new Error("no model");
  }) as typeof fetch;
}

test("keyset listing (notes): the cursor of a clipped page reads on from the first note not shown", async () => {
  const world = smallWorld();
  world.records = world.records.filter((record) => !(record.collection === "notes" && record.userId === A));
  for (let index = 0; index < 40; index += 1) world.records.push(memo(A, `note:long${String(index).padStart(2, "0")}`, `${index} ${"长".repeat(390)}`, new Date(Date.UTC(2026, 9, 1 + index)).toISOString(), ["contact:c17"]));
  const kit = graphKit(noModel(), { now: "2026-11-15T01:00:00.000Z", records: recordAccessOf(world) });
  const turn = newToolTurn(kit.deps, { actorId: A, locale: "zh", message: "笔记", requestId: "agreq_clip", sessionId: "session:a" }, "Asia/Tokyo");
  // v3 exit: a notes page holds at most 15; a smaller size limit still cuts it
  const first = await HANDLERS.list_notes(turn, { limit: 50 });
  assert.equal((first as { items: unknown[] }).items.length, 15, "a notes page holds at most 15");
  const shaped = JSON.parse(shapeResult("list_notes", { limit: 50 }, first, 4_000).text) as { total: number; returned: number; items: { ref: string }[]; next_cursor: string; complete: boolean };
  assert.equal(shaped.total, 40);
  assert.equal(shaped.complete, false);
  assert.ok(shaped.returned > 0 && shaped.returned < 15);
  const next = (await HANDLERS.list_notes(turn, { cursor: shaped.next_cursor, limit: 50 })) as { items: { ref: string }[] };
  const all = (first as { items: { ref: string }[] }).items.map((item) => item.ref);
  assert.equal(next.items[0].ref, all[shaped.returned], "the next page starts at the first note that was not shown");
  assert.equal(new Set([...shaped.items.map((item) => item.ref), ...next.items.map((item) => item.ref)]).size, shaped.items.length + next.items.length, "nothing repeated");
});

test("offset listing (contacts): the cursor of a clipped page reads on from the first contact not shown", async () => {
  const world = smallWorld();
  for (let index = 0; index < 50; index += 1) world.records.push(contact(A, `contact:many${String(index).padStart(2, "0")}`, `联系人${String(index).padStart(2, "0")}`, { organization: "公".repeat(120), role: "职".repeat(120) }));
  const kit = graphKit(noModel(), { now: "2026-11-15T01:00:00.000Z", records: recordAccessOf(world) });
  const turn = newToolTurn(kit.deps, { actorId: A, locale: "zh", message: "联系人", requestId: "agreq_clip2", sessionId: "session:a" }, "Asia/Tokyo");
  const first = (await HANDLERS.list_contacts(turn, { limit: 50 })) as { items: { ref: string }[]; total: number };
  const shaped = JSON.parse(shapeResult("list_contacts", { limit: 50 }, first, 6_000).text) as { returned: number; next_cursor: string; total: number };
  assert.equal(shaped.total, first.total);
  assert.ok(shaped.returned < first.items.length);
  const next = (await HANDLERS.list_contacts(turn, { cursor: shaped.next_cursor, limit: 50 })) as { items: { ref: string }[] };
  assert.equal(next.items[0].ref, first.items[shaped.returned].ref);
});
