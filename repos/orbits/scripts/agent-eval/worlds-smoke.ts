/**
 * npm run agent-eval:worlds-smoke [-- --world zh-first-v1]
 *
 * eval/worlds-p1 smoke check: for each persona world, restore its snapshot into the local eval database and count what
 * the product holds for the main account — through the same read paths the agent's tools use where one exists (inbox,
 * plans, card scans, usage, profile) and by row counts otherwise — then compare with what the world file says.
 * Prints one line per check and a JSON summary; exits 1 on any mismatch. Needs the snapshots (agent-eval:seed or
 * agent-eval:env -- --build); the eval server must be stopped (restoring replaces the database).
 */
import { spawnSync } from "node:child_process";
import path from "node:path";

import pg from "pg";

import { worldRecords } from "../../tests/agent-eval/lib/bulk-generator";
import { applyEvalEnvironment, loadEvalEnvironment, processAlive, readServerState } from "../../tests/agent-eval/lib/eval-env";
import { personaStats } from "../../tests/agent-eval/lib/persona-generator";
import { readSeedReport } from "../../tests/agent-eval/lib/selfcheck";
import { countWorldRows } from "../../tests/agent-eval/lib/server";
import { restoreSnapshot } from "../../tests/agent-eval/lib/snapshot";
import { loadWorld, PERSONA_WORLDS } from "../../tests/agent-eval/lib/world";

interface Check {
  world: string;
  name: string;
  expected: unknown;
  actual: unknown;
  ok: boolean;
}

async function smoke(world: string, checks: Check[]): Promise<Record<string, unknown>> {
  const environment = loadEvalEnvironment();
  const report = readSeedReport(environment, world);
  restoreSnapshot(environment.database.url, report.snapshot.file);
  const fixture = loadWorld(world);
  const records = worldRecords(fixture);
  const stats = personaStats(fixture, records);
  const main = fixture.mainAccount;
  const actorId = report.accounts[main].userId;
  const clock = new Date(fixture.clock);
  const push = (name: string, expected: unknown, actual: unknown) => checks.push({ actual, expected, name, ok: JSON.stringify(expected) === JSON.stringify(actual), world });
  const kind = (k: string) => stats.byKind[k] ?? 0;

  // Rows the product holds (the env self-check's counter).
  const actors = Object.fromEntries(Object.entries(report.accounts).filter(([label]) => label !== "HOST").map(([label, account]) => [label, account.userId]));
  const rows = await countWorldRows(environment.database.url, actors);
  push("contacts", kind("contact"), rows[main]?.contacts ?? 0);
  push("memos", kind("memo"), rows[main]?.memos ?? 0);
  push("todos + follow-ups", kind("todo") + kind("followup"), rows[main]?.todos_and_followups ?? 0);
  push("schedule items", kind("schedule"), rows[main]?.schedule ?? 0);
  push("memory", kind("memory"), rows[main]?.memory ?? 0);
  push("rules", kind("rule"), rows[main]?.rules ?? 0);
  push("conversations", kind("conversation"), rows[main]?.conversations ?? 0);
  push("event registrations", kind("my_event"), rows[main]?.my_events ?? 0);
  push("platform events", kind("platform_event"), rows.platform?.platform_events ?? 0);
  push("account B contacts", records.filter((r) => r.account === "B" && r.kind === "contact").length, rows.B?.contacts ?? 0);

  const client = new pg.Client({ connectionString: environment.database.url });
  await client.connect();
  try {
    const interacted = await client.query<{ n: string }>(
      `select count(distinct id) as n from (
         select jsonb_path_query(payload, 'strict $.**.interaction.actualContactIds[*]') #>> '{}' as id
         from orbit_records where collection_name = 'notes' and user_id = $1 and lifecycle_state <> 'deleted') ids`,
      [actorId],
    );
    push("contacts with an interaction", stats.contactsWithInteraction, Number(interacted.rows[0].n));
    const captured = await client.query<{ n: string }>(
      "select count(*) as n from orbit_records where collection_name = 'contacts' and user_id = $1 and lifecycle_state <> 'deleted' and coalesce(payload->>'stage', payload->'contact'->>'stage') = 'captured'",
      [actorId],
    );
    push("contacts in stage captured", stats.captured, Number(captured.rows[0].n));
  } finally {
    await client.end();
  }

  // Account-level collections, through the readers the agent's tools use (features/agent-v1/tools/account.ts).
  const { createConfiguredTransactionalPostgresRuntime } = await import("../../shared/storage/transactional-postgres");
  const runtime = createConfiguredTransactionalPostgresRuntime()!;
  const { createInboxRuntime } = await import("../../features/notifications/inbox-record-service-factory");
  const inbox = await createInboxRuntime({ client: runtime.client, now: () => clock.toISOString(), workspaceId: runtime.workspaceId }).service.list(actorId, { limit: 50 });
  const inboxFixture = records.filter((r) => r.account === main && r.kind === "inbox_item");
  push("inbox items shown", inboxFixture.length, inbox.items.length);
  push("inbox unread", inboxFixture.filter((r) => !r.data.read).length, inbox.unreadCount);
  const { resolvePlanV2Service } = await import("../../features/plans/v2/service-factory");
  const plans = resolvePlanV2Service({ actorId, mode: "live" });
  const goals = plans.success ? await plans.service.listGoals() : [];
  push("plans", kind("plan"), goals.length);
  const { configuredAccountAccess } = await import("../../features/agent-v1/tools/account");
  const access = configuredAccountAccess("live");
  const scans = await access.cardScans(actorId);
  const cards = records.filter((r) => r.account === main && r.kind === "card_scan").reduce((sum, r) => sum + (r.data.cards as unknown[]).length, 0);
  push("card scan batches", kind("card_scan"), scans?.batches.length ?? 0);
  push("cards waiting for review", cards, scans?.waiting ?? 0);
  const quota = records.find((r) => r.account === main && r.kind === "quota")!.data;
  const tierRow = (await runtime.client.query<{ tier: string | null }>("select payload->>'tier' as tier from orbit_records where workspace_id = $1 and collection_name = 'auth_users' and user_id = $2", [runtime.workspaceId, actorId])).rows[0];
  const { accountTierOf } = await import("../../features/ai-quota/tiers");
  const { readAccountUsage } = await import("../../features/ai-quota/usage-read");
  const usage = await readAccountUsage(runtime.client, { actorId, now: clock, tier: accountTierOf(tierRow?.tier), workspaceId: runtime.workspaceId });
  push("plan tier", quota.tier, usage.tier);
  push("card scans used this month", Number(quota.card_scans_this_month ?? 0), usage.items.find((item) => item.feature === "card_scan")?.used ?? null);
  const profile = await access.profile(actorId, fixture.accounts[main].locale);
  const profileFixture = records.find((r) => r.account === main && r.kind === "profile")!.data;
  push("own profile organization", profileFixture.org, (profile as Record<string, unknown> | null)?.organization ?? null);
  const settings = await access.account(actorId, clock.toISOString());
  push("notification settings stored", true, typeof settings.notifications === "object");
  const tiers = (await runtime.client.query<{ n: string }>("select count(*) as n from orbit_records where workspace_id = $1 and user_id = $2 and collection_name ilike '%strength%'", [runtime.workspaceId, actorId])).rows[0];
  push("relationship tiers computed", true, Number(tiers.n) > 0);
  return { counts: rows[main], inbox: inbox.items.length, plans: goals.length, scans: scans?.waiting, stats, tier: usage.tier, usage: usage.items };
}

async function main(): Promise<void> {
  const environment = loadEvalEnvironment();
  const state = readServerState(environment);
  if (state && processAlive(state.pid)) throw new Error(`The eval server is running (pid ${state.pid}); stop it first: npm run agent-eval:env -- --stop`);
  applyEvalEnvironment(environment);
  const index = process.argv.indexOf("--world");
  if (index < 0) {
    // One process per world: restoring a snapshot replaces the database under the product's pooled connections.
    let failed = false;
    for (const world of PERSONA_WORLDS) {
      const result = spawnSync(process.execPath, ["--import", "tsx", path.join("scripts", "agent-eval", "worlds-smoke.ts"), "--world", world], { stdio: "inherit" });
      if (result.status !== 0) failed = true;
    }
    if (failed) process.exitCode = 1;
    return;
  }
  const worlds = [process.argv[index + 1]];
  const checks: Check[] = [];
  const summary: Record<string, unknown> = {};
  for (const world of worlds) summary[world] = await smoke(world, checks);
  for (const check of checks) console.log(`${check.ok ? "ok  " : "FAIL"} ${check.world} ${check.name}: expected ${JSON.stringify(check.expected)}, got ${JSON.stringify(check.actual)}`);
  console.log(JSON.stringify(summary, null, 2));
  const failed = checks.filter((check) => !check.ok).length;
  console.log(`agent-eval:worlds-smoke — ${checks.length} checks, ${failed} failed.`);
  if (failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack ?? error.message : error);
  process.exitCode = 1;
});
