import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { Pool } from "pg";
import { runOrbitRecordsMigration } from "../../../shared/storage/migrations";
import { runBusinessCardIngestV2Migrations, BUSINESS_CARD_INGEST_V2_MIGRATIONS } from "../../../features/acquisition/business-card-ingest-v2/migrations";
import { runEventOperationsMigrations, EVENT_OPERATIONS_SCHEMA_MIGRATIONS } from "../../../features/events/event-operations/storage/migrations";
import { runInviteCodeMigrations, INVITE_CODE_MIGRATIONS } from "../../../features/invite-codes/migrations";
import { runEventAssessmentMigrations, EVENT_ASSESSMENT_MIGRATIONS } from "../../../features/events/assessment/migrations";

const modules = [
  { ledger: "bc_ingest_schema_migrations", run: runBusinessCardIngestV2Migrations, versions: BUSINESS_CARD_INGEST_V2_MIGRATIONS },
  { ledger: "event_ops_schema_migrations", run: runEventOperationsMigrations, versions: EVENT_OPERATIONS_SCHEMA_MIGRATIONS },
  { ledger: "invite_codes_schema_migrations", run: runInviteCodeMigrations, versions: INVITE_CODE_MIGRATIONS },
  { ledger: "event_assessments_schema_migrations", run: runEventAssessmentMigrations, versions: EVENT_ASSESSMENT_MIGRATIONS },
];

type Shape = { relname: string; columns: unknown[][]; constraints: string[] | null; indexes: string[] | null };
const signature = `select c.relname,
  (select jsonb_agg(jsonb_build_array(a.attname,format_type(a.atttypid,a.atttypmod),a.attnotnull,pg_get_expr(d.adbin,d.adrelid)) order by a.attnum)
   from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
   where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped) as columns,
  (select jsonb_agg(pg_get_constraintdef(k.oid) order by pg_get_constraintdef(k.oid)) from pg_constraint k where k.conrelid=c.oid and k.contype<>'n') as constraints,
  (select jsonb_agg(pg_get_indexdef(i.indexrelid) order by pg_get_indexdef(i.indexrelid)) from pg_index i where i.indrelid=c.oid) as indexes
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind='r' order by c.relname`;

/** Restore fixture history only after the actual DDL has proved those migrations are present. */
export async function restoreSchemaOnlyLedgers(pool: Pool, connectionString: string) {
  const url = new URL(connectionString);
  assert.equal(process.env.ORBIT_SELFHOST_E2E, "local-only");
  assert.equal(url.hostname, "postgres");
  assert.equal(url.pathname, "/orbit_selfhost_02");
  const missing: Array<{ ledger: string; version: number; name: string; checksum: string }> = [];
  for (const module of modules) {
    const existing = (await pool.query<{ version: number; checksum: string }>(`select version,checksum from ${module.ledger}`)).rows;
    for (const version of module.versions) {
      const row = existing.find(row => row.version === version.version);
      if (row) assert.equal(row.checksum, version.checksum, `${module.ledger} checksum`);
      else missing.push({ ledger: module.ledger, ...version });
    }
  }
  if (missing.length) {
    const name = `orbit_selfhost_02_schema_reference_${Date.now()}`;
    const referenceUrl = new URL(url); referenceUrl.pathname = `/${name}`;
    const reference = new Pool({ connectionString: referenceUrl.href });
    await pool.query(`create database ${name}`);
    try {
      const client = await reference.connect();
      try {
        await runOrbitRecordsMigration(client);
        const baseline = new Set((await reference.query<Shape>(signature)).rows.map(row => row.relname));
        for (const module of modules) await module.run(client);
        const expected = (await reference.query<Shape>(signature)).rows.filter(row => !baseline.has(row.relname));
        const actual = (await pool.query<Shape>(signature)).rows.filter(row => expected.some(table => table.relname === row.relname));
        writeFileSync("/evidence/schema-only-comparison.json", JSON.stringify({ expected, actual }, null, 2));
        for (const table of expected) {
          const found = actual.find(row => row.relname === table.relname);
          assert.ok(found, `${table.relname} must exist`);
          for (const column of table.columns) {
            assert.deepEqual(found.columns.find(value => value[0] === column[0]), column, `${table.relname}.${column[0]} must match`);
          }
          // Other modules may add columns/indexes to shared tables. Every DDL
          // obligation of these migrations must exist; additive extras are kept.
          for (const field of ["constraints", "indexes"] as const) {
            for (const value of table[field] ?? []) assert.ok(found[field]?.includes(value), `${table.relname} missing ${value}`);
          }
        }
        const target = await pool.connect();
        try {
          await target.query("BEGIN");
          for (const version of missing) {
            await target.query(`insert into ${version.ledger}(version,name,checksum) values($1,$2,$3)`, [version.version, version.name, version.checksum]);
          }
          await target.query("COMMIT");
        } catch (error) { await target.query("ROLLBACK"); throw error; }
        finally { target.release(); }
        console.log(JSON.stringify({ event: "schema_only_ledgers_verified", tables: expected.length, versionsRestored: missing.length }));
      } finally { client.release(); }
    } finally { await reference.end(); await pool.query(`drop database ${name}`); }
  }
  const client = await pool.connect();
  try { for (const module of modules) await module.run(client); }
  finally { client.release(); }
}
