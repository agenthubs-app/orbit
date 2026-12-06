import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createRumStore, writeRumBatch } from "../../app/rum/rum-store";
import { runDailyRumCleanup, RUM_RETENTION_SQL } from "../../app/rum/rum-retention";

test("batch insert is parameterized and preserves CLS scale in its own numeric column", async () => {
  const records = [{ metric: "CLS", value: 0.037, route: "/app/home" }, { metric: "LCP", value: 123.4, route: "/app/home" }];
  const calls: any[] = [];
  await writeRumBatch({ query: async (...args) => { calls.push(args); } }, records);
  assert.equal(calls.length, 1); assert.deepEqual(JSON.parse(calls[0][1][0]), records);
  assert.match(calls[0][0], /jsonb_to_recordset\(\$1::jsonb\)/);
  const sql = readFileSync("shared/storage/migrations/20261207-web-vitals.sql", "utf8");
  assert.match(sql, /value numeric\(10,1\)/); assert.match(sql, /cls_value numeric\(10,3\)/);
  assert.match(sql, /\(route,metric,created_at\)/);
});
test("failed writes are dropped with a cooldown and no retries; pending memory is bounded", async t => {
  t.mock.method(console, "error", () => {});
  let now = 0, calls = 0;
  let release!: () => void;
  const store = createRumStore(() => ({ query: async () => { calls++; if (calls === 1) await new Promise<void>(r => { release = r; }); throw Error("offline"); } }), () => now);
  const first = store.write([{ metric: "LCP" }]);
  for (let n = 0; n < 100; n++) void store.write(Array(20).fill({ metric: "CLS" }));
  release(); await first; assert.equal(calls, 1);
  await store.write([{ metric: "LCP" }]); assert.equal(calls, 1);
  now = 60001; await store.write([{ metric: "LCP" }]); assert.equal(calls, 2);
});
test("daily cleanup uses 90 days, durable daily deduplication, lock/release; failures never mark success", async () => {
  for (const mode of ["due", "already", "locked", "failure"] as const) {
    const calls: string[] = []; let released = false;
    const pool = { connect: async () => ({ query: async (sql: string) => {
      calls.push(sql);
      if (sql === RUM_RETENTION_SQL && mode === "failure") throw Error("db unavailable");
      return { rows: sql.includes("pg_try") ? [{ locked: mode !== "locked" }] : sql.includes("date_trunc") ? [{ due: mode !== "already", day: new Date() }] : [] };
    }, release: () => { released = true; } }) } as any;
    if (mode === "failure") await assert.rejects(runDailyRumCleanup(pool));
    else assert.equal(await runDailyRumCleanup(pool), mode === "due");
    assert.equal(released, true);
    assert.equal(calls.some(s => s.startsWith("INSERT")), mode === "due");
    assert.equal(calls.includes(RUM_RETENTION_SQL), mode === "due" || mode === "failure");
  }
  assert.match(RUM_RETENTION_SQL, /created_at < now\(\) - interval '90 days'/);
});
