import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test from "node:test";
import { Pool } from "pg";
import { ORBIT_RECORDS_SCHEMA_SQL } from "../../shared/storage/migrations";
import { createTransactionalPostgresClient } from "../../shared/storage/transactional-postgres";
import { runEventOperationsMigrations } from "../../features/events/event-operations/storage/migrations";
import { readAccountDeletionSummary } from "../../features/account/data-rights/deletion-summary";
import { purgeAccountEvents } from "../../features/account/data-rights/purge/events";
import { createAccountDeletionRecordStore } from "../../features/account/data-rights/deletion-records";
import { createPostgresLiveRecordStore } from "../../shared/storage/postgres-live-record-store";
import { createEncryptedIntegrationTokenVault } from "../../features/integrations/token-vault";
import { createIntegrationHealthStore } from "../../features/integrations/health-store";

const url = process.env.ORBIT_EVENT_DATABASE_URL;
const local = (() => { try { const u = new URL(url!); return ["localhost", "127.0.0.1"].includes(u.hostname) && u.pathname === "/orbit_line_c_test"; } catch { return false; } })();

test("summary counts owned data in SQL; canonical and legacy blockers match submission and purge", { skip: local ? false : "requires local orbit_line_c_test" }, async () => {
  const schema = `g1f_${randomUUID().replaceAll("-", "")}`;
  const pool = new Pool({ connectionString: url, max: 2, options: `-c search_path=${schema}` });
  const db = createTransactionalPostgresClient({ connectionString: url!, pool });
  try {
    await pool.query(`create schema ${schema}`); await pool.query(ORBIT_RECORDS_SCHEMA_SQL); await runEventOperationsMigrations(pool);
    await pool.query(`create table plans(workspace_id text,actor_id text,id text);
      create table plan_log(workspace_id text,actor_id text,id text);
      create table plan_items(workspace_id text,actor_id text,id text,kind text);
      insert into plans values('space','actor','p'),('space','other','q');
      insert into plan_log values('space','actor','l'),('space','actor','l2');
      insert into plan_items values('space','actor','t','action'),('space','actor','e','event');`);
    const insert = (collection: string, id: string, owner: string, payload: unknown, lifecycle = "active") => pool.query(`insert into orbit_records
      (workspace_id,collection_name,record_id,user_id,source_type,source_id,payload,lifecycle_state,created_at,updated_at)
      values('space',$1,$2,$3,'test',$2,$4::jsonb,$5,now(),now())`, [collection,id,owner,JSON.stringify(payload),lifecycle]);
    await insert("contacts", "c", "actor", {}); await insert("contacts", "c2", "actor", {});
    await insert("contacts", "deleted", "actor", {}, "deleted"); await insert("contacts", "theirs", "other", {});
    await insert("businessCardBatchItems", "card", "actor", { item: { actorId: "actor", confirmedContactId: "c", imagePath: "card.jpg" } });
    await insert("notes", "n", "actor", { note: { accountId: "actor", ownerUserId: "actor", noteKind: "voice" } });
    await insert("notes", "unowned", "actor", { note: { accountId: "other", ownerUserId: "actor", noteKind: "voice" } });
    await pool.query(`insert into event_ops_events(workspace_id,event_id,organizer_actor_id,title,starts_at,ends_at,source_payload,lifecycle_state,revision,created_at,updated_at)
      values('space','past','other','Past',now()-interval '1 day',null,'{}','active',1,now(),now()),
      ('space','upcoming','other','Upcoming',now()+interval '1 day',null,'{}','active',1,now(),now()),
      ('space','host','actor','Host',now()+interval '2 days',null,'{}','active',1,now(),now()),
      ('space','draft','other','Draft',now()-interval '1 day',null,'{}','active',1,now(),now());
      update event_ops_events set lifecycle_state_v2='published' where event_id in ('past','upcoming');`);
    // Heads deliberately carry no PII; the blocked branch throws before purge touches participant records.
    const member = async (event: string, actor: string, status = "rsvped") => {
      await pool.query(`insert into event_ops_profile_versions(workspace_id,event_id,participant_id,profile_version,actor_id,profile_payload,profile_hash,source_registration_id,created_at,effective_at)
        values('space',$1,$2,1,$2,'{}','hash',$2,now(),now()) on conflict do nothing`, [event,actor]);
      await pool.query(`insert into event_ops_profile_heads(workspace_id,event_id,participant_id,actor_id,profile_version,updated_at)
        values('space',$1,$2,$2,1,now()) on conflict do nothing`, [event,actor]);
      await pool.query(`insert into event_ops_membership_versions(workspace_id,event_id,actor_id,membership_version,participant_id,profile_version,status,registered_at,late_registration,source_registration_id,created_at,effective_at,origin)
        values('space',$1,$2,1,$2,1,$3,now(),false,$2,now(),now(),'legacy_registration') on conflict do nothing`, [event,actor,status]);
      await pool.query(`insert into event_ops_membership_heads(workspace_id,event_id,actor_id,membership_version,participant_id,profile_version,status,updated_at)
        values('space',$1,$2,1,$2,1,$3,now()) on conflict do nothing`, [event,actor,status]);
    };
    await member("past", "actor"); await member("upcoming", "actor"); await member("draft", "actor");
    let statements = 0;
    const summary = () => { statements = 0; return readAccountDeletionSummary({ db: { query: async (sql, values) => { statements++; assert.ok(!/\b(insert|update|delete)\s+(into|from|orbit_)/i.test(sql)); return db.query(sql,values); } }, workspaceId: "space", actorId: "actor", integrationUserId: "profile" }); };
    const first = await summary();
    assert.deepEqual(first.contacts, { count: 2, withCardImages: 1 }); assert.deepEqual(first.memos, { count: 1, voice: 1 });
    assert.deepEqual(first.plans, { goals: 1, progressLogs: 2, tasks: 1 }); assert.deepEqual(first.events, { attended: 1, hosted: 1 });
    assert.deepEqual(first.hostBlockers, []); assert.ok(statements <= 6);
    // Exercise the worst case: all three connected providers and their health records.
    const savedEnv = { ...process.env };
    try {
      process.env.ORBIT_LOCAL_WORKSPACE_ID = "space";
      process.env.ORBIT_INTEGRATION_TOKEN_KEY = randomBytes(32).toString("base64");
      const records = createPostgresLiveRecordStore({ client: pool });
      const vault = createEncryptedIntegrationTokenVault({ store: records, workspaceId: "space", userId: "profile", encryptionKeyBase64: process.env.ORBIT_INTEGRATION_TOKEN_KEY });
      const health = createIntegrationHealthStore({ store: records, workspaceId: "space", userId: "profile" });
      for (const [provider, prefix, scopes] of [["gmail","ORBIT_GMAIL","gmail.metadata"],["google_calendar","ORBIT_GOOGLE_CALENDAR","calendar.events.readonly"],["microsoft_graph","ORBIT_MICROSOFT_GRAPH","calendars.read"]] as const) {
        for (const name of ["AUTHORIZATION_ENDPOINT","TOKEN_ENDPOINT","API_BASE_URL","REDIRECT_URI"]) process.env[`${prefix}_${name}`] = "https://example.test";
        process.env[`${prefix}_CLIENT_ID`] = "test"; process.env[`${prefix}_CLIENT_SECRET`] = "test"; process.env[`${prefix}_SCOPES`] = scopes;
        await vault.save(provider, { accessToken: "local-test-only", tokenType: "Bearer", scopes: [scopes] }, new Date().toISOString());
        await health.save({ provider, status: "healthy", checkedAt: new Date().toISOString(), message: "test", latencyMs: 1 });
      }
      const connected = await summary();
      assert.deepEqual([...connected.connections].sort(), ["gmail","google_calendar","microsoft"]);
      assert.equal(statements,6);
      await health.save({ provider: "gmail", status: "degraded", checkedAt: new Date().toISOString(), message: "test", latencyMs: 1 });
      assert.ok(!(await summary()).connections.includes("gmail"));
    } finally {
      for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
      Object.assign(process.env, savedEnv);
    }
    // An actor with no records can purge iff the same summary has no blockers.
    assert.deepEqual((await readAccountDeletionSummary({ db, workspaceId: "space", actorId: "empty", integrationUserId: "empty" })).hostBlockers, []);
    await purgeAccountEvents(db, "space", "empty");
    await member("host", "guest");
    const store = createAccountDeletionRecordStore({ db, workspaceId: "space" });
    const receipt = await store.issueReceipt("actor", "profile", "deletion-request", new Date());
    assert.equal((await summary()).hostBlockers[0]?.registered, 1);
    assert.equal((await store.request("actor", "profile", receipt)).kind, "host-blocked");
    await assert.rejects(purgeAccountEvents(db,"space","actor"), /HOST_EVENT_HAS_REGISTRATIONS/);
    await pool.query("delete from event_ops_membership_heads where event_id='host'");
    await insert("events", "legacy", "actor", { title: "Legacy", startsAt: "2020-01-01T00:00:00Z" }, "deleted");
    await insert("event_registrations", "guest", "other", { registration: { eventId: "legacy", status: "rsvped" } }, "deleted");
    assert.equal((await summary()).hostBlockers[0]?.eventId, "legacy");
    assert.equal((await store.request("actor", "profile", receipt)).kind, "host-blocked");
    await assert.rejects(purgeAccountEvents(db,"space","actor"), /HOST_EVENT_HAS_REGISTRATIONS/);
    // More than three previews remain blocking; self/cancelled/other-workspace guests do not count.
    for (let n=0;n<4;n++) { await insert("events",`extra${n}`,"actor",{ title:`Extra ${n}`, startsAt:`2021-01-0${n+1}T00:00:00Z` }); await insert("event_registrations",`extra${n}`,"other",{ registration:{eventId:`extra${n}`,status:"rsvped"} }); }
    const limited = (await summary()).hostBlockers;
    assert.equal(limited.length,3); assert.deepEqual(limited.map(e=>e.eventId),["legacy","extra0","extra1"]);
    await insert("events","host","actor",{ title:"Duplicate", startsAt:"2030-01-01T00:00:00Z" });
    await member("host","guest"); await insert("event_registrations","duplicate","guest",{registration:{eventId:"host",status:"rsvped"}});
    await pool.query("delete from orbit_records where collection_name in ('events','event_registrations') and record_id not in ('host','duplicate')");
    assert.equal((await summary()).hostBlockers[0]?.registered,1);
  } finally { await pool.query(`drop schema if exists ${schema} cascade`); await db.close(); }
});

test("legacy events with a non-timestamp startsAt (e.g. 未定) never break summary or purge", { skip: local ? false : "requires local orbit_line_c_test" }, async () => {
  const schema = `g1f_${randomUUID().replaceAll("-", "")}`;
  const pool = new Pool({ connectionString: url, max: 2, options: `-c search_path=${schema}` });
  const db = createTransactionalPostgresClient({ connectionString: url!, pool });
  try {
    await pool.query(`create schema ${schema}`); await pool.query(ORBIT_RECORDS_SCHEMA_SQL); await runEventOperationsMigrations(pool);
    await pool.query(`create table plans(workspace_id text,actor_id text,id text);
      create table plan_log(workspace_id text,actor_id text,id text);
      create table plan_items(workspace_id text,actor_id text,id text,kind text);`);
    const insert = (collection: string, id: string, owner: string, payload: unknown) => pool.query(`insert into orbit_records
      (workspace_id,collection_name,record_id,user_id,source_type,source_id,payload,lifecycle_state,created_at,updated_at)
      values('space',$1,$2,$3,'test',$2,$4::jsonb,'active',now(),now())`, [collection,id,owner,JSON.stringify(payload)]);
    const summary = () => readAccountDeletionSummary({ db, workspaceId: "space", actorId: "actor", integrationUserId: "profile" });
    // No guests: the bad date must not throw anywhere, and nothing blocks.
    await insert("events", "tbd", "actor", { title: "TBD", startsAt: "未定" });
    await insert("events", "bad", "actor", { title: "Bad", startAt: "2026-02-31" });
    assert.deepEqual((await summary()).hostBlockers, []);
    await purgeAccountEvents(db, "space", "actor");
    // With another actor's RSVP the event blocks (startsAt unknown → null), and purge refuses for that reason only.
    await insert("events", "tbd2", "actor", { title: "TBD 2", startsAt: "未定" });
    await insert("event_registrations", "guest", "other", { registration: { eventId: "tbd2", status: "rsvped" } });
    const blockers = (await summary()).hostBlockers;
    assert.deepEqual(blockers.map((e) => [e.eventId, e.startsAt, e.registered]), [["tbd2", null, 1]]);
    await assert.rejects(purgeAccountEvents(db, "space", "actor"), /HOST_EVENT_HAS_REGISTRATIONS/);
  } finally { await pool.query(`drop schema if exists ${schema} cascade`); await db.close(); }
});
