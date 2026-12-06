import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { Client } from "pg";
import { writeRumBatch } from "../../app/rum/rum-store";
import { runDailyRumCleanup } from "../../app/rum/rum-retention";

const connectionString = process.env.IL_RUM2_TEST_DATABASE_URL;
test("isolated local PostgreSQL: formal schema, precision, HTTP persistence and daily retention", { skip: !connectionString }, async () => {
  const url = new URL(connectionString!);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname), "local database required");
  assert.equal(url.pathname, "/orbit_il_rum2_test", "dedicated test database required");
  const client = new Client({ connectionString }); await client.connect();
  try {
    // Explicit test-only migration; no production URL or production runner.
    await client.query(readFileSync("shared/storage/migrations/20261207-web-vitals.sql", "utf8"));
    await client.query("CREATE TABLE IF NOT EXISTS orbit_selfhost_schedule(name text primary key,last_hour timestamptz not null)");
    await client.query("TRUNCATE web_vitals; DELETE FROM orbit_selfhost_schedule WHERE name='rum-cleanup'");
    const record = { metric: "content-ready", value: 123.4, rating: "good", route: "/app/home", navType: "soft", device: "desktop", build: "abcdef123456", ts: Date.now() };
    await writeRumBatch({ query: (sql, values) => client.query(sql, values as any[]) }, [record, { ...record, metric: "CLS", value: 0.037 }]);
    const rows = (await client.query("SELECT metric,value,cls_value FROM web_vitals ORDER BY id")).rows;
    assert.deepEqual(rows, [{ metric: "content-ready", value: "123.4", cls_value: null }, { metric: "CLS", value: null, cls_value: "0.037" }]);
    await client.query("UPDATE web_vitals SET created_at=now()-interval '91 days' WHERE metric='CLS'");
    const pool = { connect: async () => ({ query: (sql: string, values?: any[]) => client.query(sql, values), release() {} }) } as any;
    assert.equal(await runDailyRumCleanup(pool), true); assert.equal(await runDailyRumCleanup(pool), false);
    assert.equal((await client.query("SELECT count(*)::int AS n FROM web_vitals")).rows[0].n, 1);
    if (process.env.IL_RUM2_TEST_HTTP_URL) {
      const origin = new URL(process.env.IL_RUM2_TEST_HTTP_URL);
      assert.ok(["localhost", "127.0.0.1"].includes(origin.hostname));
      const response = await fetch(new URL("/api/rum", origin), { method: "POST", headers: { origin: origin.origin, "content-type": "application/json" }, body: JSON.stringify([{ ...record, navType: "navigate", build: "fedcba987654" }]), signal: AbortSignal.timeout(120000) });
      assert.equal(response.status, 204);
      let persisted = false;
      for (let n = 0; n < 40; n++) {
        persisted = (await client.query("SELECT count(*)::int AS n FROM web_vitals WHERE build='fedcba987654'")).rows[0].n === 1;
        if (persisted) break;
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      assert.equal(persisted, true, "HTTP 204 was followed by a real local insert");
    }
  } finally { await client.end(); }
});
