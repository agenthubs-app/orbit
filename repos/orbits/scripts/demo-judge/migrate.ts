// @ts-nocheck — demo seed script run with tsx; excluded from the app build type check.
import { Client } from 'pg';
import { assertDemoDatabase } from './fixture';
assertDemoDatabase(process.env.ORBIT_EVENT_DATABASE_URL ?? '');
import { createEventOperationsPostgresClient } from '../../features/events/event-operations/storage/postgres-client';
import { createPgLiveRecordSqlClient } from '../../shared/storage/postgres-live-record-store';
import { runOrbitRecordsMigration } from '../../shared/storage/migrations';
import { runEventExperienceMigrations } from '../../features/events/experience/storage/migrations';
import { runEventAnalyticsMigrations } from '../../features/events/event-analytics/migrations';
import { runAppointmentMigrations } from '../../features/appointments/storage/migrations';
import { runBusinessCardIngestV2Migrations } from '../../features/acquisition/business-card-ingest-v2/migrations';
import { runPlanMigrations } from '../../features/plans/migrations';
import { runPlanMatchingMigrations } from '../../features/plans/matching-migrations';
import { runNetworkAnalysisMigrations } from '../../features/network-analysis/migrations';
import { runContactInsightsMigrations } from '../../features/contacts/insights/migrations';
import { runContactImportMigrations } from '../../features/contacts/import/migrations';
import { runInviteCodeMigrations } from '../../features/invite-codes/migrations';
import { runSignupFunnelMigrations } from '../../features/signup-funnel/migrations';
import { runEventAssessmentMigrations } from '../../features/events/assessment/migrations';
import { migrateSyncRevisionOnline } from '../../features/sync/sync-revision-migration';
import { DASHBOARD_GRAPH_VERSION_INDEX_SQL } from '../../features/sync/migrations';
async function migrateJudgeDatabase() {
  const client = createEventOperationsPostgresClient({ connectionString: process.env.ORBIT_EVENT_DATABASE_URL!, max: 1 });
  try {
    const records = createPgLiveRecordSqlClient({ connectionString: process.env.ORBIT_EVENT_DATABASE_URL! });
    try { await runOrbitRecordsMigration(records); } finally { await records.close(); }
    console.log('migrated runOrbitRecordsMigration');
    const phases = [ runEventExperienceMigrations, runEventAnalyticsMigrations, runAppointmentMigrations, runBusinessCardIngestV2Migrations, runPlanMigrations, runPlanMatchingMigrations, runNetworkAnalysisMigrations, runContactInsightsMigrations, runContactImportMigrations, runInviteCodeMigrations, runSignupFunnelMigrations, runEventAssessmentMigrations];
    for (const phase of phases) { await phase(client); console.log(`migrated ${phase.name}`); }
    // The online migration needs a single session; this client is pinned by max:1.
    const session = new Client({ connectionString: process.env.ORBIT_EVENT_DATABASE_URL! });
    await session.connect();
    let sync;
    try { sync = await migrateSyncRevisionOnline(session, { batchSize: 1000 }); } finally { await session.end(); }
    await client.query(DASHBOARD_GRAPH_VERSION_INDEX_SQL);
    console.log(JSON.stringify({ syncState: sync.after.state, tables: (await client.query("select count(*)::int as count from information_schema.tables where table_schema='public'")).rows }));
  } finally { await client.close(); }
}
migrateJudgeDatabase().catch((e) => { console.error('DEMO_MIGRATION_FAILED', e.code ?? '', String(e.stack).replaceAll(process.env.ORBIT_EVENT_DATABASE_URL!, '[database]').replaceAll(process.env.ORBIT_DEMO_JUDGE_PASSWORD || 'NO_SECRET_PLACEHOLDER', '[secret]')); process.exitCode = 1; });
