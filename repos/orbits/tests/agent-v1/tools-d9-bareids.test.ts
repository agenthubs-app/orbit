/**
 * D9: a record id the model passes without its ref prefix ("t43" for "todo:task:t43") is tried as given and with the
 * kind's record prefix (task: / note: / contact: / personal:), in in_ids and in one-record reads. Ids that already carry
 * a prefix, and ids stored without one, are read as before. Records are the shared test kit's.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { listContacts } from "../../features/agent-v1/tools/contacts";
import { idCandidates, listNotes, listTodos, readOne } from "../../features/agent-v1/tools/records";
import { newToolTurn, type ToolTurn } from "../../features/agent-v1/tools/turn";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, contact, memo, smallWorld, todo } from "./read-kit";

function turnOf(): ToolTurn {
  const world = smallWorld();
  world.records.push(
    contact(A, "contact:c40", "佐藤健一", { organization: "北辰软件" }),
    contact(A, "c41", "Emily Chen", { organization: "Brightwave" }),
    memo(A, "note:m50", "和小林见面吃饭。", "2026-11-08T03:00:00.000Z", ["contact:c17"]),
    todo(A, "task:t43", "约 Emily 喝咖啡", { dueAt: "2026-11-10T09:00:00.000Z" }),
  );
  const kit = graphKit((async () => { throw new Error("no model in these tests"); }) as typeof fetch, { now: "2026-11-15T01:00:00.000Z", records: recordAccessOf(world) });
  return newToolTurn(kit.deps, { actorId: A, locale: "zh", message: "测试", requestId: "agreq_t", sessionId: "session:a" }, "Asia/Tokyo");
}

test("idCandidates: a bare id gets the kind's prefix as a second try; a prefixed id or an unknown kind stays one", () => {
  assert.deepEqual(idCandidates("t43", "todo"), ["t43", "task:t43"]);
  assert.deepEqual(idCandidates("m50", "memo"), ["m50", "note:m50"]);
  assert.deepEqual(idCandidates("p1", "schedule"), ["p1", "personal:p1"]);
  assert.deepEqual(idCandidates("task:t43", "todo"), ["task:t43"]);
  assert.deepEqual(idCandidates("evt_1", "event"), ["evt_1"]);
});

test("list_todos / list_notes: in_ids with the bare id finds the record, like the full ref", async () => {
  const turn = turnOf();
  for (const in_ids of [["todo:task:t43"], ["t43"], ["task:t43"]]) {
    const result = await listTodos(turn, { in_ids, status: "all" });
    assert.equal(result.total, 1, JSON.stringify(in_ids));
    assert.match(JSON.stringify(result), /todo:task:t43/u);
  }
  for (const in_ids of [["memo:note:m50"], ["m50"]]) {
    const result = await listNotes(turn, { in_ids });
    assert.equal(result.total, 1, JSON.stringify(in_ids));
  }
  assert.equal((await listTodos(turn, { in_ids: ["nope"], status: "all" })).total, 0);
});

test("list_contacts and readOne: bare ids, prefixed ids and ids stored without a prefix all read", async () => {
  const turn = turnOf();
  const contacts = await listContacts(turn, { in_ids: ["c40", "contact:c41"] });
  assert.equal(contacts.total, 2);
  assert.equal((await readOne(turn, "todo", "t43"))?.ref, "todo:task:t43");
  assert.equal((await readOne(turn, "todo", "task:t43"))?.ref, "todo:task:t43");
  assert.equal((await readOne(turn, "contact", "c41"))?.ref, "contact:c41");
  assert.equal(await readOne(turn, "todo", "nope"), null);
});
