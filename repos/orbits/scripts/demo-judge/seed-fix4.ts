// @ts-nocheck — demo seed script run with tsx; excluded from the app build type check.
/** Confirm three accepted relationships, then run only the contact insight maintenance task. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { assertDemoDatabase, DEMO_DB_NAME } from "./fixture";
import { createConfiguredTransactionalPostgresRuntime } from "../../shared/storage/transactional-postgres";
import { createRelationshipInitializationService } from "../../features/connections/lifecycle/initialization";
import { createContactInsightsRuntime } from "../../features/contacts/insights/runtime";
import { createContactInsightsMaintenanceTask } from "../../features/contacts/insights/maintenance-task";
import { insertMissingContactInsightRows } from "../../features/contacts/insights/repository";

assertDemoDatabase(process.env.ORBIT_EVENT_DATABASE_URL ?? "");
assert.equal(process.env.ORBIT_CONTACT_INSIGHT_GENERATOR, "deepseek");
assert.equal(process.env.ORBIT_DEMO_JUDGE_DEEPSEEK_ONLY, "1");
assert(process.env.DEEPSEEK_API_KEY, "DEMO_DEEPSEEK_KEY_MISSING");

type Manifest = { ids: Record<string, { contactId: string }> };
const goals = [
  ["R036", "渠道合作：评估制造业客户代理销售与共同提案，先提交日文方案、安全说明和报价。"],
  ["R037", "PoC 客户：确定检查记录和采购文档的小型试点范围，先提交安全说明。"],
  ["R038", "投资交流：交流日本市场路径和商业验证，尚无投资承诺。"],
] as const;

async function main() {
  const runtime = createConfiguredTransactionalPostgresRuntime();
  assert(runtime && runtime.workspaceId === "workspace:default", "DEMO_RUNTIME_UNAVAILABLE");
  try {
    const db = await runtime.client.query<{ db: string }>("select current_database() as db");
    assert.equal(db.rows[0]?.db, DEMO_DB_NAME);
    const accounts = JSON.parse(await readFile(new URL("./out/accounts.json", import.meta.url), "utf8")) as Record<string, { accountId: string }>;
    const manifest = JSON.parse(await readFile(new URL("./out/manifest-b.json", import.meta.url), "utf8")) as Manifest;
    const actorId = accounts.U001?.accountId;
    assert(actorId && Object.keys(manifest.ids).length === 38, "DEMO_FIXTURE_INCOMPLETE");
    const owned = await runtime.client.query<{ record_id: string; lifecycle: string }>(
      "select record_id, payload->>'lifecycleInitialization' as lifecycle from orbit_records where workspace_id=$1 and user_id=$2 and collection_name='contacts' and lifecycle_state <> 'deleted'",
      [runtime.workspaceId, actorId]);
    const expected = new Set(Object.values(manifest.ids).map(row => row.contactId));
    assert.equal(owned.rows.length, 38);
    assert(owned.rows.every(row => expected.has(row.record_id)), "DEMO_CONTACT_SCOPE_MISMATCH");
    const initialCalls = Number((await runtime.client.query<{ count: string }>("select count(*)::text as count from ai_usage_calls")).rows[0].count);
    assert(initialCalls <= 3, "DEMO_DEEPSEEK_CALL_LIMIT_REACHED");
    const lifecycle = createRelationshipInitializationService(runtime);
    const initialized = { inserted: 0, updated: 0, skipped: 0 };
    for (const [key, activeGoal] of goals) {
      const contactId = manifest.ids[key]?.contactId;
      assert(contactId, `DEMO_MISSING_${key}`);
      const state = await lifecycle.read(actorId, contactId);
      if (state.state === "initialized") { initialized.skipped++; continue; }
      const result = await lifecycle.initialize(actorId, contactId, {
        expectedRevision: state.revision, idempotencyKey: `demo-judge:fix4:initialize:${key}`,
        choice: { stage: "active", activeGoal },
      });
      initialized[result.replayed ? "skipped" : "updated"]++;
    }
    const deps = createContactInsightsRuntime({ client: runtime.client, workspaceId: runtime.workspaceId });
    assert(deps.generator.billable && deps.generator.provider === "deepseek", "DEMO_GENERATOR_NOT_DEEPSEEK");
    const missingInserted = await insertMissingContactInsightRows(runtime.client, {
      workspaceId: runtime.workspaceId, actorId, reason: "manual",
    });
    const task = createContactInsightsMaintenanceTask({ resolve: () => deps, batches: 3 - initialCalls });
    const summary = await task.run({ deadline: Date.now() + 240_000, now: () => new Date() });
    const rows = await runtime.client.query<{ status: string; count: string }>(
      "select status, count(*)::text as count from contact_insights where workspace_id=$1 and actor_id=$2 group by status order by status", [runtime.workspaceId, actorId]);
    const finalCalls = Number((await runtime.client.query<{ count: string }>("select count(*)::text as count from ai_usage_calls")).rows[0].count);
    const calls = finalCalls - initialCalls;
    assert(calls <= 3, "DEMO_DEEPSEEK_CALL_LIMIT_EXCEEDED");
    const callStatus = await runtime.client.query<{ provider: string; status: string; count: string }>(
      "select provider, status, count(*)::text as count from ai_usage_calls group by provider, status order by provider, status");
    const suspicious = await runtime.client.query<{ contact_id: string }>(
      "select contact_id from contact_insights where workspace_id=$1 and actor_id=$2 and (coalesce(goal_relation::text,'') || coalesce(next_step::text,'')) ~* '(虚构|Demo)' order by contact_id",
      [runtime.workspaceId, actorId]);
    const lifecycleStatus = await runtime.client.query<{ lifecycle: string; count: string }>(
      "select payload->>'lifecycleInitialization' as lifecycle, count(*)::text as count from orbit_records where workspace_id=$1 and user_id=$2 and collection_name='contacts' and lifecycle_state <> 'deleted' group by 1 order by 1",
      [runtime.workspaceId, actorId]);
    const samples = await runtime.client.query<{ contact_id: string; status: string; goal_relation: unknown; next_step: unknown }>(
      "select contact_id, status, goal_relation, next_step from contact_insights where workspace_id=$1 and actor_id=$2 and contact_id=any($3::text[])",
      [runtime.workspaceId, actorId, ["R028", "R021", "R036"].map(key => manifest.ids[key].contactId)]);
    const sampleByKey = Object.fromEntries(["R028", "R021", "R036"].map(key => [key, samples.rows.find(row => row.contact_id === manifest.ids[key].contactId) ?? null]));
    console.log(JSON.stringify({ database: DEMO_DB_NAME, initialized, missingInserted: missingInserted.length, summary, insightStatus: rows.rows, lifecycleStatus: lifecycleStatus.rows, modelCalls: calls, cumulativeModelCalls: finalCalls, callStatus: callStatus.rows, suspiciousContactIds: suspicious.rows.map(row => row.contact_id), samples: sampleByKey }));
  } finally { await runtime.client.close(); }
}
main().catch(error => { console.error(error instanceof Error ? error.message : "FIX4_FAILED"); process.exitCode = 1; });
