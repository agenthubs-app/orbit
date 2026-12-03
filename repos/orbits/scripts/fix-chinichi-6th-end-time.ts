/**
 * 2026-12-01 one-off data fix (user request in the Web session: 「结束时间也改成18:00」): 第六期 中日创业交流会
 * (evt_4176514ffa2c47e9b4a0, 2026-11-28) was stored as 14:00–17:30 JST; the agenda written the same day runs to
 * 18:00 (its description: 「最晚可延长至18:00」). This moves ends_at to 18:00 JST (09:00Z). Nothing else changes.
 *
 * The event has already ended, so nobody is notified and the registration window is not touched (the host edit
 * path only shifts registration close when the start time moves). Write path mirrors the host lifecycle's setEvent:
 * one transaction, sync commit order lock, row lock, optimistic update on event_version, event_version / revision + 1,
 * one new event_event_versions row (appendVersion). Re-runnable: when ends_at is already 09:00Z it does nothing.
 * To revert, run the same update back to 2026-11-28T08:30:00Z.
 *
 * Usage:
 *   npx tsx scripts/fix-chinichi-6th-end-time.ts            # dry run (plan only)
 *   npx tsx scripts/fix-chinichi-6th-end-time.ts --apply    # write
 */
import { pathToFileURL } from "node:url";

import { createEventOperationsPostgresClient } from "../features/events/event-operations/storage/postgres-client";
import { appendVersion, readHostEvent } from "../features/events/host/storage/lifecycle";
import { acquireSyncCommitOrderLock } from "../features/sync/commit-order-lock";
import { resolveLiveDatabaseConnectionConfig } from "../shared/storage/live-database-config";
import { loadLocalEnv } from "./load-local-env";

export const EVENT_ID = "evt_4176514ffa2c47e9b4a0";
export const EXPECTED_TITLE = "第六期 中日创业交流会";
export const FROM_ENDS_AT = "2026-11-28T08:30:00.000Z";
export const TO_ENDS_AT = "2026-11-28T09:00:00.000Z";

async function main(argv: readonly string[]) {
  loadLocalEnv();
  const apply = argv.includes("--apply") || argv.includes("--revert");
  // --revert：改回 17:30（12-01 改到 18:00 后「会場の記録」读不到，用户同意先恢复原值）。
  const revert = argv.includes("--revert");
  const [fromEndsAt, toEndsAt] = revert ? [TO_ENDS_AT, FROM_ENDS_AT] : [FROM_ENDS_AT, TO_ENDS_AT];
  const config = resolveLiveDatabaseConnectionConfig();
  if (!config) throw new Error("DATABASE_UNCONFIGURED");
  const client = createEventOperationsPostgresClient({ connectionString: config.connectionString, max: 1 });
  try {
    let result: unknown;
    await client.transaction(async (executor) => {
      await acquireSyncCommitOrderLock(executor);
      const current = await readHostEvent(executor, config.workspaceId, EVENT_ID, true);
      if (!current) { result = { status: "not_found" }; return; }
      if (current.title.trim() !== EXPECTED_TITLE) { result = { status: "title_mismatch", title: current.title }; return; }
      const now = new Date(current.endsAt).toISOString();
      if (now === toEndsAt) { result = { status: "already_done", version: current.version }; return; }
      if (now !== fromEndsAt) { result = { status: "unexpected_ends_at", endsAt: now }; return; }
      if (!apply) { result = { status: "plan", version: current.version, startsAt: current.startsAt, endsAt: { from: now, to: toEndsAt } }; return; }
      const updated = await executor.query(
        `update event_ops_events set ends_at = $3::timestamptz, event_version = event_version + 1, revision = revision + 1, updated_at = now()
         where workspace_id = $1 and event_id = $2 and event_version = $4`,
        [config.workspaceId, EVENT_ID, toEndsAt, current.version],
      );
      if ((updated.rowCount ?? 0) !== 1) throw new Error("VERSION_CONFLICT");
      const saved = await readHostEvent(executor, config.workspaceId, EVENT_ID);
      if (!saved) throw new Error("MISSING_AFTER_UPDATE");
      await appendVersion(executor, config.workspaceId, saved);
      result = { status: "updated", fromVersion: current.version, toVersion: saved.version, endsAt: { from: now, to: new Date(saved.endsAt).toISOString() } };
    });
    console.info(`chinichi-6th-end-time ${revert ? "REVERTED" : apply ? "APPLIED" : "DRY_RUN"} ${JSON.stringify(result)}`);
  } finally {
    await client.close();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`chinichi-6th-end-time FAILED ${error instanceof Error ? error.message : "unknown"}`);
    process.exitCode = 1;
  });
}
