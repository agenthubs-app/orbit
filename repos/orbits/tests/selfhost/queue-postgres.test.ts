import test from "node:test";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { createPostgresQueue, QUEUE_SCHEMA } from "../../shared/runtime-target/postgres-queue";
import { runHourlyMaintenance } from "../../shared/runtime-target/scheduler";

const connectionString = process.env.ORBIT_SELFHOST_TEST_DATABASE_URL;
if (connectionString && (!['localhost','127.0.0.1'].includes(new URL(connectionString).hostname) || !new URL(connectionString).pathname.includes('selfhost_01_test'))) {
  throw new Error("Use only an explicitly named local selfhost_01_test database");
}

test("PostgreSQL queue and hourly scheduler", { skip: !connectionString }, async t => {
  const pool = new Pool({ connectionString, max: 8 });
  const queue = createPostgresQueue(pool);
  try {
    await pool.query(QUEUE_SCHEMA);
    await pool.query("TRUNCATE orbit_selfhost_jobs,orbit_selfhost_queue_dedupe,orbit_selfhost_schedule");
    await t.test("concurrent idempotent sends persist one job, even after completion", async () => {
      const sent = await Promise.all(Array.from({ length: 12 }, () => queue.enqueue("test", { fingerprint: "unchanged" }, { idempotencyKey: "same" })));
      assert.equal(new Set(sent.map(x => x.messageId)).size, 1);
      const claimed = await Promise.all([queue.claim("test", 360), queue.claim("test", 360)]);
      assert.equal(claimed.filter(Boolean).length, 1);
      const job = claimed.find(Boolean)!; assert.deepEqual(job.payload, { fingerprint: "unchanged" });
      assert.equal(await queue.acknowledge(job), true);
      assert.equal((await queue.enqueue("test", {}, { idempotencyKey: "same" })).messageId, job.messageId);
      assert.equal(await queue.claim("test", 360), null);
    });
    await t.test("explicit fresh sends are not deduplicated by business identity", async () => {
      const a = await queue.enqueue("fresh", { actionId: "same" });
      const b = await queue.enqueue("fresh", { actionId: "same" }); assert.notEqual(a.messageId, b.messageId);
    });
    await t.test("failed work waits 60 seconds, then increments delivery count", async () => {
      await queue.enqueue("retry", { version: 1 }); const job = (await queue.claim("retry", 360))!;
      await queue.retry(job, 60); assert.equal(await queue.claim("retry", 360), null);
      const timing = await pool.query("SELECT extract(epoch from available_at-now()) AS seconds FROM orbit_selfhost_jobs WHERE id=$1", [job.messageId]);
      assert.ok(Number(timing.rows[0].seconds) > 58);
      await pool.query("UPDATE orbit_selfhost_jobs SET available_at=now()-interval '1 second' WHERE id=$1", [job.messageId]);
      const retry = (await queue.claim("retry", 360))!; assert.equal(retry.deliveryCount, 2);
      await queue.acknowledge(retry);
    });
    await t.test("expired leases redeliver; stale consumers cannot acknowledge or reschedule", async () => {
      await queue.enqueue("lease", {}); const first = (await queue.claim("lease", 360))!;
      await pool.query("UPDATE orbit_selfhost_jobs SET lease_until=now()-interval '1 second' WHERE id=$1", [first.messageId]);
      const second = (await queue.claim("lease", 360))!;
      assert.equal(second.messageId, first.messageId); assert.notEqual(second.leaseToken, first.leaseToken);
      assert.equal(await queue.acknowledge(first), false); assert.equal(await queue.retry(first, 0), false);
      assert.equal(await queue.extend(second, 360), true); assert.equal(await queue.acknowledge(second), true);
      assert.equal(await queue.acknowledge(second), false);
    });
    await t.test("delay, expiry and 24h dedupe windows are independent", async () => {
      const sent = await queue.enqueue("delayed", {}, { delaySeconds: 120, retentionSeconds: 300, idempotencyKey: "key" });
      assert.equal(await queue.claim("delayed", 360), null);
      await pool.query("UPDATE orbit_selfhost_jobs SET available_at=now()-interval '1 second',expires_at=now()-interval '1 second' WHERE id=$1", [sent.messageId]);
      assert.equal(await queue.claim("delayed", 360), null);
      await pool.query("UPDATE orbit_selfhost_queue_dedupe SET expires_at=now()-interval '1 second' WHERE topic='delayed'");
      assert.notEqual((await queue.enqueue("delayed", {}, { idempotencyKey: "key" })).messageId, sent.messageId);
      await queue.cleanup();
      await assert.rejects(queue.enqueue("bad", {}, { retentionSeconds: 1 }));
    });
    await t.test("maintenance lock prevents concurrent reentry and persists the completed hour", async () => {
      let release!: () => void; let started!: () => void;
      const ready = new Promise<void>(resolve => { started = resolve; });
      const gate = new Promise<void>(resolve => { release = resolve; });
      const first = runHourlyMaintenance(pool, async () => { started(); await gate; });
      await ready;
      assert.equal(await runHourlyMaintenance(pool, async () => assert.fail("overlap")), false);
      release(); assert.equal(await first, true);
      assert.equal(await runHourlyMaintenance(pool, async () => assert.fail("duplicate hour")), false);
      await pool.query("TRUNCATE orbit_selfhost_schedule");
      await assert.rejects(runHourlyMaintenance(pool, async () => { throw new Error("retryable"); }));
      assert.equal(await runHourlyMaintenance(pool, async () => {}), true);
    });
  } finally { await pool.end(); }
});
