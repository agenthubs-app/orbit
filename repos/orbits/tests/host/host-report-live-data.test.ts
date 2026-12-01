import assert from "node:assert/strict";
import test from "node:test";
import { Client } from "pg";
import { createHostReportReads } from "../../features/events/host/report-reads";
import { reportVM } from "../../app/(app)/app/orbit-ns/host/report/report-live";
import { nsHostReportDesignFixture } from "../../shared/mock/ns-design/host-report";
import type { HostReportResponse } from "../../shared/contract/host-console";
import { hostReportMineObject } from "../../shared/api-schema/host-console";

test("H5 live mapper: absent uses admitted, suppressed counts never fall back to overview, no sample/plan claims", () => {
  const fixture = nsHostReportDesignFixture("all");
  const event = { ...fixture.console.event!, status: "ended" as const, approvedCount: 12 };
  const all = { state: "after", applied: 20, checkedIn: 5, checkInRate: 63, exchanges: null, tables: [],
    funnel: { exchanged: null, drafted: null, followed: null, meetings: null }, standing: [], trend: [], trendLabels: [] };
  const data = { view: "all", event, all, mine: null } as unknown as HostReportResponse;
  const vm = reportVM(data, fixture.console);
  assert.equal(vm.absent, 7);
  assert.equal(reportVM({ ...data, event: { ...event, approvedCount: 8 } }, fixture.console).absent, null, "derived small cells remain suppressed");
  assert.equal(vm.sample, false);
  const hidden = reportVM({ ...data, all: { ...data.all!, checkedIn: null } }, fixture.console);
  assert.equal(hidden.console.head.numbers[1]?.value, "—");
  assert.equal(hidden.absent, null);
  const mine = reportVM({ ...data, view: "mine", all: null, mine: { followed: 1, followTotal: 2, unfollowed: [] } as never }, fixture.console);
  assert.deepEqual(mine.contributions, []);
  assert.doesNotMatch(JSON.stringify(mine.why), /プラン|求めている/);
  const withPlan = reportVM({ ...data, view: "mine", all: null, mine: { followed: 1, followTotal: 2, unfollowed: [], hasPlan: true,
    contributions: [{ label: "Investors", delta: 2, goal: "Funding", have: 3, target: 7 }, { label: "Buyers", delta: 1, goal: "Sales", have: 1, target: 3 }] } as never }, fixture.console);
  assert.equal(withPlan.noPlan, false);
  assert.equal(withPlan.contributions.length, 2);
  assert.match(JSON.stringify(withPlan.contributions), /Funding|Sales/);
});

const databaseUrl = process.env.ORBIT_EVENT_DATABASE_URL;
test("H5 report SQL: real PostgreSQL, owner/event/workspace isolation, completion/reopen/delete and confirmed meetings", { skip: !databaseUrl }, async () => {
  const url = new URL(databaseUrl!);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname), "local test DB only");
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query("begin");
    // Temporary shadows only; no persistent schema, migration or QA data changes.
    await client.query(`create temporary table event_ops_contact_requests (workspace_id text, event_id text, relationship_pair_id text, status text,
      requester_actor_id text, target_actor_id text, accepted_at timestamptz, requester_participant_id text, target_participant_id text) on commit drop`);
    await client.query(`create temporary table event_ops_relationship_sides (workspace_id text, relationship_pair_id text, owner_actor_id text,
      other_actor_id text, contact_id text, connection_id text) on commit drop`);
    await client.query(`create temporary table orbit_records (workspace_id text, collection_name text, record_id text, user_id text,
      lifecycle_state text default 'active', deleted_at timestamptz, updated_at timestamptz, payload jsonb, target_id text, target_type text) on commit drop`);
    await client.query(`create temporary table appointment_aggregates (workspace_id text, event_id text, relationship_pair_id text,
      owner_actor_id text, invitee_actor_id text, status text) on commit drop`);
    await client.query(`create temporary table event_ops_publication_heads (workspace_id text, event_id text, generation_id text) on commit drop`);
    await client.query(`create temporary table event_ops_seats (workspace_id text, generation_id text, participant_id text, round_number int, table_number int) on commit drop`);
    await client.query(`create temporary table plans (workspace_id text, actor_id text, id text, model_version int, status text, goal_snapshot text) on commit drop`);
    await client.query(`create temporary table plan_flow_commands (workspace_id text, actor_id text, plan_id text, idempotency_key text, kind text, outcome text, response jsonb) on commit drop`);
    await client.query(`create temporary table plan_log (workspace_id text, actor_id text, id text, plan_id text, item_id text, event text, payload jsonb) on commit drop`);
    await client.query(`create temporary table plan_items (workspace_id text, actor_id text, plan_id text, id text, title text, contact_links jsonb, criteria jsonb, sort_key int, kind text, skipped_at timestamptz) on commit drop`);
    for (const [ws, event, pair, peer, status] of [["w", "e", "p1", "a", "accepted"], ["w", "e", "p2", "b", "accepted"], ["w", "e", "p3", "c", "declined"], ["w", "other", "p4", "d", "accepted"], ["other", "e", "p5", "x", "accepted"]]) {
      await client.query("insert into event_ops_contact_requests values ($1,$2,$3,$4,'host',$5,'2026-12-01T00:00:00Z','p-host','p-' || $5)", [ws, event, pair, status, peer]);
      await client.query("insert into event_ops_relationship_sides values ($1,$2,'host',$3,$4,$5),($1,$2,$3,'host',$6,$7)", [ws, pair, peer, `contact-${peer}`, `connection-${peer}`, `host-${peer}`, `back-${peer}`]);
    }
    const put = async (collection: string, id: string, user: string, payload: object, at = "2026-12-02T00:00:00Z") => client.query(
      "insert into orbit_records (workspace_id,collection_name,record_id,user_id,updated_at,payload) values ('w',$1,$2,$3,$4,$5)", [collection, id, user, at, JSON.stringify(payload)]);
    await put("contacts", "contact-a", "host", { accountId: "host", displayName: "A", organization: "Org", role: "Role" });
    await put("contacts", "contact-b", "host", { accountId: "host", displayName: "B" });
    await client.query("insert into event_ops_publication_heads values ('w','e','g')");
    await client.query("insert into event_ops_seats values ('w','g','p-a',1,2),('w','g','p-a',2,3),('w','draft','p-b',1,9)");
    const task = { actorId: "host", contactId: "contact-a", connectionId: "connection-a", status: "completed" };
    await put("tasks", "old", "host", task, "2026-11-30T00:00:00Z");
    await put("tasks", "open", "host", { ...task, status: "open" });
    await put("tasks", "wrong-owner", "a", task);
    await put("tasks", "edited-old-completion", "host", { ...task, completedAt: "2026-11-30T00:00:00Z" });
    await put("tasks", "wrong-payload-owner", "host", { ...task, actorId: "a" });
    const reads = createHostReportReads(client, "w");
    const now = new Date("2026-12-04T00:00:00Z");
    let mine = await reads.mine("host", "e", now);
    assert.deepEqual([mine.followTotal, mine.followed, mine.daysSinceExchange], [2, 0, 3]);
    assert.deepEqual(mine.unfollowed.map(p => p.name), ["A", "B"]);
    assert.deepEqual(mine.unfollowed.map(p => p.table), ["2", null], "published round one only; never draft seating");
    assert.equal(mine.hasPlan, false);
    assert.deepEqual(hostReportMineObject.parse(mine).contributions, []);
    await client.query(`insert into plans values ('w','host','plan',2,'active','Funding')`);
    for (const [item, label, index] of [["i1", "Investors", 1], ["i2", "Buyers", 2]] as const) {
      await client.query(`insert into plan_items values ('w','host','plan',$1,$2,'[{"contactId":"a","state":"established"}]','{"targetCount":3}',$3,'network_need',null)`, [item, label, index]);
    }
    for (const [id, item, event, contact] of [["award1", "i1", "e", "a"], ["award2", "i2", "e", "b"], ["reversed", "i1", "e", "c"], ["elsewhere", "i1", "e-other", "d"]]) {
      await client.query(`insert into plan_log values ('w','host',$1,'plan',$2,'score_awarded',$3)`, [id, item, JSON.stringify({ contactId: contact })]);
      await client.query(`insert into plan_flow_commands values ('w','host','plan',$1,'award','applied',$2)`, [`award:r27-after:${event}:${item}:${contact}`, JSON.stringify({ awardLogId: id })]);
    }
    await client.query(`insert into plan_log values ('w','host','rev','plan','i1','score_reversed','{"awardLogId":"reversed"}')`);
    const contribution = await reads.mine("host", "e", now);
    assert.deepEqual(contribution.contributions, [
      { label: "Investors", delta: 1, goal: "Funding", have: 1, target: 3 },
      { label: "Buyers", delta: 1, goal: "Funding", have: 1, target: 3 },
    ], "only this event's applied, non-reversed awards, one row per actual plan item");
    assert.equal(contribution.contributionLabel, "Investors", "older clients retain the first-row fields");
    assert.equal(hostReportMineObject.parse(contribution).hasPlan, true);
    await put("tasks", "done", "host", task);
    await put("tasks", "duplicate", "host", task);
    mine = await reads.mine("host", "e", now);
    assert.equal(mine.followed, 1, "count people, not tasks");
    assert.deepEqual(mine.unfollowed.map(p => p.contactId), ["contact-b"]);
    assert.deepEqual(await reads.funnel("e"), { drafted: 0, followed: 1, meetings: 0 });
    for (const [id, actor, event, status, body] of [["d1", "host", "e", "ready", "Thanks"], ["d2", "host", "e", "ready", "Thanks again"], ["d3", "a", "e", "failed", "Not generated"], ["d4", "b", "other", "ready", "Other event"]]) {
      await client.query(`insert into orbit_records (workspace_id,collection_name,record_id,user_id,updated_at,payload,target_id,target_type)
        values ('w','event_attendee_post_event_ai_artifacts',$1,$2,now(),$3,$4,'event')`, [id, actor, JSON.stringify({ eventId: event, attendeeActorId: actor, status, artifact: { nextSteps: [{ thanksDraft: { body } }] } }), event]);
    }
    await client.query("insert into appointment_aggregates values ('w','e','p1','host','a','confirmed'),('w','e','p1','host','a','completed'),('w','e','p2','host','b','draft'),('other','e','p2','host','b','confirmed')");
    assert.deepEqual(await reads.funnel("e"), { drafted: 1, followed: 1, meetings: 2 }, "people, not duplicate artifacts/appointments; failed/other-event drafts excluded");
    await client.query("update orbit_records set lifecycle_state='deleted' where record_id='done'");
    await client.query("update orbit_records set payload=jsonb_set(payload,'{status}','\"open\"') where record_id='duplicate'");
    assert.equal((await reads.mine("host", "e", now)).followed, 0);
    const plain = { accountId: "host", ownerUserId: "host", status: "completed", category: "relationship", relatedContactId: "contact-b", relatedEventId: "other" };
    await put("tasks", "plain-other-event", "host", { task: plain });
    assert.equal((await reads.mine("host", "e", now)).followed, 0);
    await put("tasks", "plain-followup", "host", { task: { ...plain, relatedEventId: "e" } });
    assert.equal((await reads.mine("host", "e", now)).followed, 1, "completed canonical event/contact task counts, scheduled task does not");
    await client.query("update orbit_records set updated_at='2026-12-10T00:00:00Z' where record_id='plain-followup'");
    assert.equal((await reads.funnel("e")).followed, 0, "aggregate preserves the declared 7-day window");
    await client.query("update orbit_records set deleted_at=now() where record_id='contact-b'");
    assert.deepEqual((await reads.mine("host", "e", now)).unfollowed.map(p => p.name), ["A"]);
    assert.equal((await reads.mine("stranger", "e", now)).followTotal, 0);
    assert.equal((await reads.mine("host", "missing", now)).daysSinceExchange, null);
  } finally {
    await client.query("rollback");
    await client.end();
  }
});
