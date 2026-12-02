/**
 * R27 活动参加者整条路的 live 端口（`ports.ts` 的实现；纯映射在 `live-mapping.ts`）。Owner: 甲 (R27).
 * - 装配约定同 `getConfiguredEventAssessmentRuntime()`：非 live / 库未配置 → null（路由回 503 或走示例世界）。
 * - 判定只走 R26 同一条路：`plan.context` → `orbitEvents.facts` → `judgeEvent`（与评估页 / 计划页同一数字）；一次最多 40 场。
 * - 可选读取（政策、人数、互动、计划、产物…）失败时记 `console.warn` JSON 并降级为空，从不静默吞掉。
 * - 只读别人的公开资料；关系只用我自己的联系人；主办方 actor id 只换成 `organizerKey`，从不外传。
 */
import type { EventOperationsTable } from "../event-operations/contract";

/** The host's attendee-facing tables (host/live.ts attendeeGrouping); null when not configured or not published. */
async function hostAttendeeGrouping(eventId: string) {
  const { createConfiguredHostLiveService } = await import("../host/live");
  const host = await createConfiguredHostLiveService();
  return host?.attendeeGrouping ? host.attendeeGrouping(eventId) : null;
}
import { issueCheckInToken } from "../host/checkin-token-server";
import { assignReceptionNumber, receptionNumberOf } from "../host/storage/admission-hooks";
import { AppError } from "../../../shared/errors/app-error";
import { myAssessmentIdsByEvent } from "../assessment/ids-by-event";
import { typeOfPerson } from "../../../shared/compute/event-attendee-typing";
import type { EventAfterConfirmResult } from "../../../shared/contract/event-after";
import { createConfiguredPostgresLiveRecordStore } from "../../../shared/storage/configured-live-record-store";
import { applyContactFieldValues } from "../../contacts/contact-field-write";
import { createInboxRecordUpserter } from "../../notifications/inbox-record-service";
import { createPostgresInboxRecordTransaction } from "../../notifications/storage/inbox-record-repository";
import { resolvePlanV2Service } from "../../plans/v2/service-factory";
import { getSelfProfileForAi } from "../../profile/self-profile-reader";
import { createConfiguredTaskService } from "../../tasks/service-factory";
import { createPostgresActorRecordStore } from "../actor-records/store";
import { getConfiguredEventAssessmentRuntime, readProfileGoalKeywords } from "../assessment/configured";
import { judgeEvent } from "../assessment/judge";
import { canAccessEventCapability } from "../event-access/capability-policy";
import { EVENT_ACCESS_CAPABILITIES } from "../event-access/contract";
import { createPostgresEventAccessRepository } from "../event-access/storage/postgres-repository";
import { createConfiguredEventOperationsPostgresRuntime } from "../event-operations/storage/postgres-client";
import type { PublishedCanonicalEvent } from "../core/contract";
import { createConfiguredEventCoreService } from "../core/runtime";
import { readEventOperationsCatalogueSummaries } from "../event-operations/catalogue-summary";
import { createConfiguredEventOperationsRepository } from "../event-operations/repository";
import { profileNameSql } from "../event-operations/storage/canonical-registration-repository";
import { createConfiguredEventOperationsService } from "../event-operations/runtime";
import { createPostgresMyEventsReader, mergeMyEvents } from "../mine/service";
import { createConfiguredAttendeePostEventAiArtifactReader } from "../post-event-artifact/runtime";
import { createEventRegistrationPortraitRuntime } from "../registration/portrait/runtime";
import {
  afterConfirmationIds,
  afterDraftFrom,
  afterMetFrom,
  afterPlanFrom,
  attendeeProfileFromRegistration,
  contactHistoryFrom,
  followupDueAt,
  followupTaskTitle,
  inboxUpsertFor,
  journeyEventFromCanonical,
  judgeEntryFrom,
  linkedTypeByContactFrom,
  organizerHistory,
  eventOrganizerKey,
  payloadSpeakerNames,
  publicAttendeesFromRegistrations,
  type AdmissionFacts,
  type AfterConfirmationEventRecord,
  type AfterConfirmationKeyRecord,
  type AfterConfirmationRowRecord,
  type PlanTypeLite,
  venueWorkspaceFrom,
} from "./live-mapping";
import type { JourneyContact, JourneyEvent, JourneyLivePorts, MyEventStatus } from "./ports";
import { PAST_DAYS } from "./discover-core";
import { readDiscoverIndustryCounts } from "./discover-industry-counts";

type Query = (sql: string, values?: readonly unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>;

const DAY = 86_400_000;
export const CATALOGUE_DAYS = 120;
export const CATALOGUE_LIMIT = 200;
/** 探す「開催済み」：近 1 年结束、最多 100 场。 */
export const PAST_LIMIT = 100;
export const JUDGE_LIMIT = 40;
export const CONTACTS_LIMIT = 500;
const ORGANIZER_EVENTS_LIMIT = 200;

/** 可选读取失败：记日志并返回缺省（复核：不能静默）。 */
function warned<T>(event: string, fallback: T, extra: Record<string, unknown> = {}): (error: unknown) => T {
  return (error) => {
    console.warn(JSON.stringify({ error: error instanceof Error ? error.name : "unknown", event, ...extra }));
    return fallback;
  };
}

const iso = (value: unknown): string | null => (value === null || value === undefined ? null : value instanceof Date ? value.toISOString() : String(value));
const str = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

/**
 * Participant detail: current public profile introduction, guarded by this event's active registration.
 */
export async function readAttendeeOwner(query: Query, workspaceId: string, eventId: string, attendeeId: string): Promise<{ actorId: string; intro: string | null; name: string | null } | null> {
  const owner = await query(`/* events:r27-journey:attendee-owner */ select h.actor_id,
      (select coalesce(r.payload #>> '{publicProfile,bio}', r.payload->>'bio') from orbit_records r where r.workspace_id = h.workspace_id and r.collection_name = 'profiles' and (r.payload->>'accountId' = h.actor_id or r.user_id = h.actor_id) and r.lifecycle_state <> 'deleted' order by r.updated_at desc limit 1) as current_intro,
      ${profileNameSql("h.workspace_id", "h.actor_id")} as profile_name
    from event_ops_membership_heads h where h.workspace_id = $1 and h.event_id = $2 and h.participant_id = $3 and h.status = 'rsvped' limit 1`, [workspaceId, eventId, attendeeId]);
  const actorId = str(owner.rows[0]?.actor_id);
  return actorId ? { actorId, intro: str(owner.rows[0]?.current_intro), name: str(owner.rows[0]?.profile_name) } : null;
}

export function createJourneyLivePorts(): JourneyLivePorts | null {
  const runtime = getConfiguredEventAssessmentRuntime();
  if (!runtime) return null;
  const core = createConfiguredEventCoreService();
  const operations = createConfiguredEventOperationsRepository();
  if (!core || !operations) return null;
  const workspaceId = runtime.workspaceId;
  const query: Query = (sql, values) => runtime.client.query(sql, values as unknown[]) as Promise<{ rows: Array<Record<string, unknown>> }>;
  const store = createPostgresActorRecordStore({ query, workspaceId });
  let operationsService: ReturnType<typeof createConfiguredEventOperationsService> | undefined;
  const opsService = () => (operationsService ??= createConfiguredEventOperationsService());
  // 2026-11-21 一次请求内同一份事实只读一次（端口对象按请求创建）：活动、发布的分组结果、当前计划。
  // 实测之前一次详情 77 条 SQL（计划被读 6–10 遍、活动 4 遍、整份发布结果 3 遍）。失败的不留，下次照常重读。
  const getPublished = once((eventId: string) => core!.getPublishedEvent(eventId));
  const publishedResult = once((eventId: string) => operations!.getPublishedResultForAttendee(eventId));

  // ── 活动事实 ────────────────────────────────────────────────────────────
  async function countsFor(eventIds: readonly string[]): Promise<Map<string, number>> {
    if (!eventIds.length) return new Map();
    const summaries = await readEventOperationsCatalogueSummaries(eventIds).catch(warned("r27_journey_counts_failed", [] as Awaited<ReturnType<typeof readEventOperationsCatalogueSummaries>>));
    return new Map(summaries.map((summary) => [summary.eventId, summary.activeRegistrationCount]));
  }

  /** 报名政策（定员 / 审核 / 截止）：一次批量读当前版本。 */
  async function policiesFor(eventIds: readonly string[]): Promise<Map<string, AdmissionFacts>> {
    if (!eventIds.length) return new Map();
    const result = await query(
      `/* events:r27-journey:policies */ select head.event_id, policy.capacity, policy.admission_mode, policy.registration_closes_at, policy.waitlist_enabled
         from event_ops_admission_policy_heads head
         join event_ops_admission_policy_versions policy on policy.workspace_id = head.workspace_id and policy.event_id = head.event_id and policy.policy_version = head.policy_version
        where head.workspace_id = $1 and head.event_id = any($2::text[]) limit $3`,
      [workspaceId, [...eventIds], eventIds.length],
    ).catch(warned("r27_journey_policies_failed", { rows: [] as Array<Record<string, unknown>> }));
    return new Map(result.rows.map((row) => {
      const capacity = row.capacity === null || row.capacity === undefined ? null : Number(row.capacity);
      return [String(row.event_id), { admissionMode: str(row.admission_mode), capacity: capacity !== null && Number.isSafeInteger(capacity) && capacity > 0 ? capacity : null, registrationClosesAt: iso(row.registration_closes_at), waitlistEnabled: row.waitlist_enabled === true }];
    }));
  }

  async function toJourneyEvents(events: readonly PublishedCanonicalEvent[]): Promise<JourneyEvent[]> {
    const ids = events.map((event) => event.eventId);
    const [counts, policies, profiles] = await Promise.all([countsFor(ids), policiesFor(ids), profilesFor(ids)]);
    return events.map((event) => { const profile = profiles.get(event.eventId); return journeyEventFromCanonical(event, { organizerProfile: profile ?? null, organizerProfileId: profile?.id ?? null, policy: policies.get(event.eventId) ?? null, registrationCount: counts.get(event.eventId) ?? 0 }); });
  }

  /** R17-08：活动 → 主办方资料页（id；主办方键按资料页算）+ 公开名与 slug（详情的主办方名与 o/[slug] 链接）。 */
  async function profilesFor(ids: readonly string[]): Promise<Map<string, { id: string; name: string | null; slug: string | null }>> {
    if (!ids.length) return new Map();
    const result = await query(`/* events:r27-journey:organizer-profiles */ select e.event_id, e.organizer_profile_id, p.display_name, p.slug from event_ops_events e left join organizer_profiles p on p.workspace_id = e.workspace_id and p.profile_id = e.organizer_profile_id where e.workspace_id = $1 and e.event_id = any($2::text[]) and e.organizer_profile_id is not null`, [workspaceId, [...ids]])
      .catch(warned("r27_journey_profiles_failed", { rows: [] as Array<Record<string, unknown>> }));
    return new Map(result.rows.map((row) => [String(row.event_id), { id: String(row.organizer_profile_id), name: str(row.display_name), slug: str(row.slug) }]));
  }

  async function publishedEvent(eventId: string): Promise<PublishedCanonicalEvent | null> {
    const event = await getPublished(eventId);
    return event && event.publicCode?.trim() ? event : null;
  }

  // ── 计划（当前目标）────────────────────────────────────────────────────
  const currentPlan = once(readCurrentPlan);
  async function readCurrentPlan(actorId: string) {
    const resolved = resolvePlanV2Service({ actorId });
    if (!resolved.success) return null;
    const service = resolved.service;
    const summary = await service.summary().catch(warned("r27_journey_plan_summary_failed", null));
    const current = summary?.current;
    if (!current) return null;
    const detail = await service.detail(current.planId).catch(warned("r27_journey_plan_detail_failed", null));
    if (!detail) return null;
    const types: PlanTypeLite[] = detail.content.personTypes.map((type) => ({ allocation: type.allocation, itemId: type.itemId, key: type.key, roleSituation: type.roleSituation ?? null, shortLabel: type.shortLabel, skipped: type.skipped, targetCount: type.targetCount }));
    const needs = await service.activeTypeNeeds().catch(warned("r27_journey_plan_needs_failed", null));
    const links = (needs?.needs ?? []).filter((need) => need.planId === current.planId);
    return { before: current.score.total, detail, goal: current.goal, links, planId: current.planId, service, types };
  }

  // ── 会場 / 会後 共用 ──────────────────────────────────────────────────
  async function attendeeWorkspace(actorId: string, eventId: string) {
    const service = opsService();
    if (!service) return null;
    return service.attendeeWorkspace({ actorId, eventId }).catch(warned("r27_journey_workspace_failed", null, { eventId }));
  }

  return {
    async catalogue(now) {
      const from = now.getTime();
      const until = from + CATALOGUE_DAYS * DAY;
      // The window in SQL when the repository can (not every event's description and source
      // payload in the workspace); the filter below stays as the same rule either way.
      const window = { endsAfter: new Date(from).toISOString(), startsBefore: new Date(until).toISOString(), limit: CATALOGUE_LIMIT };
      const listed = core.listPublishedEventsInWindow ? await core.listPublishedEventsInWindow(window, now) : await core.listPublishedEvents(now);
      const events = listed
        .filter((event) => event.publicCode?.trim() && Date.parse(event.endsAt) > from && Date.parse(event.startsAt) < until)
        .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt) || a.eventId.localeCompare(b.eventId))
        .slice(0, CATALOGUE_LIMIT);
      return toJourneyEvents(events);
    },

    async recentlyEnded(now) {
      const to = now.getTime();
      const from = to - PAST_DAYS * DAY;
      // SQL 按开始时间正序取，多读一些再取最近的 PAST_LIMIT 场。
      const window = { endsAfter: new Date(from).toISOString(), startsBefore: new Date(to).toISOString(), limit: PAST_LIMIT * 3 };
      const listed = core.listPublishedEventsInWindow ? await core.listPublishedEventsInWindow(window, now) : await core.listPublishedEvents(now);
      const events = listed
        .filter((event) => event.publicCode?.trim() && Date.parse(event.endsAt) > from && Date.parse(event.endsAt) <= to)
        .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt) || a.eventId.localeCompare(b.eventId))
        .slice(0, PAST_LIMIT);
      return toJourneyEvents(events);
    },

    async event(eventId) {
      const event = await publishedEvent(eventId);
      return event ? (await toJourneyEvents([event]))[0] ?? null : null;
    },

    async organizerStats(organizerKey, eventId) {
      const now = new Date();
      // The detail already identifies its event. Read only this organizer's dates,
      // not every event's descriptions and source payloads in the workspace.
      const mine: Array<{ eventId: string; startsAt: string; endsAt?: string | null; title?: string | null }> = [];
      let bio: string | null = null;
      if (eventId) {
        const rows = await query(`/* events:r27-journey:organizer-event-dates */
          select e.event_id,e.starts_at,e.ends_at,e.title,origin.organizer_actor_id,origin.organizer_profile_id
            from event_ops_events origin join event_ops_events e on e.workspace_id=origin.workspace_id
             and (case when origin.organizer_profile_id is not null
                    then e.organizer_profile_id=origin.organizer_profile_id
                    else e.organizer_profile_id is null and e.organizer_actor_id=origin.organizer_actor_id end)
           where origin.workspace_id=$1 and origin.event_id=$2
             and origin.lifecycle_state_v2='published' and e.lifecycle_state_v2='published'
           order by e.starts_at desc nulls last,e.event_id limit $3`, [workspaceId,eventId,ORGANIZER_EVENTS_LIMIT]);
        for (const row of rows.rows) {
          if (eventOrganizerKey(str(row.organizer_actor_id),str(row.organizer_profile_id)) !== organizerKey) return null;
          const startsAt=iso(row.starts_at);
          if (startsAt) mine.push({ eventId:String(row.event_id),startsAt,endsAt:iso(row.ends_at),title:str(row.title) });
        }
        // 详情右栏主办方卡的一句简介：主办方资料页的 bio（和 o/[slug] 同一来源；只读这一列、这一行）。
        const profileId = str(rows.rows[0]?.organizer_profile_id);
        if (profileId) {
          const profile = await query(`/* events:r27-journey:organizer-bio */ select bio from organizer_profiles where workspace_id = $1 and profile_id = $2 limit 1`, [workspaceId, profileId])
            .catch(warned("r27_journey_organizer_bio_failed", { rows: [] as Array<Record<string, unknown>> }));
          bio = str(profile.rows[0]?.bio);
        }
      } else {
        const published = await core.listPublishedEvents(now);
        const profiles = await profilesFor(published.map((event) => event.eventId));
        mine.push(...published
          .filter((event) => eventOrganizerKey(event.organizerActorId, profiles.get(event.eventId)?.id) === organizerKey)
          .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
          .slice(0, ORGANIZER_EVENTS_LIMIT));
      }
      if (!mine.length) return null;
      // 已结束活动的「主办方的下一场」：同一主办方、还没开始的最早一场（同一份日期列表，不另查）。
      const upcoming = mine.filter((event) => event.eventId !== eventId && Date.parse(event.startsAt) > now.getTime() && event.title?.trim()).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];
      const next = upcoming ? { eventId: upcoming.eventId, startsAt: upcoming.startsAt, title: upcoming.title!.trim() } : null;
      // R17 A11：平均参加 = 受付人数（签到）均值；第二格 = 申込回答 Q1 第一选项的比率（主办方自定义问题，<5 人不给）。
      const ids = mine.map((event) => event.eventId);
      const checkins = await query(`/* events:r27-journey:organizer-checkins */ select event_id, count(*)::int as n from event_ops_checkins where workspace_id = $1 and event_id = any($2::text[]) group by event_id`, [workspaceId, ids]).catch(warned("r27_journey_checkins_failed", { rows: [] as Array<Record<string, unknown>> }));
      const attended = new Map(checkins.rows.map((row) => [String(row.event_id), Number(row.n)]));
      const history = organizerHistory(mine.map((event) => ({ registrationCount: attended.get(event.eventId) ?? 0, startsAt: event.startsAt })), now);
      if (!history) return null;
      const share = await query(
        `/* events:r27-journey:organizer-q1 */
         select q.published -> 'questions' -> 0 -> 'options' ->> 0 as label,
                count(*) filter (where split_part(r.payload -> 'answers' ->> (q.published -> 'questions' -> 0 ->> 'id'), ' · ', 1) = (q.published -> 'questions' -> 0 -> 'options' ->> 0))::int as hit,
                count(*) filter (where r.payload -> 'answers' ->> (q.published -> 'questions' -> 0 ->> 'id') is not null)::int as answered
           from event_host_question_sets q
           join event_ops_membership_heads m on m.workspace_id = q.workspace_id and m.event_id = q.event_id and m.status = 'rsvped'
           join orbit_records r on r.workspace_id = m.workspace_id and r.collection_name = 'eventHostAnswers' and r.user_id = m.actor_id and r.lifecycle_state <> 'deleted' and r.payload ->> 'eventId' = m.event_id
          where q.workspace_id = $1 and q.event_id = any($2::text[]) and q.published is not null
          group by 1 order by answered desc limit 1`,
        [workspaceId, ids.filter((id) => mine.some((event) => event.eventId === id && Date.parse(event.startsAt) <= now.getTime()))],
      ).catch(() => ({ rows: [] as Array<Record<string, unknown>> }));
      const row = share.rows[0];
      const answered = Number(row?.answered ?? 0);
      const typeShare = row?.label && answered >= 5 ? { label: String(row.label), percent: Math.round((Number(row.hit) / answered) * 100) } : null;
      // 「以往活动」：同一份日期列表里已结束的最近 2 场（不含这一场），人数 = 受付人数（没有受付记录 = null，界面不写人数）。
      const past = mine
        .filter((event) => event.eventId !== eventId && event.title?.trim() && Date.parse(event.endsAt ?? event.startsAt) <= now.getTime())
        .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
        .slice(0, 2)
        .map((event) => ({ attendance: attended.get(event.eventId) || null, eventId: event.eventId, startsAt: event.startsAt, title: event.title!.trim() }));
      return { ...history, bio, next, past, typeShare };
    },

    async eventIdByCode(code) {
      const trimmed = code.trim();
      if (!trimmed) return null;
      for (const candidate of [...new Set([trimmed, trimmed.toUpperCase()])]) {
        const event = await getPublished(candidate);
        if (event?.publicCode && event.publicCode.trim().toLowerCase() === trimmed.toLowerCase()) return event.eventId;
      }
      return null;
    },

    discoverIndustryCounts: (actorId, eventIds) => readDiscoverIndustryCounts(query, workspaceId, actorId, eventIds),

    async publicAttendees(eventId) {
      const event = await publishedEvent(eventId).catch(warned("r27_journey_event_read_failed", null, { eventId }));
      if (!event) return { attendees: [], total: 0 };
      // 显示用：同一条查询带出每个人当前的资料姓名（改名后名单跟着变）；没有资料姓名才用报名时存的名字。
      const registrations = await (operations.listCanonicalRegistrationsForDisplay ?? operations.listCanonicalRegistrations)(event.eventId);
      return publicAttendeesFromRegistrations(registrations, payloadSpeakerNames(event.sourcePayload ?? {}));
    },

    async attendeeProfile(eventId, attendeeId) {
      // 按需单条读：participant id → 报名者（只认有效报名），再读这一个人的报名资料；名单不整份读。
      const owner = await readAttendeeOwner(query, workspaceId, eventId, attendeeId);
      if (!owner) return null;
      const registration = await operations.getCanonicalRegistration(eventId, owner.actorId);
      if (!registration || registration.eventId !== eventId || registration.participantProfileId !== attendeeId) return null;
      return attendeeProfileFromRegistration(registration, owner.intro, owner.name);
    },

    async hosting(actorId, eventId) {
      const ops = createConfiguredEventOperationsPostgresRuntime();
      if (!ops) return false;
      const view = await createPostgresEventAccessRepository(ops).get({ eventId, subjectActorId: actorId }).catch(warned("r27_journey_hosting_read_failed", null, { eventId }));
      return Boolean(view) && EVENT_ACCESS_CAPABILITIES.some((capability) => canAccessEventCapability({ capability, owner: view!.owner, role: view!.role, state: view!.state }));
    },

    async publicRosterCounts(actorId, eventId, contactNames) {
      // Group visible positioning in PostgreSQL. Names stay inside the aggregate;
      // no portrait, biography, interview answers, or participant identities cross the wire.
      const [groups, plan] = await Promise.all([
        query(`/* events:r27-journey:locked-roster-counts */
          with visible as (
            select coalesce((select r.response_payload #>> '{answer,displayText}'
                    from event_ops_profile_response_versions r
                   where r.workspace_id=m.workspace_id and r.event_id=m.event_id
                     and r.participant_id=m.participant_id and r.profile_version=m.profile_version
                     and r.field_key='positioning' and r.visibility in ('event_attendees','public')
                   order by r.answered_at desc, r.response_id limit 1), '') as positioning,
                   regexp_replace(coalesce(nullif(btrim(${profileNameSql("m.workspace_id", "m.actor_id")}), ''), p.profile_payload #>> '{registrationProfile,displayName}'), '\\s', '', 'g') = any($3::text[]) as known
              from event_ops_membership_heads m
              join event_ops_profile_versions p on p.workspace_id=m.workspace_id and p.event_id=m.event_id
               and p.participant_id=m.participant_id and p.profile_version=m.profile_version
             where m.workspace_id=$1 and m.event_id=$2 and m.status='rsvped'
               and exists (select 1 from event_ops_profile_response_versions r
                    where r.workspace_id=m.workspace_id and r.event_id=m.event_id
                      and r.participant_id=m.participant_id and r.profile_version=m.profile_version
                      and r.visibility in ('event_attendees','public'))
          ) select positioning, count(*)::int as n,
                   count(*) filter (where known)::int as known
              from visible group by positioning`, [workspaceId, eventId, [...contactNames]]),
        currentPlan(actorId),
      ]);
      const types = (plan?.types ?? []).filter((type) => !type.skipped);
      let known = 0;
      let planFit = 0;
      for (const group of groups.rows) {
        known += Number(group.known);
        const positioning = String(group.positioning).trim();
        const [role, company] = positioning.split(/\s+(?:@|at|·|＠)\s+/u, 2);
        const person = company ? { org: company.trim(), role: role.trim() } : { org: positioning, role: null };
        if (typeOfPerson(person, types)) planFit += Number(group.n);
      }
      return { known, planFit };
    },

    async myEvents(actorId) {
      const now = Date.now();
      const reader = createPostgresMyEventsReader({ query, workspaceId });
      const rows = mergeMyEvents((await reader.rows(actorId, { from: new Date(now - 180 * DAY).toISOString(), limit: 200, until: new Date(now + 365 * DAY).toISOString() })).filter((row) => !row.external));
      const ids = rows.map((row) => row.eventId);
      const organizers = ids.length
        ? await query(`/* events:r27-journey:organizers */ select event_id, organizer_actor_id, organizer_profile_id from event_ops_events where workspace_id = $1 and event_id = any($2::text[]) limit $3`, [workspaceId, ids, ids.length])
          .catch(warned("r27_journey_organizers_failed", { rows: [] as Array<Record<string, unknown>> }))
        : { rows: [] };
      const byEvent = new Map(organizers.rows.map((row) => [String(row.event_id), eventOrganizerKey(str(row.organizer_actor_id), str(row.organizer_profile_id))]));
      return rows.map((row) => ({ eventId: row.eventId, organizerKey: byEvent.get(row.eventId) ?? null, status: row.status as MyEventStatus }));
    },

    async contactNames(actorId) {
      const result = await query(
        `/* events:r27-journey:contact-names */ select c.record_id, coalesce(c.payload->>'displayName', c.payload->>'name', '') as name
           from orbit_records c
          where c.workspace_id = $1 and c.collection_name = 'contacts' and c.user_id = $2 and c.lifecycle_state <> 'deleted'
          order by c.updated_at desc limit $3`,
        [workspaceId, actorId, CONTACTS_LIMIT],
      );
      return result.rows.flatMap((row): JourneyContact[] => {
        const name = str(row.name);
        return name ? [{ history: [], id: String(row.record_id), linkedTypeKey: null, name, org: null, role: null }] : [];
      });
    },

    async contacts(actorId) {
      const [result, plan] = await Promise.all([
        query(
          `/* events:r27-journey:contacts */ select c.record_id, coalesce(c.payload->>'displayName', c.payload->>'name', '') as name,
                  coalesce(c.payload->>'organization', c.payload->>'company') as organization, c.payload->>'role' as role,
                  (select d.payload->'lastInteraction' from orbit_records d
                    where d.workspace_id = c.workspace_id and d.collection_name = 'contact_detail_states' and d.lifecycle_state <> 'deleted'
                      and d.user_id = $2 and d.payload->>'contactId' = c.record_id order by d.updated_at desc limit 1) as last_interaction
             from orbit_records c
            where c.workspace_id = $1 and c.collection_name = 'contacts' and c.user_id = $2 and c.lifecycle_state <> 'deleted'
            order by c.updated_at desc limit $3`,
          [workspaceId, actorId, CONTACTS_LIMIT],
        ),
        currentPlan(actorId).catch(warned("r27_journey_plan_failed", null)),
      ]);
      const linked = plan ? linkedTypeByContactFrom(plan.types, plan.links) : new Map<string, string>();
      return result.rows.flatMap((row): JourneyContact[] => {
        const name = str(row.name);
        if (!name) return [];
        const id = String(row.record_id);
        return [{ history: contactHistoryFrom(row.last_interaction), id, linkedTypeKey: linked.get(id) ?? null, name, org: str(row.organization), role: str(row.role) }];
      });
    },

    async judge(actorId, eventIds, language) {
      const context = await runtime.plan.context(actorId, language);
      const hasPlan = Boolean(context.planId) && context.types.length > 0;
      // 2026-11-27：没有计划 → 只读一次资料目标，给「探す」粗排用的关键词（不逐场读、不用 AI）。
      if (!hasPlan) return { goal: null, goalKeywords: await readProfileGoalKeywords(actorId).catch(warned("r27_journey_goal_keywords_failed", [] as readonly string[])), hasPlan: false, results: {} };
      const ids = [...new Set(eventIds.filter(Boolean))].slice(0, JUDGE_LIMIT);
      const assessmentByEvent = await myAssessmentIdsByEvent(query, workspaceId, actorId, ids).catch(warned("r27_journey_assessment_ids_failed", new Map<string, string>()));
      const results: Awaited<ReturnType<JourneyLivePorts["judge"]>>["results"] = {};
      // 2026-11-22：40 场的活动事实一次批量读（名单一批 + 未缓存的活动一批），不再逐场 mapLimit。
      // 批量读失败 = 这一次都不判（卡片照常列出，只是没有相关性一行），不当成「0 人」。
      const loadedById = await runtime.orbitEvents.factsMany(actorId, ids, context).catch(() => {
        console.warn(JSON.stringify({ event: "r27_judge_failed", events: ids.length }));
        return new Map<string, never>();
      });
      for (const eventId of ids) {
        const loaded = loadedById.get(eventId);
        if (!loaded) continue;
        const result = judgeEvent({ context, eventId, facts: loaded.facts, orbit: loaded.extras });
        results[eventId] = judgeEntryFrom(result, { assessmentId: assessmentByEvent.get(eventId) ?? null, goal: context.goalLabel, language, planFitNames: loaded.meetNames ?? [] });
      }
      return { goal: context.goalLabel, hasPlan: true, results };
    },

    async planTypesFor(actorId, attendees) {
      const plan = await currentPlan(actorId).catch(warned("r27_journey_plan_failed", null));
      const types = (plan?.types ?? []).filter((type) => !type.skipped);
      const label = new Map<string, string>(types.map((type) => [type.key, type.shortLabel]));
      return Object.fromEntries(attendees.map((attendee) => {
        const key = types.length ? typeOfPerson({ name: attendee.name, org: attendee.org, role: attendee.role }, types) : null;
        return [attendee.attendeeId, key ? { key, label: label.get(key)! } : null];
      }));
    },

    async selfIntro(actorId, eventId) {
      const portrait = createEventRegistrationPortraitRuntime();
      const saved = portrait ? await portrait.repository.read({ actorId, eventId }).catch(warned("r27_journey_portrait_failed", null, { eventId })) : null;
      // E4 会在 persona 上加 `selfIntroDraft`；现在没有就退到个人资料。
      const draft = str((saved?.persona as { selfIntroDraft?: unknown } | undefined)?.selfIntroDraft);
      if (draft) return { source: "registration_draft", text: draft };
      const profile = await getSelfProfileForAi({ actorId, mode: "live" }, { locale: "ja" }).catch(warned("r27_journey_profile_failed", null));
      const bio = profile?.status === "ok" ? str(profile.profile.bio) : null;
      return bio ? { source: "profile", text: bio } : null;
    },

    async registered(actorId, eventId) {
      const registration = await operations.getCanonicalRegistrationStatus(eventId, actorId);
      return registration?.status === "rsvped" && registration.eventId === eventId;
    },

    async venueWorkspace(actorId, eventId, language) {
      const workspace = await attendeeWorkspace(actorId, eventId);
      if (!workspace) return null;
      const ended = Date.now() >= Date.parse(workspace.configuration.eventEndsAt);
      const recordFields = async (mapped: ReturnType<typeof venueWorkspaceFrom>) => {
        if (!ended || !mapped.directory.length) return mapped;
        // Include host-added late joiners: query the final display directory, not the published one.
        const ids = mapped.directory.map(person => person.participantId);
        const checked = await query(`/* events:venue-record:checkins */ select participant_id from event_ops_checkins where workspace_id=$1 and event_id=$2 and participant_id=any($3::text[]) limit $4`, [workspaceId, eventId, ids, ids.length]);
        const checkedIds = new Set(checked.rows.map(row => String(row.participant_id)));
        return { ...mapped, directory: mapped.directory.map(person => ({ ...person, checkedIn: checkedIds.has(person.participantId) })) };
      };
      const published = workspace.resultsState === "ready"
        ? await publishedResult(eventId).catch(warned("r27_journey_published_result_failed", null, { eventId }))
        : null;
      // 2026-11-28 (user: 「后台挪人也要同步」): after publication attendees see the host's working tables (published +
      // late joiners + host moves), the same tables the host matching page shows. Read-only.
      if (published) {
        const host = await hostAttendeeGrouping(eventId).catch(warned("r27_journey_host_grouping_failed", null, { eventId }));
        if (host) {
          const me = workspace.me.participantId;
          const mine = (tables: readonly EventOperationsTable[]) => tables.find((table) => table.members.some((member) => member.participantId === me)) ?? null;
          const directory = new Map(workspace.directory.map((person) => [person.participantId, person]));
          // Late joiners are not in the published directory; their names come from the host's list.
          for (const person of host.participants) if (!directory.has(person.participantId)) directory.set(person.participantId, person);
          return recordFields(venueWorkspaceFrom(
            { ...workspace, directory: [...directory.values()], roundOneTable: mine(host.roundOne) ?? workspace.roundOneTable, roundTwoTable: mine(host.roundTwo) ?? workspace.roundTwoTable },
            { ...published, grouping: { roundOne: host.roundOne, roundTwo: host.roundTwo } },
            language,
          ));
        }
      }
      return recordFields(venueWorkspaceFrom(workspace, published, language));
    },

    // R17（host/DESIGN.md §2.6）：受付 QR v2（签名令牌）+ 受付番号。admitted 事务里已分配的直接读；
    // 先前的报名路径（没有经过 admission）在第一次读时补分配（计数器原子自增、同一人只一个号）。
    async checkInPass(actorId, eventId, participantId, eventEndsAt) {
      const executor = { query: (sql: string, values?: readonly unknown[]) => runtime.client.query(sql, values as unknown[]) } as unknown as Parameters<typeof assignReceptionNumber>[0];
      const receptionNumber = await assignReceptionNumber(executor, { actorId, eventId, workspaceId })
        .catch(async () => receptionNumberOf(executor, { actorId, eventId, workspaceId }).catch(() => null));
      return { qrPayload: issueCheckInToken({ eventEndsAt, eventId, participantId }), receptionNumber };
    },

    async afterInputs(actorId, eventId) {
      const [workspace, plan, artifact, confirmed] = await Promise.all([
        attendeeWorkspace(actorId, eventId),
        currentPlan(actorId).catch(warned("r27_journey_plan_failed", null)),
        readArtifact(actorId, eventId),
        store.get<AfterConfirmationEventRecord>("eventAfterConfirmations", actorId, afterConfirmationIds.event(actorId, eventId)).catch(warned("r27_journey_confirmation_read_failed", null, { eventId })),
      ]);
      const types = (plan?.types ?? []).filter((type) => !type.skipped);
      const linked = plan ? linkedTypeByContactFrom(plan.types, plan.links) : new Map<string, string>();
      const people = workspace ? afterMetFrom(workspace, { linkedTypeByContact: linked, types }) : { met: [], wantedTotal: 0 };
      const remaining = plan ? await plan.service.planRemainingTargets().catch(warned("r27_journey_plan_remaining_failed", [] as Awaited<ReturnType<typeof plan.service.planRemainingTargets>>)) : [];
      const afterPlan = plan
        ? afterPlanFrom({ before: plan.before, goal: plan.goal, links: plan.links, remaining: remaining.find((item) => item.planId === plan.planId)?.types ?? [], segments: plan.detail.score.segments, types: plan.types })
        : null;
      const draft = afterDraftFrom(artifact);
      return { ai: draft.ai, confirmedAt: confirmed && !confirmed.deleted ? confirmed.payload.confirmedAt : null, legacy: draft.legacy, meetings: 0, met: people.met, plan: afterPlan, wantedTotal: people.wantedTotal };
    },

    async confirmAfter(actorId, eventId, input) {
      const keyId = afterConfirmationIds.key(actorId, eventId, input.idempotencyKey);
      const replay = await store.get<AfterConfirmationKeyRecord>("eventAfterConfirmations", actorId, keyId);
      if (replay && !replay.deleted) return replay.payload.result;

      const [workspace, plan, event] = await Promise.all([
        attendeeWorkspace(actorId, eventId),
        currentPlan(actorId).catch(warned("r27_journey_plan_failed", null)),
        getPublished(eventId).catch(warned("r27_journey_event_read_failed", null, { eventId })),
      ]);
      // 读不到运营工作区就什么都确认不了：不写整场记录（否则确定按钮永久锁死），让调用方重试。
      if (!workspace) throw new AppError("SERVICE_UNAVAILABLE", "The event workspace is temporarily unavailable; nothing was confirmed.");
      const linked = plan ? linkedTypeByContactFrom(plan.types, plan.links) : new Map<string, string>();
      const met = workspace ? afterMetFrom(workspace, { linkedTypeByContact: linked, types: [] }).met : [];
      const directory = new Map<string, string>((workspace?.directory ?? []).map((participant) => [participant.participantId, participant.displayName]));
      const tasks = taskService();
      const contactStore = contactsStore();
      let tasksCreated = 0;
      let contactsLinked = 0;
      let confirmedRows = 0;
      const at = new Date().toISOString();
      for (const item of input.items) {
        const dueAt = followupDueAt(item.followupDate);
        const person = met.find((entry) => entry.attendeeId === item.attendeeId);
        const name = person?.name ?? directory.get(item.attendeeId) ?? null;
        if (!dueAt || !name) continue;
        const contactId = person?.contactId ?? null;
        const rowId = afterConfirmationIds.row(actorId, eventId, item.attendeeId);
        const existing = await store.get<AfterConfirmationRowRecord>("eventAfterConfirmations", actorId, rowId);
        confirmedRows += 1;
        let taskId = existing && !existing.deleted ? existing.payload.taskId : null;
        // 同一参加者已确定过：不再建第二条 To-do（任务本身也按确定性的幂等键去重）。
        if (!(existing && !existing.deleted) && tasks) {
          const created = await tasks.create({
            actorId,
            category: "relationship",
            dueAt,
            idempotencyKey: afterConfirmationIds.taskKey(eventId, item.attendeeId),
            now: at,
            plannedDate: item.followupDate,
            relatedEventId: eventId,
            source: "event",
            title: followupTaskTitle(name),
            ...(contactId ? { relatedContactId: contactId } : {}),
          }).catch(warned("r27_after_task_failed", null, { eventId }));
          if (created) { taskId = created.task.id; tasksCreated += 1; }
        }
        if (contactId && contactStore) {
          const linkedResult = await applyContactFieldValues({ actorId, contactId, fillMetEvent: { eventId, title: event?.title ?? null }, source: "manual", store: contactStore.store, values: {}, workspaceId: contactStore.workspaceId })
            .catch(warned("r27_after_contact_link_failed", null, { eventId }));
          if (linkedResult?.written) contactsLinked += 1;
        }
        const type = item.planTypeKey && plan ? plan.types.find((entry) => entry.key === item.planTypeKey) : undefined;
        if (type && contactId && plan) {
          // 计划自己按「同人同类型一次」去重（already_counted）。
          await plan.service.award({ itemId: type.itemId, planId: plan.planId, request: { basis: "talked", contactId, idempotencyKey: afterConfirmationIds.awardKey(eventId, type.key, contactId) } })
            .catch(warned("r27_after_award_failed", null, { eventId }));
        }
        if (!(existing && !existing.deleted)) {
          await store.put<AfterConfirmationRowRecord>("eventAfterConfirmations", actorId, rowId, { attendeeId: item.attendeeId, confirmedAt: at, contactId, followupDate: item.followupDate, taskId }, at);
        }
      }
      const after = plan ? await plan.service.summary().catch(warned("r27_journey_plan_summary_failed", null)) : null;
      const result: EventAfterConfirmResult = { confirmed: confirmedRows, confirmedAt: at, contactsLinked, eventId, scoreAfter: after?.current?.score.total ?? null, tasksCreated };
      // 一行都没确认成（名单里找不到这些人）时不写整场 / 幂等记录：页面不会被锁成「確定済み」，可以改了再提交。
      if (confirmedRows > 0) {
        await store.put<AfterConfirmationEventRecord>("eventAfterConfirmations", actorId, afterConfirmationIds.event(actorId, eventId), { confirmedAt: at, eventId }, at);
        await store.put<AfterConfirmationKeyRecord>("eventAfterConfirmations", actorId, keyId, { result }, at);
      }
      return result;
    },

    async upsertInbox(actorId, input) {
      const nowIso = new Date().toISOString();
      const upsert = createInboxRecordUpserter({
        now: () => nowIso,
        transaction: (owner, operation) => runtime.client.transaction(async (executor) => operation(await createPostgresInboxRecordTransaction({ actorId: owner, executor, workspaceId }))),
      });
      const saved = await upsert(inboxUpsertFor(actorId, input, nowIso)).catch(warned("r27_journey_inbox_failed", null, { eventId: input.eventId }));
      return Boolean(saved);
    },
  };

  function readArtifact(actorId: string, eventId: string) {
    const reader = createConfiguredAttendeePostEventAiArtifactReader();
    return reader ? reader.read({ attendeeActorId: actorId, eventId }).catch(warned("r27_journey_artifact_failed", null, { eventId })) : Promise.resolve(null);
  }
}

let taskServiceHolder: ReturnType<typeof createConfiguredTaskService> | null | undefined;
function taskService() {
  if (taskServiceHolder !== undefined) return taskServiceHolder;
  try {
    taskServiceHolder = createConfiguredTaskService();
  } catch (error) {
    warned("r27_journey_tasks_unconfigured", null)(error);
    taskServiceHolder = null;
  }
  return taskServiceHolder;
}

function contactsStore() {
  return createConfiguredPostgresLiveRecordStore<Record<string, unknown>>();
}

/** 按 key 记住进行中/已完成的读取（同一端口对象内）；失败的不记，下次再读。 */
function once<K, V>(load: (key: K) => Promise<V>): (key: K) => Promise<V> {
  const cache = new Map<K, Promise<V>>();
  return (key) => {
    const hit = cache.get(key);
    if (hit) return hit;
    const pending = load(key);
    cache.set(key, pending);
    pending.catch(() => { if (cache.get(key) === pending) cache.delete(key); });
    return pending;
  };
}
