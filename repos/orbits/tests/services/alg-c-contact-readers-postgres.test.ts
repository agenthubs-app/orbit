import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {Pool} from "pg";
import {ORBIT_RECORDS_SCHEMA_SQL} from "../../shared/storage/migrations";
import {createPostgresLiveRecordStore} from "../../shared/storage/postgres-live-record-store";
import {createTaskRepository} from "../../features/tasks/repository";
import {createTaskService} from "../../features/tasks/service";
import {createTodoFollowupReaders} from "../../features/todo/followups";
import {readOpenPromiseContactIds} from "../../features/contacts/promise-source";
import {readGoalFallbackCandidates} from "../../features/contacts/storage/goal-fallback-reader";

const at = "2026-12-01T00:00:00.000Z";
test("ALG-C owned goal offers and real commitment provenance stay isolated in SQL", {skip: !process.env.ORBIT_LIFECYCLE_TEST_DATABASE_URL}, async () => {
  const url = new URL(process.env.ORBIT_LIFECYCLE_TEST_DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  const schema = `alg_c_${randomUUID().replaceAll("-", "")}`;
  const pool = new Pool({connectionString: url.toString(), max: 1, options: `-c search_path=${schema} -c statement_timeout=15000`});
  try {
    await pool.query(`create schema ${schema}`);
    await pool.query(ORBIT_RECORDS_SCHEMA_SQL);
    const store = createPostgresLiveRecordStore({client: pool});
    const put = (collectionName: string, recordId: string, userId: string, payload: Record<string, unknown>, deleted = false) => store.upsertRecord({workspaceId: "w", collectionName, recordId, userId, payload,
      sourceType: "manual", sourceId: recordId, evidenceIds: [], lifecycleState: deleted ? "deleted" : "active", createdAt: at, updatedAt: at});
    await put("contacts", "c", "a", {id: "c", publicProfile: {offering: ["Market channels"]}});
    await put("contacts", "foreign", "b", {id: "foreign", publicProfile: {offering: ["Market channels"]}});
    await put("contacts", "forged-account", "a", {accountId: "b", publicProfile: {offering: ["Market channels"]}});
    await put("contacts", "deleted", "a", {publicProfile: {offering: ["Market channels"]}}, true);
    await put("human_encounters", "enc", "a", {actorId: "a", contactId: "c", commitments: ["Send brief"]});
    await put("human_encounters", "foreign-enc", "b", {actorId: "b", contactId: "c", commitments: ["Foreign promise"]});
    const tasks = createTaskService({repository: createTaskRepository({store, workspaceId: "w"})});
    for (const [key, title, sourceNoteId] of [["promise", "Send brief", "note:enc"], ["manual", "Send brief", undefined], ["foreign", "Foreign promise", "foreign-enc"], ["suggested", "Call sometime", "note:enc"]]) {
      await tasks.create({actorId: "a", title: title!, relatedContactId: "c", category: "relationship", source: "manual", ...(sourceNoteId ? {sourceNoteId, sourceNoteVersion: 1} : {}), idempotencyKey: key!, now: at});
    }
    const readers = createTodoFollowupReaders({client: pool, workspaceId: "w", assertAllowed() {}});
    const page = await readers.task!({actorId: "a", date: "2026-12-02", timeZone: "Asia/Tokyo", cursor: null, limit: 20});
    assert.equal(page.entries.length, 4);
    assert.equal(page.entries.filter(entry => (entry.item as {isPromise?: boolean}).isPromise).length, 1);
    assert.deepEqual(await readOpenPromiseContactIds(pool, {workspaceId: "w", actorId: "a", contactIds: ["c"]}), ["c"]);
    const runtime = {client: pool, workspaceId: "w", customRead: async (input: {read: () => Promise<unknown>}) => input.read()};
    assert.deepEqual(await readGoalFallbackCandidates("a", runtime as never), [{id: "c", offering: ["Market channels"]}]);
    assert.deepEqual(await readOpenPromiseContactIds(pool, {workspaceId: "w", actorId: "b", contactIds: ["c"]}), []);
  } finally {await pool.query(`drop schema if exists ${schema} cascade`); await pool.end();}
});
