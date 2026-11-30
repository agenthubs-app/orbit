/**
 * 本人资料字段来源回填（2026-11-30）。
 *
 *   npx tsx scripts/backfill-profile-field-sources.ts [--apply] [--expect N]
 *
 * 新功能上线前的资料没有逐字段来源：有值的 姓名 / 公司 / 役職 / 自己紹介 / 邮箱 / 电话 / LINE / WeChat 一律记成「本人」(self)，
 * 已有来源的字段不动。不调 AI、不改任何字段值。
 * 不带 --apply 只预演（打印库名、要改的行数与样例）；--apply 才写，可加 --expect N 要求要改的行数等于预演看到的 N，不等就不写。
 * 每行按读到的 updated_at 条件写入：期间被本人保存过的行跳过（它保存时已按新规则记了来源）。
 * 回填不改 updated_at（资料内容没变，不触发客户端冲突 / 同步）。
 * 生产按惯例在不 promote 的部署构建里跑：先预演再 --apply --expect N。
 */
import { Pool } from "pg";

import { backfillProfileFieldSources, profileFieldSourceValues } from "../features/profile/field-sources";
import { resolveLiveDatabaseConnectionConfig } from "../shared/storage/live-database-config";
import { loadLocalEnv } from "./load-local-env";

const tag = "[field-sources]";
const arg = (name: string) => {
  const at = process.argv.indexOf(`--${name}`);
  return at > 0 ? process.argv[at + 1] : undefined;
};
const flag = (name: string) => process.argv.includes(`--${name}`);

type Row = { record_id: string; updated_at: string; payload: Record<string, any> };

/** 一行资料要写的 fieldSources；null = 不用改。纯函数，测试直接用。 */
export function fieldSourcesBackfillFor(payload: Record<string, any> | null | undefined) {
  const p = payload ?? {};
  return backfillProfileFieldSources(p.fieldSources, profileFieldSourceValues({
    displayName: p.displayNameConfirmed === false ? "" : typeof p.displayName === "string" ? p.displayName : "",
    organization: typeof p.organization === "string" ? p.organization : "",
    role: typeof p.role === "string" ? p.role : "",
    bio: typeof p.publicProfile?.bio === "string" ? p.publicProfile.bio : "",
    handles: p.handles && typeof p.handles === "object" ? p.handles : undefined,
  }));
}

async function main() {
  loadLocalEnv();
  const apply = flag("apply");
  const expect = arg("expect");
  const config = resolveLiveDatabaseConnectionConfig();
  if (!config) throw new Error("DATABASE_UNCONFIGURED");
  const pool = new Pool({ connectionString: config.connectionString, max: 2 });
  const workspaceId = config.workspaceId;
  try {
    const who = await pool.query("select current_database() as db");
    console.info(`${tag} db=${who.rows[0].db} vercelEnv=${process.env.VERCEL_ENV ?? "none"} apply=${apply} expect=${expect ?? "-"}`);
    const rows = await pool.query<Row>(
      `select record_id, updated_at::text as updated_at, payload from orbit_records
        where workspace_id = $1 and collection_name = 'profiles' and lifecycle_state <> 'deleted'
        order by created_at, record_id`,
      [workspaceId],
    );
    const todo = rows.rows.flatMap((row) => { const next = fieldSourcesBackfillFor(row.payload); return next ? [{ row, next }] : []; });
    const perKey: Record<string, number> = {};
    for (const { row, next } of todo) for (const k of Object.keys(next)) if (!row.payload?.fieldSources?.[k]) perKey[k] = (perKey[k] ?? 0) + 1;
    console.info(`${tag} profiles=${rows.rows.length} toUpdate=${todo.length} fields=${JSON.stringify(perKey)}`);
    for (const { row, next } of todo.slice(0, 5)) console.info(`${tag} sample ${row.record_id} ${JSON.stringify(next)}`);
    if (!apply) { console.info(`${tag} DRY RUN — nothing written. Apply with: --apply --expect ${todo.length}`); return; }
    if (expect !== undefined && Number(expect) !== todo.length) throw new Error(`EXPECT_MISMATCH expected=${expect} actual=${todo.length}`);
    let written = 0; let skipped = 0;
    for (const { row, next } of todo) {
      const res = await pool.query(
        `update orbit_records set payload = jsonb_set(payload, '{fieldSources}', $4::jsonb)
          where workspace_id = $1 and collection_name = 'profiles' and record_id = $2 and updated_at = $3::timestamptz`,
        [workspaceId, row.record_id, row.updated_at, JSON.stringify(next)],
      );
      if (res.rowCount === 1) written += 1; else skipped += 1;
    }
    console.info(`${tag} DONE written=${written} skippedChangedMeanwhile=${skipped}`);
  } finally {
    await pool.end();
  }
}

if (process.argv[1]?.endsWith("backfill-profile-field-sources.ts")) {
  main().catch((error) => {
    console.error(`${tag} FAILED ${(error as Error).message.slice(0, 200)}`);
    process.exitCode = 1;
  });
}
