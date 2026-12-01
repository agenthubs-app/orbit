// @ts-nocheck — demo seed script run with tsx; excluded from the app build type check.
/** Read the product routes and database to verify FIX7 without any writes. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Client } from "pg";
import { assertDemoDatabase, DEMO_DB_NAME } from "./fixture";
import { createEventJourneyRoutes, configuredJourneyLiveService } from "../../features/events/journey/handlers";
import { createMyEventsRoute } from "../../features/events/mine/configured";
import { createPostgresMyEventsReader } from "../../features/events/mine/service";

const url = process.env.ORBIT_EVENT_DATABASE_URL ?? "";
assertDemoDatabase(url);
const ids = [701, 702, 703, 704].map(n => `d0202612-0000-4000-8000-${String(n).padStart(12, "0")}`);
async function main() {
  const accounts = JSON.parse(await readFile(new URL("./out/accounts.json", import.meta.url), "utf8")) as Record<string, { accountId: string }>;
  const pg = new Client({ connectionString: url }); await pg.connect();
  try {
    assert.equal((await pg.query("select current_database() db")).rows[0]?.db, DEMO_DB_NAME);
    const aiBefore = Number((await pg.query("select count(*)::int n from ai_usage_calls")).rows[0]?.n);
    const query = async (sql: string, values?: readonly unknown[]) => ({ rows: (await pg.query(sql, values ? [...values] : undefined)).rows });
    const discover = createEventJourneyRoutes({ resolveActor: async () => ({ id: accounts.U001.accountId } as any), resolveMode: () => "live", liveService: configuredJourneyLiveService }).discover;
    const discoverResponse = await discover(new Request("http://localhost:3999/api/events/discover?period=upcoming"));
    const discoverBody = await discoverResponse.json();
    assert.equal(discoverResponse.status, 200, JSON.stringify(discoverBody).slice(0, 600));
    const discoverIds = new Set<string>();
    const walk = (value: unknown): void => { if (!value || typeof value !== "object") return; const row = value as Record<string, unknown>; if (typeof row.eventId === "string") discoverIds.add(row.eventId); for (const child of Object.values(row)) if (typeof child === "object") Array.isArray(child) ? child.forEach(walk) : walk(child); };
    walk(discoverBody);
    for (const id of ids) assert(discoverIds.has(id), `discover missing ${id}`);
    const mine = createMyEventsRoute({ resolveActor: async () => ({ id: accounts.U001.accountId } as any), reader: () => createPostgresMyEventsReader({ query, workspaceId: "workspace:default", strict: true }) });
    const mineResponse = await mine(new Request("http://localhost:3999/api/events/mine?range=upcoming"));
    const mineBody = await mineResponse.json();
    assert.equal(mineResponse.status, 200, JSON.stringify(mineBody).slice(0, 600));
    const mineItems = mineBody.data?.items ?? [];
    assert.deepEqual(mineItems.map((item: { eventId: string }) => item.eventId), [ids[3]]);
    assert.equal(mineBody.data.upcomingCount, 1);
    const rows = (await pg.query(`select e.event_id,e.title,e.lifecycle_state_v2,e.organizer_profile_id,e.source_payload->'host'->>'feeKind' as fee_kind,
      (e.source_payload->'host'->>'capacity')::int capacity,jsonb_array_length(e.source_payload->'agenda') agenda_count,
      count(m.actor_id) filter (where m.status='rsvped')::int registrations
      from event_ops_events e left join event_ops_membership_heads m on m.workspace_id=e.workspace_id and m.event_id=e.event_id
      where e.workspace_id='workspace:default' and e.event_id=any($1::text[])
      group by e.workspace_id,e.event_id order by e.event_id`, [ids])).rows;
    assert.equal(rows.length, 4);
    for (const row of rows) { assert.equal(row.lifecycle_state_v2, "published"); assert(row.registrations >= 5 && row.registrations <= 15); assert(row.agenda_count >= 3 && row.agenda_count <= 5); }
    const aiAfter = Number((await pg.query("select count(*)::int n from ai_usage_calls")).rows[0]?.n);
    assert.equal(aiAfter, aiBefore);
    console.log(JSON.stringify({ database: DEMO_DB_NAME, discoverStatus: discoverResponse.status, discoverIds: [...discoverIds].filter(id => ids.includes(id)), mineStatus: mineResponse.status, mineItems, upcomingCount: mineBody.data.upcomingCount, rows, aiUsageCallsBefore: aiBefore, aiUsageCallsAfter: aiAfter }, null, 2));
  } finally { await pg.end(); }
}
main().catch(error => { console.error(error instanceof Error ? error.message : "FIX7_VERIFY_FAILED"); process.exitCode = 1; });
