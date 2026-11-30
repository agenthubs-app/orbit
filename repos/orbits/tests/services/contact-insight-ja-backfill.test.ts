/**
 * 2026-12-01（方案 A）一次性补日文 `features/contacts/insights/ja-backfill.ts`：
 *   - 提示词输入只有已存的 zh／en 文字与别名 T…（不带 id）；输出校验（别名、日文字符、下一步要齐）；
 *   - dry-run：只数行、估算 token 与花费，0 次模型调用、0 写入；
 *   - 真实 PostgreSQL（本机测试库，随机 schema）：只补 ja、不改 zh／en；已有 ja 的跳过（幂等，重跑 0 调用）；
 *     生成中（ai_state=started）与非 ready 行不碰；--limit 与批次之间可停；翻译失败的批次不写、可重跑。
 * 模型全是替身（不出网）。
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

import { Pool } from "pg";

import {
  buildJaBackfillPrompt,
  costCny,
  estimateBatchTokens,
  parseJaBackfillOutput,
  runJaBackfill,
  type JaBackfillRow,
  type JaTranslateItem,
  type JaTranslator,
} from "../../features/contacts/insights/ja-backfill";
import { runContactInsightsMigrations } from "../../features/contacts/insights/migrations";
import type { InsightSqlExecutor } from "../../features/contacts/insights/repository";
import { ORBIT_RECORDS_SCHEMA_SQL } from "../../shared/storage/migrations";

const databaseUrl = process.env.ORBIT_EVENT_DATABASE_URL;
const databaseTest = { skip: databaseUrl ? false : "ORBIT_EVENT_DATABASE_URL is not configured", timeout: 60_000 };
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const WORKSPACE = "workspace:ja-backfill";

const ROW = (contactId: string, actorId = "actor:alice"): JaBackfillRow => ({
  actorId,
  contactId,
  nextStep: { en: `Invite ${contactId} for coffee.`, zh: `约 ${contactId} 喝咖啡。` },
  relation: { en: `${contactId} can open channel doors.`, zh: `${contactId} 能帮你打开渠道。` },
});

/** 替身：把每条翻成「〇〇（日本語）」，记下每次调用的批量。 */
function fakeTranslator(options: { failOnCall?: number; skipIds?: string[] } = {}): JaTranslator & { calls: JaTranslateItem[][] } {
  const calls: JaTranslateItem[][] = [];
  return {
    calls,
    model: "deepseek-v4-flash",
    async translate(items) {
      calls.push([...items]);
      if (options.failOnCall === calls.length) throw new Error("provider down");
      const out = items
        .filter((item) => !options.skipIds?.includes(item.id))
        .map((item) => ({ id: item.id, relation: `${item.relation.en}（日本語）`, ...(item.nextStep ? { nextStep: `${item.nextStep.en}しましょう` } : {}) }));
      return { content: JSON.stringify({ items: out }), usage: { inputTokens: 100 * items.length, outputTokens: 40 * items.length } };
    },
  };
}

test("prompt input carries only stored zh / en under T… aliases (no actor or contact ids); output validation", () => {
  const rows = [ROW("contact:tanaka"), { ...ROW("contact:sato"), nextStep: null }];
  const { items, aliases } = buildJaBackfillPrompt(rows);
  const raw = JSON.stringify(items);
  assert.doesNotMatch(raw, /actor:alice/);
  assert.deepEqual(items.map((item) => item.id), ["T1", "T2"]);
  assert.equal("nextStep" in items[1]!, false);
  const parsed = parseJaBackfillOutput(
    JSON.stringify({
      items: [
        { id: "T1", nextStep: "お茶に誘いましょう。", relation: "販路を開けます。" },
        { id: "T2", relation: "English only" },
        { id: "T9", relation: "知らない別名" },
        { id: "T1", relation: "重複" },
      ],
    }),
    aliases,
  );
  assert.deepEqual([...parsed.entries()], [["T1", { nextStep: "お茶に誘いましょう。", relation: "販路を開けます。" }]]);
  // 下一步缺日文 → 整行不收；文字带别名 → 不收；无效 JSON → 空。
  assert.equal(parseJaBackfillOutput(JSON.stringify({ items: [{ id: "T1", relation: "販路を開けます。" }] }), aliases).size, 0);
  assert.equal(parseJaBackfillOutput(JSON.stringify({ items: [{ id: "T2", relation: "T1さんと同じです。" }] }), aliases).size, 0);
  assert.equal(parseJaBackfillOutput("not json", aliases).size, 0);
  assert.equal(parseJaBackfillOutput(JSON.stringify({ items: [{ id: "T2", relation: "販路があります。" }] }), aliases).get("T2")?.nextStep, null);
});

test("dry-run counts rows, estimates tokens and cost, makes 0 model calls and 0 writes", async () => {
  const statements: string[] = [];
  const rows = Array.from({ length: 45 }, (_, index) => ROW(`contact:${String(index).padStart(2, "0")}`));
  const client: InsightSqlExecutor = {
    async query<TRow>(text: string, values?: readonly unknown[]) {
      statements.push(text);
      assert.doesNotMatch(text, /\bupdate\b|\binsert\b|\bdelete\b/i, "dry-run never writes");
      if (text.includes("ja-backfill-count")) return { rows: [{ actors: 1, rows: rows.length }] as TRow[] };
      const after = values?.[2] as string | null;
      const limit = Number(values?.[3]);
      const page = rows.filter((row) => after === null || row.contactId > after).slice(0, limit);
      return { rows: page.map((row) => ({ actor_id: row.actorId, contact_id: row.contactId, goal_relation: row.relation, next_step: row.nextStep })) as TRow[] };
    },
  };
  let translateCalls = 0;
  const translator: JaTranslator = { model: "m", async translate() { translateCalls += 1; return { content: "{}", usage: null }; } };
  const price = { inputPerMillion: 2, label: "peak", outputPerMillion: 8 };
  const summary = await runJaBackfill({ batchSize: 20, client, dryRun: true, price: [price], translator, workspaceId: WORKSPACE });
  assert.equal(translateCalls, 0);
  assert.deepEqual([summary.pending.rows, summary.scanned, summary.batches, summary.modelCalls, summary.written], [45, 45, 3, 0, 0]);
  assert.ok(summary.estimatedUsage.inputTokens > 0 && summary.estimatedUsage.outputTokens > 0);
  assert.equal(summary.costCny.peak, Number(costCny(summary.estimatedUsage, price).toFixed(4)));
  // 估算 = 每批之和。
  const perBatch = [rows.slice(0, 20), rows.slice(20, 40), rows.slice(40)].map(estimateBatchTokens);
  assert.equal(summary.estimatedUsage.inputTokens, perBatch.reduce((sum, usage) => sum + usage.inputTokens, 0));
  // --limit 只看前 N 行。
  const limited = await runJaBackfill({ batchSize: 20, client, dryRun: true, limit: 7, workspaceId: WORKSPACE, translator: null });
  assert.deepEqual([limited.scanned, limited.batches], [7, 1]);
  // apply 必须有翻译器。
  await assert.rejects(runJaBackfill({ client, dryRun: false, translator: null, workspaceId: WORKSPACE }), /TRANSLATOR_REQUIRED/);
});

/* ── 真实 PostgreSQL ─────────────────────────────────────────────────── */

async function withDatabase(run: (pool: Pool) => Promise<void>): Promise<void> {
  assert.ok(databaseUrl);
  assert.ok(LOOPBACK_HOSTS.has(new URL(databaseUrl).hostname), "ORBIT_EVENT_DATABASE_URL must point at a loopback PostgreSQL.");
  const schema = `ja_backfill_${randomUUID().replaceAll("-", "")}`;
  const admin = new Pool({ connectionString: databaseUrl, connectionTimeoutMillis: 2000, max: 1 });
  const pool = new Pool({ connectionString: databaseUrl, connectionTimeoutMillis: 2000, max: 2, options: `-c search_path=${schema} -c statement_timeout=10000` });
  try {
    await admin.query(`create schema ${schema}`);
    await pool.query(ORBIT_RECORDS_SCHEMA_SQL);
    await runContactInsightsMigrations(pool);
    await run(pool);
  } finally {
    await pool.end();
    await admin.query(`drop schema if exists ${schema} cascade`);
    await admin.end();
  }
}

async function seed(pool: Pool, row: JaBackfillRow, options: { status?: string; aiState?: string; ja?: boolean } = {}) {
  const relation = options.ja ? { ...row.relation, ja: "既存の日本語です。" } : row.relation;
  const nextStep = row.nextStep && options.ja ? { ...row.nextStep, ja: "既存の次の一歩です。" } : row.nextStep;
  await pool.query(
    `insert into contact_insights (workspace_id, actor_id, contact_id, status, goal_relation, next_step, evidence, relevance, ai_state,
       lease_owner, lease_expires_at, generated_at, updated_at)
     values ($1, $2, $3, $4, $5::jsonb, $6::jsonb, '[]'::jsonb, 50, $7,
       case when $7 = 'started' then 'worker:x' end, case when $7 = 'started' then '2099-01-01T00:00:00Z'::timestamptz end,
       '2026-11-01T00:00:00Z', '2026-11-01T00:00:00Z')`,
    [WORKSPACE, row.actorId, row.contactId, options.status ?? "ready", JSON.stringify(relation), nextStep ? JSON.stringify(nextStep) : null, options.aiState ?? "done"],
  );
}

const snapshot = (pool: Pool) =>
  pool.query(`select actor_id, contact_id, status, goal_relation, next_step, evidence, relevance, ai_state, dirty_at, updated_at, profile_apply_state
              from contact_insights order by actor_id, contact_id`).then((result) => result.rows);

test("apply adds only ja (zh / en untouched), skips rows that already have ja, in-flight or not-ready rows; rerun is a no-op", databaseTest, async () => {
  await withDatabase(async (pool) => {
    const client: InsightSqlExecutor = { query: async (text, values) => ({ rows: (await pool.query(text, values as unknown[])).rows }) };
    for (let index = 0; index < 5; index += 1) await seed(pool, ROW(`contact:a${index}`));
    await seed(pool, { ...ROW("contact:no-next"), nextStep: null });
    await seed(pool, ROW("contact:done"), { ja: true });
    await seed(pool, ROW("contact:running"), { aiState: "started" });
    await seed(pool, ROW("contact:pending"), { status: "pending" });
    await seed(pool, ROW("contact:b0", "actor:bob"));
    const before = await snapshot(pool);

    const dry = await runJaBackfill({ client, dryRun: true, translator: null, workspaceId: WORKSPACE });
    assert.deepEqual([dry.pending.rows, dry.pending.actors, dry.modelCalls], [7, 2, 0]);
    assert.deepEqual(await snapshot(pool), before, "dry-run writes nothing");

    const translator = fakeTranslator();
    const summary = await runJaBackfill({ batchSize: 3, client, dryRun: false, translator, workspaceId: WORKSPACE });
    assert.deepEqual([summary.written, summary.modelCalls, summary.failedBatches], [7, 3, 0]);
    assert.deepEqual(translator.calls.map((batch) => batch.length), [3, 3, 1]);
    assert.deepEqual(summary.usage, { inputTokens: 700, outputTokens: 280 });

    const after = new Map((await snapshot(pool)).map((row) => [String(row.contact_id), row]));
    const a0 = after.get("contact:a0")!;
    assert.deepEqual(a0.goal_relation, { ...ROW("contact:a0").relation, ja: "contact:a0 can open channel doors.（日本語）" });
    assert.deepEqual(a0.next_step, { ...ROW("contact:a0").nextStep!, ja: "Invite contact:a0 for coffee.しましょう" });
    assert.equal(after.get("contact:no-next")!.next_step, null);
    assert.equal(after.get("contact:done")!.goal_relation.ja, "既存の日本語です。", "existing ja is never overwritten");
    assert.equal(after.get("contact:running")!.goal_relation.ja, undefined, "rows being regenerated are left alone");
    assert.equal(after.get("contact:pending")!.goal_relation.ja, undefined);
    assert.ok(after.get("contact:b0")!.goal_relation.ja);
    // 其余列（状态、依据、相关度、生成状态、待更新、时间戳、推测写回）不变。
    for (const row of before) {
      const now = after.get(String(row.contact_id))!;
      for (const column of ["status", "evidence", "relevance", "ai_state", "dirty_at", "updated_at", "profile_apply_state"]) assert.deepEqual(now[column], row[column], `${row.contact_id}.${column}`);
    }

    const rerun = fakeTranslator();
    const again = await runJaBackfill({ client, dryRun: false, translator: rerun, workspaceId: WORKSPACE });
    assert.deepEqual([again.pending.rows, again.modelCalls, rerun.calls.length, again.written], [0, 0, 0, 0], "idempotent: nothing left, 0 calls");
  });
});

test("--limit, stopping between batches, a failed batch and a dropped item leave the rest for a rerun", databaseTest, async () => {
  await withDatabase(async (pool) => {
    const client: InsightSqlExecutor = { query: async (text, values) => ({ rows: (await pool.query(text, values as unknown[])).rows }) };
    for (let index = 0; index < 10; index += 1) await seed(pool, ROW(`contact:c${index}`));

    const limited = await runJaBackfill({ batchSize: 2, client, dryRun: false, limit: 3, translator: fakeTranslator(), workspaceId: WORKSPACE });
    assert.deepEqual([limited.scanned, limited.written, limited.modelCalls], [3, 3, 2]);

    let batches = 0;
    const stopped = await runJaBackfill({ batchSize: 2, client, dryRun: false, shouldStop: () => ++batches >= 1, translator: fakeTranslator(), workspaceId: WORKSPACE });
    assert.deepEqual([stopped.stoppedEarly, stopped.modelCalls, stopped.written], [true, 1, 2]);

    // 第 1 批供应商失败（不写），第 2 批漏掉 T1（那一行不写）：都留给下次。
    const flaky = await runJaBackfill({ batchSize: 2, client, dryRun: false, translator: fakeTranslator({ failOnCall: 1, skipIds: ["T1"] }), workspaceId: WORKSPACE });
    assert.equal(flaky.failedBatches, 1);
    assert.equal(flaky.pending.rows, 5);
    const left = await runJaBackfill({ client, dryRun: true, translator: null, workspaceId: WORKSPACE });
    assert.equal(left.pending.rows, 5 - flaky.written);
    const finish = await runJaBackfill({ client, dryRun: false, translator: fakeTranslator(), workspaceId: WORKSPACE });
    assert.equal(finish.written, left.pending.rows);
    assert.equal((await runJaBackfill({ client, dryRun: true, translator: null, workspaceId: WORKSPACE })).pending.rows, 0);
  });
});
