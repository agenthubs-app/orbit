// @ts-nocheck — demo seed script run with tsx; excluded from the app build type check.
/** Repair the existing local judge data after seed-a / seed-b. No external services. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { Client } from "pg";
import { assertDemoDatabase, DEMO_DB_NAME, DEMO_EVENTS, DEMO_PEOPLE } from "./fixture";
import { DATA_B } from "./data-b";
import { createPostgresLiveRecordStore } from "../../shared/storage/postgres-live-record-store";
import { legacyResponsesFromAnswers } from "../../features/events/registration/interview-response-contract";
import { acquireSyncCommitOrderLock } from "../../features/sync/commit-order-lock";

const url = process.env.ORBIT_EVENT_DATABASE_URL ?? "";
assertDemoDatabase(url);
const workspaceId = "workspace:default";
const eventId = (key: string) => `d0202612-0000-4000-8000-${key.slice(1).padStart(12, "0")}`;
const counts: Record<string, { inserted: number; updated: number; skipped: number }> = {};
function stable(value: any): any {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, stable(v)]));
  return value;
}
function tally(kind: string, action: "inserted" | "updated" | "skipped") {
  (counts[kind] ??= { inserted: 0, updated: 0, skipped: 0 })[action]++;
}
function cleanText(value: string) {
  return value.replaceAll("Demo / Synthetic Data — 虚构商务交流，仅供评委演示", "商务交流")
    .replaceAll("Demo / Synthetic Data", "商务交流")
    .replaceAll("虚构样本", "示例样本").replaceAll("虚构流程", "试点流程")
    .replaceAll("虚构产品案例", "产品案例")
    .replace(/\s*[·；]\s*[RKC]\d{3}\b/gu, "")
    .replace(/（[RKC]\d{3}）/gu, "")
    .replace(/\s*\/\s*[RKC]\d{3}/gu, "")
    .replace(/\s*\(低匹配\)|\s*（低匹配）/gu, "")
    .replaceAll("低匹配", "");
}
function industry(key: string): [string, string] {
  const n = Number(key.slice(1));
  if ([4, 38, 39, 40].includes(n)) return ["finance_investment", "finance_investment.venture_capital"];
  if ([8].includes(n)) return ["community_nonprofit", "community_nonprofit.other"];
  if ([5, 9].includes(n)) return ["professional_services", "professional_services.management_consulting"];
  if ((n >= 21 && n <= 28) || n === 2 || n === 7) return ["technology_internet", "technology_internet.enterprise_software"];
  if ([20, 27, 28].includes(n)) return ["retail_consumer", "retail_consumer.other"];
  if ((n >= 29 && n <= 37) || [3, 19].includes(n)) return ["manufacturing_supply_chain", "manufacturing_supply_chain.other"];
  return ["technology_internet", "technology_internet.ai_data"];
}
const titles: Record<string, string> = {
  T001: "准备日文 PoC 概要和数据说明", T002: "准备联合参展讨论提纲", T003: "准备项目概要并询问引荐",
  T004: "整理初步试点假设", T005: "整理技术接口说明", T006: "校对日语介绍初稿",
  T007: "准备日语合作方案和报价", T008: "准备 PoC 范围与安全说明", T009: "准备日本市场计划与案例",
};
const organizers: Record<string, string> = { E001: "Tokyo DX Circle", E002: "Kansai Enterprise Salon", E003: "Pacific Startup Exchange", E004: "Asia Innovation Network" };
const agenda = [
  ["13:00", "签到"], ["13:30", "开场"], ["14:00", "第 1 轮商务交流"],
  ["15:00", "第 2 轮商务交流"], ["16:00", "自由交流"], ["17:30", "结束"],
].map(([at, title]) => ({ at, title }));

async function main() {
  const accounts = JSON.parse(await readFile(new URL("./out/accounts.json", import.meta.url), "utf8")) as Record<string, { accountId: string }>;
  const pg = new Client({ connectionString: url });
  await pg.connect();
  try {
    assert.equal((await pg.query("select current_database() as db")).rows[0]?.db, DEMO_DB_NAME);
    const client = { query: async <T = Record<string, unknown>>(sql: string, values?: readonly unknown[]) => {
      const result = await pg.query(sql, values ? [...values] : undefined);
      return { rows: result.rows as T[], rowCount: result.rowCount ?? 0 };
    }, close: async () => {} };
    const store = createPostgresLiveRecordStore<Record<string, unknown>>({ client });
    const put = async (kind: string, record: NonNullable<Awaited<ReturnType<typeof store.getRecord>>>, payload: Record<string, unknown>, searchText = record.searchText) => {
      if (isDeepStrictEqual(record.payload, payload) && searchText === record.searchText) { tally(kind, "skipped"); return; }
      await store.upsertRecord({ ...record, payload, searchText }); tally(kind, "updated");
    };
    await pg.query("begin");
    await acquireSyncCommitOrderLock(client);
    await pg.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", ["demo-judge:fix2"]);
    for (const event of DEMO_EVENTS) {
      const id = eventId(event.key);
      const owner = accounts.U008.accountId;
      const profileId = `demo-judge:organizer:${event.key}`;
      const existing = await pg.query("select profile_id from organizer_profiles where workspace_id=$1 and profile_id=$2", [workspaceId, profileId]);
      if (!existing.rows.length) {
        // Stable ids and slugs keep the script replayable; same schema as createHostProfiles.create.
        await pg.query(`insert into organizer_profiles(workspace_id,profile_id,owner_actor_id,slug,display_name,emoji,bio,visibility)
          values($1,$2,$3,$4,$5,null,$6,'public')`, [workspaceId, profileId, owner, `demo-judge-${event.key.toLowerCase()}`, organizers[event.key], event.key === "E004" ? "王子杰负责中日企业交流与合作对接。" : "组织企业交流与商务合作活动。"]);
        tally("organizers", "inserted");
      } else { tally("organizers", "skipped"); }
      const source = (await pg.query("select description,venue,organizer_profile_id,source_payload from event_ops_events where workspace_id=$1 and event_id=$2", [workspaceId, id])).rows[0];
      assert(source, `missing ${event.key}`);
      const description = event.key === "E004" ? "面向中日 AI 企业、日本渠道商、制造业与物流企业及投资机构，安排产品交流、AI 商务匹配、一对一洽谈和名片交换。" : "围绕中日企业数字化与跨境合作，交流产品、客户需求和合作机会。";
      const payload = { ...source.source_payload, host: { ...(source.source_payload?.host ?? {}), feeKind: "free", feeAmountYen: null }, ...(event.key === "E004" ? { agenda } : {}) };
      if (source.description === description && source.venue === event.venue && source.organizer_profile_id === profileId && isDeepStrictEqual(source.source_payload, payload)) tally("events", "skipped");
      else { await pg.query("update event_ops_events set description=$3,venue=$4,organizer_profile_id=$5,source_payload=$6::jsonb where workspace_id=$1 and event_id=$2", [workspaceId, id, description, event.venue, profileId, JSON.stringify(payload)]); tally("events", "updated"); }
    }
    for (const person of DEMO_PEOPLE.filter(p => p.hasAccount)) {
      const actorId = accounts[person.key]?.accountId; assert(actorId, person.key);
      const profile = await store.getRecord({ workspaceId, collectionName: "profiles", recordId: `profile:${actorId}` }); assert(profile);
      const publicProfile = { ...(profile.payload.publicProfile as Record<string, unknown> ?? {}), bio: person.bio, selfIntroduction: person.bio, offering: [person.offer], seeking: [person.need], topics: person.tags };
      await put("profiles", profile, { ...profile.payload, publicProfile });
    }
    const registrationRows = (await pg.query("select record_id,payload from orbit_records where workspace_id=$1 and collection_name='event_registrations'", [workspaceId])).rows;
    // The older migration had answers but no response snapshots. Product attendee details require public response rows.
    const allRegistrationRows = registrationRows.length ? registrationRows : (await pg.query("select record_id,payload from orbit_records where workspace_id=$1 and collection_name='event_registrations'", [workspaceId])).rows;
    for (const row of allRegistrationRows) {
      const registration = row.payload.registration;
      const person = DEMO_PEOPLE.find(p => (accounts[p.key]?.accountId ?? `demo-judge:person:${p.key}`) === registration.userId);
      if (!person) continue;
      const answers = { positioning: `${person.title} · ${person.org}`, industry: person.tags.join("、"), targetAttendees: person.need, valueOffered: person.offer, desiredOutcome: person.need, experienceHighlight: person.bio };
      const responses = legacyResponsesFromAnswers(answers, registration.registeredAt);
      const next = { ...registration, participantProfile: { ...registration.participantProfile, answers, interviewResponses: responses } };
      const record = await store.getRecord({ workspaceId, collectionName: "event_registrations", recordId: row.record_id }); assert(record);
      await put("registrations", record, { ...record.payload, registration: next });
      const head = (await pg.query("select participant_id,profile_version from event_ops_membership_heads where workspace_id=$1 and event_id=$2 and actor_id=$3 and status='rsvped'", [workspaceId, registration.eventId, registration.userId])).rows[0]; assert(head);
      const profileVersion = (await pg.query("select profile_payload from event_ops_profile_versions where workspace_id=$1 and event_id=$2 and participant_id=$3 and profile_version=$4", [workspaceId, registration.eventId, head.participant_id, head.profile_version])).rows[0]; assert(profileVersion);
      const nextProfilePayload = { ...profileVersion.profile_payload, registrationProfile: next.participantProfile,
        participant: { ...profileVersion.profile_payload.participant, experienceHighlight: person.bio, needs: [person.need], offers: [person.offer], topics: person.tags } };
      if (isDeepStrictEqual(profileVersion.profile_payload, nextProfilePayload)) tally("canonicalProfiles", "skipped");
      else {
        const profileHash = createHash("sha256").update(JSON.stringify(stable(nextProfilePayload))).digest("hex");
        await pg.query("update event_ops_profile_versions set profile_payload=$5::jsonb,profile_hash=$6 where workspace_id=$1 and event_id=$2 and participant_id=$3 and profile_version=$4", [workspaceId, registration.eventId, head.participant_id, head.profile_version, JSON.stringify(nextProfilePayload), profileHash]);
        tally("canonicalProfiles", "updated");
      }
      const existingResponses = (await pg.query("select count(*)::int as n from event_ops_profile_response_versions where workspace_id=$1 and event_id=$2 and participant_id=$3 and profile_version=$4", [workspaceId, registration.eventId, head.participant_id, head.profile_version])).rows[0].n;
      if (existingResponses === responses.length) { tally("publicResponses", "skipped"); continue; }
      assert.equal(existingResponses, 0, "unexpected partial public profile");
      for (const response of responses) await pg.query(`insert into event_ops_profile_response_versions
        (workspace_id,event_id,participant_id,profile_version,response_id,field_key,visibility,question_source,response_payload,answered_at,created_at)
        values($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$10)`, [workspaceId, registration.eventId, head.participant_id, head.profile_version, response.responseId, response.field, response.visibility, response.questionSource, JSON.stringify(response), response.answeredAt]);
      tally("publicResponses", "inserted");
    }
    const memberships = (await pg.query("select m.event_id,m.actor_id,m.participant_id,e.starts_at from event_ops_membership_heads m join event_ops_events e using(workspace_id,event_id) where m.workspace_id=$1 and e.public_code like 'DEMO-JUDGE-%' and m.status='rsvped'", [workspaceId])).rows;
    for (const m of memberships) {
      const existing = (await pg.query("select 1 from event_ops_checkins where workspace_id=$1 and event_id=$2 and actor_id=$3", [workspaceId, m.event_id, m.actor_id])).rows.length;
      if (existing) { tally("checkins", "skipped"); continue; }
      const checkedAt = new Date(Date.parse(m.starts_at) - 15 * 60_000).toISOString();
      await pg.query(`insert into event_ops_checkins(workspace_id,event_id,actor_id,participant_id,evidence_id,checked_in_at,revision)
        values($1,$2,$3,$4,$5,$6,1)`, [workspaceId, m.event_id, m.actor_id, m.participant_id, `evidence:event-check-in:demo-judge:${m.event_id}:${m.actor_id}`, checkedAt]);
      tally("checkins", "inserted");
    }
    const manifest = JSON.parse(await readFile(new URL("./out/manifest-b.json", import.meta.url), "utf8")) as { ids: Record<string, { contactId: string; connectionId: string; personKey: string }> ; noteIds: Record<string, string>; taskIds: Record<string, string> };
    const ownerId = accounts.U001.accountId;
    for (const [relationKey, ids] of Object.entries(manifest.ids)) {
      const person = DEMO_PEOPLE.find(p => p.key === ids.personKey)!;
      const [primaryIndustryId, secondaryIndustryId] = industry(person.key);
      const contact = await store.getRecord({ workspaceId, collectionName: "contacts", recordId: ids.contactId }); assert(contact);
      const cp = contact.payload;
      const publicProfile = { ...(cp.publicProfile as Record<string, unknown> ?? {}), bio: person.bio, selfIntroduction: person.bio, offering: [person.offer], seeking: [person.need], topics: person.tags };
      await put("contacts", contact, { ...cp, publicProfile, primaryIndustryId, secondaryIndustryId,
        customTags: [person.offer, person.need], source: { ...(cp.source as object), label: "活动交流" },
        profileSnippet: `提供：${person.offer} · 寻找：${person.need}` });
      const connection = await store.getRecord({ workspaceId, collectionName: "connections", recordId: ids.connectionId }); assert(connection);
      await put("connections", connection, { ...connection.payload, summary: cleanText(String(connection.payload.summary ?? "")), source: { ...(connection.payload.source as object), label: "活动交流" } });
      const evidenceId = (cp.evidenceIds as string[])[0];
      const evidence = await store.getRecord({ workspaceId, collectionName: "evidence", recordId: evidenceId });
      if (evidence) await put("evidence", evidence, { ...evidence.payload, summary: `在活动中认识${person.nameZh}，后续可交流${person.need}。` });
      const detail = await store.getRecord({ workspaceId, collectionName: "contact_detail_states", recordId: `contact-detail:${ownerId}:${encodeURIComponent(ids.contactId)}` });
      if (detail) {
        const notes = ((detail.payload.notes as Array<Record<string, unknown>>) ?? []).map(n => ({ ...n, sourceLabel: "交流记录", authorLabel: String(n.authorLabel ?? "林").replaceAll("模拟邮件", "邮件").replaceAll("模拟聊天", "聊天"), channel: n.channel === "meeting" ? "meeting" : "other" }));
        await put("contact_detail_states", detail, { ...detail.payload, tags: [person.offer, person.need], notes });
      }
      void relationKey;
    }
    for (const row of DATA_B.communications) {
      const key = row[0].split(" / ")[0];
      const id = manifest.noteIds[key];
      const note = await store.getRecord({ workspaceId, collectionName: "notes", recordId: id }); assert(note);
      const data = note.payload as Record<string, any>;
      const title = `${DEMO_PEOPLE.find(p => p.nameZh === String(data.note?.title ?? "").split(" · ")[0])?.nameZh ?? "交流"} · ${row[1].slice(12).replaceAll("模拟邮件", "邮件").replaceAll("模拟聊天", "聊天")}`;
      await put("notes", note, { ...data, note: { ...data.note, title } });
    }
    for (const row of DATA_B.cooperations) {
      const [key, relationKey, status, content] = row;
      const id = manifest.noteIds[key]; const note = await store.getRecord({ workspaceId, collectionName: "notes", recordId: id }); assert(note);
      const person = DEMO_PEOPLE.find(p => p.key === manifest.ids[relationKey].personKey)!;
      const body = `与${person.nameZh}的合作进展：${status}。${cleanText(content).replace(/^[^：]+：/u, "")}。下一步按交流中确认的事项推进。`;
      const data = note.payload as Record<string, any>;
      await put("cooperationNotes", note, { ...data, note: { ...data.note, title: `与${person.nameZh}的合作进展`, body } });
    }
    for (const row of DATA_B.tasks) {
      const id = manifest.taskIds[row[0]]; const record = await store.getRecord({ workspaceId, collectionName: "tasks", recordId: id }); assert(record);
      const data = record.payload as Record<string, any>;
      await put("tasks", record, { ...data, task: { ...data.task, title: titles[row[0]], notes: cleanText(row[4].split(" / ")[0].replace(/^[^：]+：/, "")) } });
    }
    await pg.query("commit");
    console.log(JSON.stringify({ database: DEMO_DB_NAME, counts }, null, 2));
  } catch (error) { await pg.query("rollback").catch(() => {}); throw error; }
  finally { await pg.end(); }
}
main().catch(error => { console.error(error instanceof Error ? error.message : "FIX2_FAILED"); process.exitCode = 1; });
