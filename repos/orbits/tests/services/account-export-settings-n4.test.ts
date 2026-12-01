import assert from "node:assert/strict";
import test from "node:test";
import { runAccountExportOnce } from "../../features/account/data-rights/worker";
import { createAccountExportRecordStore, type AccountExportRecord } from "../../features/account/data-rights/records";
import { createAccountExportService } from "../../features/account/data-rights/service";
import { createAccountExportCategoryCountReader } from "../../features/account/data-rights/domain-reader";
import { createAccountExportSummaryGetHandler } from "../../features/account/data-rights/summary-handler";
import { createAccountExportLiveHandlers } from "../../features/account/data-rights/handlers";
import { redesignContractRoute } from "../../features/redesign-contracts/route";
import { accountExportSchema } from "../../shared/api-schema/account";
import type { TransactionalPostgresClient } from "../../shared/storage/transactional-postgres";

const now = new Date("2026-12-02T00:00:00Z");
function running(): AccountExportRecord {
  return { id: "export:1", actorId: "owner", scope: ["notes", "contacts"], mode: "selected", contactsFormat: "csv", status: "running", requestedAt: now.toISOString(), requestedDay: "2026-12-02", quotaCharged: true, version: 1, completedItems: 0, totalItems: 2, leaseToken: "lease", leaseUntil: new Date(now.getTime() + 120000).toISOString() };
}
function recordHarness(record = running()) {
  let value = record;
  const db = { async query(sql: string, params?: unknown[]) {
    if (sql.startsWith("select payload")) return { rows: params?.[3] === value.actorId ? [{ payload: structuredClone(value) }] : [] };
    if (sql.startsWith("update orbit_records")) {
      if (params?.[6] !== value.version) return { rows: [] };
      value = JSON.parse(String(params?.[4])); return { rows: [{ record_id: value.id }] };
    }
    return { rows: [] };
  }, async transaction<T>(work: (sql: unknown) => Promise<T>) { return work(db); } } as unknown as TransactionalPostgresClient;
  return { db, value: () => value, records: createAccountExportRecordStore({ db, workspaceId: "w", now: () => now }) };
}

test("N4 export persists exact identities in request order, zero counts, and rejects lease/order conflicts", async () => {
  const { records, value } = recordHarness();
  assert.equal(await records.markProgress("owner", "export:1", "lease", 1, { scope: "contacts", count: 7 }), false);
  assert.equal(await records.markProgress("owner", "export:1", "wrong", 1, { scope: "notes", count: 0 }), false);
  assert.equal(await records.markProgress("owner", "export:1", "lease", 1, { scope: "notes", count: 0 }), true);
  assert.deepEqual(value().categoryCounts, { notes: 0 });
  assert.deepEqual(value().scopeProgress, [{ scope: "notes", status: "complete", count: 0 }, { scope: "contacts", status: "running" }]);
  assert.equal(await records.markProgress("other", "export:1", "lease", 2, { scope: "contacts", count: 1 }), false);
  await records.markFailed("owner", "export:1", "lease", "system");
  assert.equal(value().scopeProgress?.[0].status, "complete");
  assert.equal(value().scopeProgress?.[1].status, "failed");
});

test("N4 worker counts actual archived rows; empty scopes complete and missing domains fail", async () => {
  const record = running(), progress: unknown[] = [];
  let failed = false, bytes: Buffer | null = null;
  const records = { async claimNext() { return { record, leaseToken: "lease" }; }, async markProgress(...args: unknown[]) { progress.push(args.slice(3)); return true; }, async markReady() { return true; }, async markFailed() { failed = true; return true; } } as unknown as ReturnType<typeof createAccountExportRecordStore>;
  const storage = { async put(_actor: string, _id: string, input: Buffer) { bytes = input; return "private"; }, async get() { return bytes; }, async delete() {} };
  assert.equal((await runAccountExportOnce({ records, storage, read: async (_actor, scope) => scope === "notes" ? [] : [{ id: "c" }] })).kind, "ready");
  assert.deepEqual(progress, [[1, { scope: "notes", count: 0 }], [2, { scope: "contacts", count: 1 }]]);
  progress.length = 0;
  assert.equal((await runAccountExportOnce({ records, storage, read: async () => null })).kind, "failed");
  assert.equal(failed, true); assert.deepEqual(progress, []);
});

test("N4 export read exposes stored counts and never invents old-job completion identities", async () => {
  const harness = recordHarness({ ...running(), categoryCounts: { notes: 0 }, scopeProgress: [{ scope: "notes", status: "complete", count: 0 }] });
  const service = createAccountExportService({ records: harness.records, storage: { async get() { return null; } }, secret: "test", now: () => now });
  const result = await service.get("owner", "export:1", new Request("http://localhost/api/account/exports"));
  assert.equal(result.kind, "found");
  if (result.kind === "found") assert.deepEqual(result.export.categoryCounts, { notes: 0 });
  assert.equal((await service.get("other", "export:1", new Request("http://localhost"))).kind, "not-found");
  const legacy = recordHarness();
  const old = createAccountExportService({ records: legacy.records, storage: { async get() { return null; } }, secret: "test" });
  const response = await old.get("owner", "export:1", new Request("http://localhost"));
  if (response.kind === "found") assert.equal(response.export.scopeProgress, undefined);
});

test("N4 preview uses actor-scoped SQL counts, canonical event counts, and returns true zeroes", async () => {
  const queries: { sql: string; params?: unknown[] }[] = [];
  let populated = true;
  const db = { async query(sql: string, params?: unknown[]) {
    queries.push({ sql, params });
    return { rows: sql.includes("to_regclass") ? [{ events: populated ? "event_ops_events" : null, memberships: populated ? "members" : null }]
      : sql.includes("canonical_history") ? [{ n: "3" }] : populated ? [{ scope: "contacts", n: "8" }, { scope: "events", n: "2" }, { scope: "goals", n: "2" }, { scope: "logs", n: "4" }, { scope: "steps", n: "1" }] : [] };
  } } as unknown as TransactionalPostgresClient;
  const read = createAccountExportCategoryCountReader({ db, workspaceId: "w", now: () => now });
  const summary = await read("owner");
  assert.deepEqual(summary.categoryCounts, { contacts: 8, events: 5, notes: 0, tasks: 0, plans: 7 });
  assert.deepEqual(summary.planBreakdown, { goals: 2, logs: 4 });
  assert.ok(queries.filter(q => !q.sql.includes("to_regclass")).every(q => q.params?.join() === "w,owner" && q.sql.includes("count(*)")));
  assert.match(queries[0].sql, /payload->'note'->>'accountId'=\$2/);
  assert.doesNotMatch(queries[0].sql, /limit 10001/);
  populated = false;
  assert.deepEqual((await read("owner")).categoryCounts, { contacts: 0, events: 0, notes: 0, tasks: 0, plans: 0 });
});

test("N4 summary HTTP succeeds without creating a job; export creation preserves 409", async () => {
  const summary = { categoryCounts: { contacts: 0, notes: 0, plans: 0, tasks: 0, events: 0 }, planBreakdown: { goals: 0, logs: 0 }, asOf: now.toISOString() };
  const get = createAccountExportSummaryGetHandler({ resolveActor: async () => ({ id: "owner" }), read: async actor => { assert.equal(actor, "owner"); return summary; } });
  const response = await get(); assert.equal(response.status, 200); assert.equal(response.headers.get("cache-control"), "private, no-store"); assert.deepEqual((await response.json()).data, summary);
  const service = { async create() { return { kind: "active" as const }; }, async list() { return []; }, async get() { return { kind: "not-found" as const }; } };
  const handler = createAccountExportLiveHandlers({ resolveActor: async () => ({ id: "owner", userId: "user", workspaceId: "w" }), resolveClaims: async () => ({ userId: "user", authenticatedAt: Date.now() }), service });
  const conflict = await handler.create(new Request("http://localhost/api/account/exports", { method: "POST", body: JSON.stringify({ scope: ["notes"], idempotencyKey: "n4" }) }));
  assert.ok("error" in conflict); if ("error" in conflict) assert.equal(conflict.error.code, "CONFLICT");
  const http = redesignContractRoute("account-lifecycle", accountExportSchema, request => handler.create(request));
  assert.equal((await http(new Request("http://localhost/api/account/exports", { method: "POST", body: JSON.stringify({ scope: ["notes"], idempotencyKey: "n4-http" }) }))).status, 409);
  assert.deepEqual(await handler.list(new Request("http://localhost")), { data: [] });
});
