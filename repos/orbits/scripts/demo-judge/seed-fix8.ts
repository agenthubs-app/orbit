// @ts-nocheck — demo seed script run with tsx; excluded from the app build type check.
/** Attach local static cover images to the eight judge-demo events. */
import assert from "node:assert/strict";
import { stat } from "node:fs/promises";
import { resolve } from "node:path";
import { Client } from "pg";
import { assertDemoDatabase, DEMO_DB_NAME, DEMO_EVENTS } from "./fixture";
import { createHostLifecycle } from "../../features/events/host/storage/lifecycle";

const url = process.env.ORBIT_EVENT_DATABASE_URL ?? "";
assertDemoDatabase(url);

const workspaceId = "workspace:default";
const covers = [
  ...DEMO_EVENTS.map((event, index) => ({
    key: event.key,
    id: `d0202612-0000-4000-8000-${event.key.slice(1).padStart(12, "0")}`,
    title: event.title,
    file: `e${String(index + 1).padStart(3, "0")}.webp`,
  })),
  { key: "F701", id: "d0202612-0000-4000-8000-000000000701", title: "制造业 DX 实践分享会：文档与质检自动化", file: "e005.webp" },
  { key: "F702", id: "d0202612-0000-4000-8000-000000000702", title: "关西企业 × AI 商务交流沙龙", file: "e006.webp" },
  { key: "F703", id: "d0202612-0000-4000-8000-000000000703", title: "中日跨境创业者新年交流会", file: "e007.webp" },
  { key: "F704", id: "d0202612-0000-4000-8000-000000000704", title: "日本市场 AI 产品与渠道合作对接会", file: "e008.webp" },
];

async function main() {
  const coverDir = resolve("/tmp/orbit-demo-wt/repos/orbits/public/demo-covers");
  for (const cover of covers) {
    const image = await stat(resolve(coverDir, cover.file));
    assert(image.isFile() && image.size > 0 && image.size <= 400_000, `Invalid image ${cover.file}`);
  }

  const pg = new Client({ connectionString: url });
  await pg.connect();
  const client: any = {
    query: async (sql: string, values?: readonly unknown[]) => {
      const result = await pg.query(sql, values ? [...values] : undefined);
      return { rows: result.rows, rowCount: result.rowCount ?? 0 };
    },
    transaction: async <T>(fn: (tx: any) => Promise<T>) => {
      await pg.query("begin");
      try { const result = await fn(client); await pg.query("commit"); return result; }
      catch (error) { await pg.query("rollback"); throw error; }
    },
    close: async () => {},
  };

  try {
    assert.equal((await pg.query("select current_database() as db")).rows[0]?.db, DEMO_DB_NAME);
    const host = createHostLifecycle({ client, workspaceId });
    const counts = { inserted: 0, updated: 0, skipped: 0 };
    for (const cover of covers) {
      const row = (await pg.query(
        "select title, lifecycle_state_v2, source_payload->>'coverUrl' as cover_url from event_ops_events where workspace_id=$1 and event_id=$2",
        [workspaceId, cover.id],
      )).rows[0];
      assert(row && row.title === cover.title, `Missing or mismatched event ${cover.key}`);
      assert(row.lifecycle_state_v2 !== "archived" && row.lifecycle_state_v2 !== "cancelled", `Read-only event ${cover.key}`);
      const path = `/demo-covers/${cover.file}`;
      if (row.cover_url === path) { counts.skipped++; continue; }
      await host.setCover(cover.id, path);
      if (row.cover_url) counts.updated++; else counts.inserted++;
    }
    const checked = [];
    for (const cover of covers) {
      const path = `/demo-covers/${cover.file}`;
      const row = (await pg.query(
        "select source_payload->>'coverUrl' as cover_url, event_version from event_ops_events where workspace_id=$1 and event_id=$2",
        [workspaceId, cover.id],
      )).rows[0];
      assert.equal(row?.cover_url, path);
      checked.push({ key: cover.key, eventId: cover.id, coverUrl: path, eventVersion: row.event_version });
    }
    console.log(JSON.stringify({ database: DEMO_DB_NAME, counts, checked }, null, 2));
  } finally { await pg.end(); }
}

main().catch(error => { console.error(error instanceof Error ? error.message : "FIX8_FAILED"); process.exitCode = 1; });
