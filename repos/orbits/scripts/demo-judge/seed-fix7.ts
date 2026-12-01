// @ts-nocheck — demo seed script run with tsx; excluded from the app build type check.
/** Add upcoming public events to the local judge database without AI generation. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Client } from "pg";
import { assertDemoDatabase, DEMO_DB_NAME, DEMO_PEOPLE } from "./fixture";
import { createHostLifecycle } from "../../features/events/host/storage/lifecycle";
import { createPostgresCanonicalRegistrationMethods } from "../../features/events/event-operations/storage/canonical-registration-repository";
import { legacyResponsesFromAnswers } from "../../features/events/registration/interview-response-contract";

const url = process.env.ORBIT_EVENT_DATABASE_URL ?? "";
assertDemoDatabase(url);
const workspaceId = "workspace:default";
const events = [
  { key: "F701", id: "d0202612-0000-4000-8000-000000000701", title: "制造业 DX 实践分享会：文档与质检自动化", profile: "E001", startsAt: "2026-12-12T14:00:00+09:00", endsAt: "2026-12-12T17:00:00+09:00", venue: "东京·品川区企业交流中心", area: "東京都品川区", capacity: 60, feeKind: "free" as const, feeAmountYen: null, description: "面向制造企业 DX 负责人、文档自动化与质检技术团队，分享采购文档处理、检验报告整理和现场质量管理的实际流程。通过案例交流与开放讨论，寻找可落地的试点和协作伙伴。", agenda: [["14:00", "签到与开场"], ["14:30", "制造业文档自动化案例分享"], ["15:20", "质检流程数字化实践"], ["16:10", "分组讨论与合作交流"], ["17:00", "结束"]], attendees: ["U002","U003","U005","U006","U007","U011","U012","U019","U029","U030"] },
  { key: "F702", id: "d0202612-0000-4000-8000-000000000702", title: "关西企业 × AI 商务交流沙龙", profile: "E002", startsAt: "2026-12-18T18:30:00+09:00", endsAt: "2026-12-18T21:00:00+09:00", venue: "大阪·梅田商务交流空间", area: "大阪府大阪市", capacity: 50, feeKind: "amount" as const, feeAmountYen: 3000, description: "邀请关西企业的业务负责人、AI 产品团队与系统集成商交流应用场景、导入经验和合作需求。现场安排短讲、主题分组与自由洽谈，帮助双方找到下一步可以验证的合作方向。", agenda: [["18:30", "签到与交流"], ["19:00", "关西企业 AI 应用短讲"], ["19:40", "主题分组讨论"], ["20:25", "自由洽谈"], ["21:00", "结束"]], attendees: ["U002","U005","U007","U017","U013","U014","U020","U021","U022"] },
  { key: "F703", id: "d0202612-0000-4000-8000-000000000703", title: "中日跨境创业者新年交流会", profile: "E003", startsAt: "2027-01-16T14:00:00+09:00", endsAt: "2027-01-16T18:00:00+09:00", venue: "东京·涩谷创业交流空间", area: "東京都渋谷区", capacity: 80, feeKind: "free" as const, feeAmountYen: null, description: "面向在日本发展的中日创业者、企业合作伙伴与投资机构，交流新一年的市场进入、产品本地化和跨境合作计划。通过创业者分享与小组交流，认识有互补资源的伙伴。", agenda: [["14:00", "签到与开场"], ["14:30", "创业者项目分享"], ["15:30", "日本市场进入经验交流"], ["16:30", "小组商务交流"], ["17:20", "自由交流与收尾"]], attendees: ["U002","U004","U005","U006","U007","U018","U015","U016","U023","U024","U025","U038"] },
  { key: "F704", id: "d0202612-0000-4000-8000-000000000704", title: "日本市场 AI 产品与渠道合作对接会", profile: "E004", startsAt: "2027-01-23T13:00:00+09:00", endsAt: "2027-01-23T17:30:00+09:00", venue: "东京·丸之内商务交流会场", area: "東京都千代田区", capacity: 70, feeKind: "free" as const, feeAmountYen: null, description: "面向 AI 产品企业与日本渠道商、系统集成商的定向对接。参会团队将介绍产品能力、客户场景和渠道合作需求，并通过分组交流与一对一洽谈，推进具体的联合销售或试点机会。", agenda: [["13:00", "签到与开场"], ["13:30", "AI 产品与日本市场需求介绍"], ["14:30", "渠道商与系统集成商交流"], ["15:30", "一对一合作洽谈"], ["17:00", "后续行动确认"]], attendees: ["U001","U002","U003","U005","U006","U007","U011","U012","U013","U014","U021","U022","U029"] },
] as const;

async function main() {
  const accounts = JSON.parse(await readFile(new URL("./out/accounts.json", import.meta.url), "utf8")) as Record<string, { accountId: string }>;
  const pg = new Client({ connectionString: url });
  await pg.connect();
  const client: any = {
    query: async (sql: string, values?: readonly unknown[]) => { const result = await pg.query(sql, values ? [...values] : undefined); return { rows: result.rows, rowCount: result.rowCount ?? 0 }; },
    transaction: async <T>(fn: (tx: any) => Promise<T>) => { await pg.query("begin"); try { const result = await fn(client); await pg.query("commit"); return result; } catch (error) { await pg.query("rollback"); throw error; } },
    close: async () => {},
  };
  try {
    assert.equal((await pg.query("select current_database() as db")).rows[0]?.db, DEMO_DB_NAME);
    const aiBefore = Number((await pg.query("select count(*)::int as n from ai_usage_calls")).rows[0]?.n);
    const host = createHostLifecycle({ client, workspaceId });
    const registration = createPostgresCanonicalRegistrationMethods({ client, workspaceId });
    const counts = { events: { inserted: 0, updated: 0, skipped: 0 }, registrations: { inserted: 0, updated: 0, skipped: 0 } };
    for (const event of events) {
      const profileId = `demo-judge:organizer:${event.profile}`;
      const profile = (await pg.query("select owner_actor_id,display_name,visibility from organizer_profiles where workspace_id=$1 and profile_id=$2", [workspaceId, profileId])).rows[0];
      assert(profile && profile.owner_actor_id === accounts.U008?.accountId && profile.visibility === "public", `organizer ${event.profile}`);
      const existing = (await pg.query("select event_id from event_ops_events where workspace_id=$1 and event_id=$2", [workspaceId, event.id])).rows[0];
      if (existing) counts.events.skipped++;
      else {
        const draft = await createHostLifecycle({ client, workspaceId, newEventId: () => event.id }).create(profile.owner_actor_id, {
          title: event.title, startsAt: event.startsAt, endsAt: event.endsAt, timezone: "Asia/Tokyo", venueName: event.venue,
          venueArea: event.area, online: false, feeKind: event.feeKind, feeAmountYen: event.feeAmountYen, capacity: event.capacity,
          description: event.description, organizerProfileId: profileId, agenda: event.agenda.map(([at, title]) => ({ at, title })),
        });
        await host.publish(profile.owner_actor_id, draft.eventId, draft.version, { registrationClosesAt: new Date(Date.parse(event.startsAt) - 3_600_000).toISOString(), followerActorIds: [] });
        counts.events.inserted++;
      }
      const published = (await pg.query("select lifecycle_state_v2,organizer_profile_id from event_ops_events where workspace_id=$1 and event_id=$2", [workspaceId, event.id])).rows[0];
      assert(published?.lifecycle_state_v2 === "published" && published.organizer_profile_id === profileId, `published ${event.key}`);
      for (const key of event.attendees) {
        const person = DEMO_PEOPLE.find(p => p.key === key);
        const actorId = accounts[key]?.accountId;
        assert(person && actorId, `account ${key}`);
        const current = await registration.getCanonicalRegistration(event.id, actorId);
        if (current?.status === "rsvped") { counts.registrations.skipped++; continue; }
        const answers = { positioning: `${person.title} · ${person.org}`, industry: person.tags.join("、"), targetAttendees: person.need, valueOffered: person.offer, desiredOutcome: person.need, experienceHighlight: person.bio };
        const interviewResponses = legacyResponsesFromAnswers(answers, new Date().toISOString());
        const saved = await registration.registerCanonicalParticipant({ eventId: event.id, userId: actorId, displayName: person.nameZh, answers, interviewResponses });
        assert.equal(saved.status, "rsvped");
        counts.registrations.inserted++;
      }
    }
    const aiAfter = Number((await pg.query("select count(*)::int as n from ai_usage_calls")).rows[0]?.n);
    assert.equal(aiAfter, aiBefore, "FIX7 must not call AI");
    console.log(JSON.stringify({ database: DEMO_DB_NAME, counts, aiUsageCallsBefore: aiBefore, aiUsageCallsAfter: aiAfter, events: events.map(e => ({ key: e.key, id: e.id, title: e.title, plannedAttendees: e.attendees.length })) }, null, 2));
  } finally { await pg.end(); }
}
main().catch(error => { console.error(error instanceof Error ? error.message : "FIX7_FAILED"); process.exitCode = 1; });
