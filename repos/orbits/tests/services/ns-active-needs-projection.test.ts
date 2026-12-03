import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { Pool } from "pg";
import { readActivePlanNeedsProjection } from "../../features/plans/active-needs-projection";
import { readDiscoverIndustryCounts } from "../../features/events/journey/discover-industry-counts";
import { createActivePlanNeedsGet } from "../../app/api/agent/plans/active-needs/handlers";
import { networkPlanGapRows, readNetworkPlanNeeds } from "../../app/(app)/app/orbit-ns/network/network-plan-gaps";
import { setSharedReadAccount } from "../../app/(app)/app/orbit-shared-read";
import { markAllAnswersStale } from "../../app/(app)/app/orbit-last-answer";
import type { TransactionalSqlExecutor } from "../../shared/storage/transactional-postgres";

test("active needs route authenticates, fails closed, and distinguishes no plan from read failure", async () => {
  let reads = 0;
  const runtime = () => { reads++; return null; };
  const guest = await createActivePlanNeedsGet({ resolveActor: async () => null, runtime })();
  assert.equal(guest.status, 401); assert.equal(reads, 0);
  const resolveActor = async () => ({ id: "owner" }) as never;
  assert.equal((await createActivePlanNeedsGet({ resolveActor, runtime })()).status, 503);
  const fakeRuntime = () => ({ workspaceId: "w", client: { query: async (_sql: string, values: unknown[]) => {
    assert.deepEqual(values, ["w", "owner"]); return { rows: [] };
  } } }) as never;
  const response = await createActivePlanNeedsGet({ resolveActor, runtime: fakeRuntime })();
  assert.equal(response.status, 200); assert.match(response.headers.get("cache-control")!, /private, no-store/);
  assert.deepEqual((await response.json()).data, { hasPlan: false, needs: [] });
  const failed = await createActivePlanNeedsGet({ resolveActor, runtime: () => { throw Error("secret"); } })();
  assert.equal(failed.status, 503); assert.doesNotMatch(await failed.text(), /secret/);
});

test("zero-contact gap projection preserves the no-plan state, omits completed needs, and uses existing gap order", () => {
  assert.equal(networkPlanGapRows(null), null);
  assert.equal(networkPlanGapRows({ hasPlan: false, needs: [] }), null);
  const needs = [
    { planId: "p", needId: "b", title: "B", targetCount: 3, linkedCount: 0 },
    { planId: "p", needId: "a", title: "A", targetCount: 3, linkedCount: 0 },
    { planId: "p", needId: "c", title: "C", targetCount: 2, linkedCount: 2 },
  ];
  assert.deepEqual(networkPlanGapRows({ hasPlan: true, needs }), [["A", 0, 3], ["B", 0, 3]]);
  assert.equal(networkPlanGapRows({ hasPlan: true, needs: [] }), null);
  assert.equal(needs[0].needId, "b");
});

const url = process.env.ORBIT_NS_PROJECTION_TEST_DATABASE_URL;
test("plan needs share fresh answers by account, refresh after writes, and reject an account switch", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  try {
    setSharedReadAccount("projection-test-owner");
    globalThis.fetch = async () => { calls++; return Response.json({ success: true, data: { hasPlan: false, needs: [] } }); };
    await readNetworkPlanNeeds(); await readNetworkPlanNeeds(); assert.equal(calls, 1);
    markAllAnswersStale(); await readNetworkPlanNeeds(); assert.equal(calls, 2);
    setSharedReadAccount("projection-test-other"); await readNetworkPlanNeeds(); assert.equal(calls, 3);
    globalThis.fetch = async () => {
      setSharedReadAccount("projection-test-third");
      return Response.json({ success: true, data: { hasPlan: true, needs: [] } });
    };
    await assert.rejects(readNetworkPlanNeeds(true), /Account changed/);
  } finally { globalThis.fetch = originalFetch; setSharedReadAccount(null); }
});

test("local PostgreSQL: actor/workspace isolation, stored plan needs only, exact industry aggregates", { skip: !url }, async () => {
  assert.ok(url); assert.ok(["localhost", "127.0.0.1"].includes(new URL(url).hostname));
  const schema = `ns_projection_${randomUUID().replaceAll("-", "")}`;
  const pool = new Pool({ connectionString: url, options: `-c search_path=${schema} -c statement_timeout=5000` });
  try {
    await pool.query(`create schema ${schema}`);
    // Minimal authority tables in an isolated local schema; no production migrations.
    await pool.query(`create table plans (workspace_id text, actor_id text, id text, status text, model_version int);
      create table plan_items (workspace_id text, actor_id text, plan_id text, id text, title text, kind text, skipped_at timestamptz, criteria jsonb, contact_links jsonb, sort_key int);
      create table orbit_records (workspace_id text, collection_name text, user_id text, lifecycle_state text, payload jsonb, updated_at timestamptz default now(), record_id text);
      create table event_ops_membership_heads (workspace_id text, event_id text, actor_id text, status text);
      insert into plans values ('w','owner','p','active',2),('w','owner','v1','active',1),('w','other','secret','active',2),('other','owner','foreign','active',2),('w','owner','old','archived',2);
      insert into plan_items values ('w','owner','p','need','Stored title','network_need',null,'{"targetCount":4}','[{"contactId":"secret"}]',0),
        ('w','owner','p','skip','Skipped','network_need',now(),'{}','[]',1),('w','owner','p','event','Event','event',null,'{}','[]',2),
        ('w','owner','v1','legacy','Legacy need','network_need',null,'{}','[]',0),
        ('w','other','secret','hidden','Private need','network_need',null,'{}','[]',0),
        ('other','owner','foreign','foreign-need','Foreign need','network_need',null,'{}','[]',0),
        ('w','owner','old','old-need','Archived need','network_need',null,'{}','[]',0)`);
    const client: TransactionalSqlExecutor = { query: async (sql, values) => {
      assert.match(sql.trim(), /^(?:\/\*[\s\S]*?\*\/\s*)?(?:select|with)\b/i);
      const result = await pool.query(sql, [...values ?? []]); return { rows: result.rows };
    } };
    const projection = await readActivePlanNeedsProjection(client, "w", "owner");
    assert.deepEqual(projection, { hasPlan: true, needs: [
      { planId: "p", needId: "need", title: "Stored title", targetCount: 4, linkedCount: 1 },
      { planId: "v1", needId: "legacy", title: "Legacy need", targetCount: 1, linkedCount: 0 },
    ] });
    assert.deepEqual(await readActivePlanNeedsProjection(client, "w", "nobody"), { hasPlan: false, needs: [] });
    await pool.query(`insert into plans values ('w','empty','empty','active',2)`);
    assert.deepEqual(await readActivePlanNeedsProjection(client, "w", "empty"), { hasPlan: true, needs: [] });
    for (const [actor, industry] of [["owner", "technology_internet"], ["same", "technology_internet"], ["different", "finance_investment"], ["cancelled", "technology_internet"], ["deleted", "technology_internet"], ["pending", "technology_internet"]]) {
      await pool.query(`insert into orbit_records values ('w','profiles',$1,$2,$3,now(),$1)`, [actor, actor === "deleted" ? "deleted" : "active", { publicProfile: { primaryIndustryId: industry }, privateNotes: "must not leave SQL" }]);
    }
    await pool.query(`insert into event_ops_membership_heads values ('w','e','owner','rsvped'),('w','e','same','rsvped'),('w','e','same','rsvped'),('w','e','different','rsvped'),('w','e','cancelled','cancelled'),('w','e','deleted','rsvped'),('w','e','pending','pending_review'),('other','e','same','rsvped')`);
    assert.deepEqual(await readDiscoverIndustryCounts(client.query, "w", "owner", ["e", "zero"]), new Map([["e", 1], ["zero", 0]]));
    assert.equal(await readDiscoverIndustryCounts(client.query, "w", "missing", ["e"]), null);
    assert.equal(await readDiscoverIndustryCounts(client.query, "other", "owner", ["e"]), null);
    await pool.query(`update orbit_records set payload='{"publicProfile":{"primaryIndustryId":""}}' where user_id='owner'`);
    assert.equal(await readDiscoverIndustryCounts(client.query, "w", "owner", ["e"]), null);
  } finally {
    await pool.query(`drop schema ${schema} cascade`); await pool.end();
  }
});
