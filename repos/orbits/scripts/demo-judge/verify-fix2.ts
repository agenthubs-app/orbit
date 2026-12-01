// @ts-nocheck — demo seed script run with tsx; excluded from the app build type check.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Client } from "pg";
import { assertDemoDatabase, DEMO_DB_NAME } from "./fixture";
import { createMyEventsService, createPostgresMyEventsReader } from "../../features/events/mine/service";
import { attendeeProfileFromRegistration } from "../../features/events/journey/live-mapping";

const url = process.env.ORBIT_EVENT_DATABASE_URL ?? "";
assertDemoDatabase(url);
async function main() {
  const accounts = JSON.parse(await readFile(new URL("./out/accounts.json", import.meta.url), "utf8"));
  const pg = new Client({ connectionString: url }); await pg.connect();
  try {
    assert.equal((await pg.query("select current_database() as db")).rows[0].db, DEMO_DB_NAME);
    const query = async (sql: string, values?: readonly unknown[]) => ({ rows: (await pg.query(sql, values ? [...values] : undefined)).rows });
    const workspaceId = "workspace:default";
    const myEvents = await createMyEventsService({ reader: createPostgresMyEventsReader({ query, workspaceId, strict: true }), now: () => new Date("2026-12-02T03:00:00Z") }).list(accounts.U001.accountId, { range: "past", limit: 20, platform: "web" });
    const demoEvents = myEvents.items.filter(item => item.eventId.startsWith("d0202612-"));
    assert.equal(demoEvents.length, 4); assert(demoEvents.every(item => item.status === "attended"));
    const eventId = "d0202612-0000-4000-8000-000000000004";
    const tanaka = (await pg.query(`select h.participant_id,v.profile_payload from event_ops_membership_heads h
      join event_ops_profile_versions v on v.workspace_id=h.workspace_id and v.event_id=h.event_id and v.participant_id=h.participant_id and v.profile_version=h.profile_version
      where h.workspace_id=$1 and h.event_id=$2 and h.actor_id=$3`, [workspaceId, eventId, accounts.U002.accountId])).rows[0]; assert(tanaka);
    const attendee = attendeeProfileFromRegistration({ ...tanaka.profile_payload.registrationProfile, status: "rsvped", participantProfile: tanaka.profile_payload.registrationProfile, participantProfileId: tanaka.participant_id } as any);
    assert(attendee && attendee.answers.length >= 4);
    const sql = (await pg.query(`select
      (select count(*)::int from event_ops_checkins c join event_ops_events e using(workspace_id,event_id) where e.public_code like 'DEMO-JUDGE-%') as checkins,
      (select count(*)::int from event_ops_profile_response_versions r join event_ops_events e using(workspace_id,event_id) where e.public_code like 'DEMO-JUDGE-%' and r.visibility='event_attendees') as public_answers,
      (select count(*)::int from orbit_records where workspace_id=$1 and collection_name='contacts' and user_id=$2 and lifecycle_state='active' and payload->>'primaryIndustryId' is not null) as contact_industries,
      (select count(*)::int from contact_insights where workspace_id=$1 and actor_id=$2 and status='ready') as ready_insights,
      (select count(*)::int from plan_items where workspace_id=$1 and actor_id=$2 and kind='network_need') as plan_needs,
      (select count(*)::int from ai_usage_calls) as ai_calls`, [workspaceId, accounts.U001.accountId])).rows[0];
    assert.equal(sql.checkins, 78); assert.equal(sql.contact_industries, 38); assert.equal(sql.ai_calls, 0);
    console.log(JSON.stringify({ database: DEMO_DB_NAME, myPastEvents: demoEvents.map(item => ({ title: item.title, status: item.status })), tanakaPublicAnswers: attendee.answers.length, ...sql }, null, 2));
  } finally { await pg.end(); }
}
main().catch(error => { console.error(error instanceof Error ? error.message : "FIX2_VERIFY_FAILED"); process.exitCode = 1; });
