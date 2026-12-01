/**
 * R27 活动参加者整条路的服务层（live）：把端口读到的事实交给纯逻辑（discover / search / prep / venue / after core）。Owner: 甲 (R27).
 * - 分数一律来自 `ports.judge`（= R26 `judgeEvent` / 计划页 `scoreEvent` 同一口径），这里不另算。
 * - 外部评估（R26 私有）不在公共目录里，所以探す / 搜索天然读不到别人的。
 * - 会場：先查报名状态，未报名直接 `not_registered`，不读运营数据。
 */
import { AppError } from "../../../shared/errors/app-error";
import { canSeeRoster } from "./roster-policy";
import { isCanonicalPublicOrganizerLabel } from "../core/public-organizer-identity";
import type { EventRecommendationDismissReason, EventRecommendationDismissResult } from "../../../shared/contract/event-recommendation-feedback";
import type { EventAfterConfirmInput, EventAfterConfirmResult, EventAfterResponse } from "../../../shared/contract/event-after";
import type { EventAttendeeProfile } from "../../../shared/contract/event-attendee-profile";
import { eventExchangeOpen, eventExchangeUntil } from "../../../shared/compute/event-exchange-window";
import type { EventDiscoverResponse, EventDiscoverRow } from "../../../shared/contract/event-discover";
import { canSeeHostContact } from "../../../shared/compute/host-contact";
import type { EventOverviewResponse } from "../../../shared/contract/event-overview";
import type { EventPrepChecklistItem, EventPrepResponse } from "../../../shared/contract/event-prep";
import type { EventSearchResponse } from "../../../shared/contract/event-search";
import type { EventSummaryResponse } from "../../../shared/contract/event-summary";
import type { EventVenueMemoResult, EventVenueResponse } from "../../../shared/contract/event-venue";
import type { OrganizerFollowResult } from "../../../shared/contract/organizer-follow";
import { eventDiscoverQueryObject, type EventDiscoverParsedQuery } from "../../../shared/api-schema/event-discover";
import { buildAfter } from "./after-core";
import type { createEventFeedbackService, createOrganizerFollowService, createPrepChecklistService, createVenueMemoService } from "./attendee-records";
import { buildDiscover, eventArea, eventThemes, type DiscoverCandidate } from "./discover-core";
import { withDiscoverIndustryCounts } from "./discover-industry-counts";
import type { JourneyContact, JourneyEvent, JourneyLivePorts } from "./ports";
import { attendeeAnswerInLanguage } from "./attendee-answer-language";
import { buildPrep, meetingSlotsAfter, type JourneyLanguage, type PrepAttendee } from "./prep-core";
import { searchEvents } from "./search-core";
import { buildEventSummary, metPeople } from "./summary-core";
import { buildVenue, isVenueEnded, venueExchangeRelation, venueRecordFrom, venueSharedRounds } from "./venue-core";

export interface JourneyRecords {
  feedback: ReturnType<typeof createEventFeedbackService>;
  follows: ReturnType<typeof createOrganizerFollowService>;
  checklist: ReturnType<typeof createPrepChecklistService>;
  memos: ReturnType<typeof createVenueMemoService>;
}

export interface JourneyService {
  discover(actorId: string | null, query: EventDiscoverParsedQuery, language: JourneyLanguage): Promise<EventDiscoverResponse>;
  /** Internal secretary source: every scored candidate, before the public three-row limit or feedback rank penalty. */
  dailyCandidates(actorId: string, language: JourneyLanguage): Promise<readonly EventDiscoverRow[]>;
  search(actorId: string, query: string, limit: number): Promise<EventSearchResponse>;
  /** `platform`: which client asks (the sample world shows each board's own text; live ignores it). */
  /** `allAttendees`：「すべて見る」—— 公开资料的参加者全部返回（上限 200），否则前 8 人。 */
  overview(actorId: string | null, eventId: string, language: JourneyLanguage, platform?: "web" | "app", options?: { allAttendees?: boolean }): Promise<EventOverviewResponse | null>;
  /** 2026-11-23 探す 简介栏：只读栏里要显示、列表行没有的字段（介绍、名额与截止、我的状态、参加者首字、会场记录、主办方下一场、关注）。 */
  summary(actorId: string | null, eventId: string, language: JourneyLanguage): Promise<EventSummaryResponse | null>;
  prep(actorId: string, eventId: string, language: JourneyLanguage): Promise<EventPrepResponse | null>;
  patchChecklist(actorId: string, eventId: string, items: readonly EventPrepChecklistItem[]): Promise<EventPrepChecklistItem[]>;
  venue(actorId: string, eventId: string, platform?: "web" | "app", language?: JourneyLanguage): Promise<EventVenueResponse | null>;
  saveVenueMemo(actorId: string, eventId: string, attendeeId: string, text: string): Promise<EventVenueMemoResult | null>;
  /** 参加者の詳細：我是该活动的报名者且对方报名资料对参加者公开，否则 null（路由一律 404）。 */
  attendeeProfile(actorId: string, eventId: string, attendeeId: string, language?: JourneyLanguage): Promise<EventAttendeeProfile | null>;
  after(actorId: string, eventId: string, language: JourneyLanguage): Promise<EventAfterResponse | null>;
  confirmAfter(actorId: string, eventId: string, input: EventAfterConfirmInput): Promise<EventAfterConfirmResult | null>;
  dismiss(actorId: string, eventId: string, input: { reason: EventRecommendationDismissReason; idempotencyKey: string }): Promise<EventRecommendationDismissResult | null>;
  follow(actorId: string, organizerKey: string, following: boolean): Promise<OrganizerFollowResult | null>;
  eventIdByCode(code: string): Promise<string | null>;
}

const hrefFor = (eventId: string) => `/events/${eventId}`;
/** 已结束：结束时间（没有就开始时间）已过。 */
const eventEnded = (event: Pick<JourneyEvent, "startsAt" | "endsAt">, at: Date) => at.getTime() >= Date.parse(event.endsAt || event.startsAt);
const DEADLINE_SOON_MS = 72 * 3_600_000;

/**
 * 详情页的非必需读取（联系人、计划评估、计划类型、关注、主办方历史、锁定名单计数）：失败就回退为空，整页照常显示。
 * 记下 error.name + message 前 200 字（不含账号或内容），以后能按 `read` 定位是哪一项。活动本体与我的报名状态不走这里。
 */
async function optional<T>(read: string, eventId: string, promise: Promise<T>, fallback: T): Promise<T> {
  try {
    return await promise;
  } catch (error) {
    console.warn(JSON.stringify({ error: error instanceof Error ? error.name : "unknown", event: "event_overview_read_degraded", eventId, message: error instanceof Error ? error.message.slice(0, 200) : String(error).slice(0, 200), read }));
    return fallback;
  }
}

function historyText(contact: JourneyContact | undefined, now: Date, language: JourneyLanguage): string | null {
  if (!contact || contact.history.length === 0) return null;
  const label = (kind: JourneyContact["history"][number]["kind"]) => ({
    email: { en: "email", ja: "メール", zh: "邮件" },
    meeting: { en: "meeting", ja: "打ち合わせ", zh: "会面" },
    message: { en: "message", ja: "メッセージ", zh: "消息" },
    note: { en: "note", ja: "メモ", zh: "笔记" },
    other: { en: "contact", ja: "やりとり", zh: "往来" },
  })[kind][language];
  const day = (iso: string) => {
    const date = new Date(Date.parse(iso) + 9 * 3_600_000);
    const today = new Date(now.getTime() + 9 * 3_600_000);
    if (date.toISOString().slice(0, 10) === today.toISOString().slice(0, 10)) return language === "en" ? "Today" : language === "zh" ? "今天" : "今日";
    return `${date.getUTCMonth() + 1}/${date.getUTCDate()}`;
  };
  return contact.history.slice(0, 2).map((item) => `${day(item.at)} ${label(item.kind)}`).join(" · ");
}

/** 读得到活动、但这个人现在不能看这一页（403 + context.reason，页面按原因说明）。 */
export class JourneyRefusedError extends AppError {
  constructor(readonly reason: "PREP_PENDING_REVIEW" | "PREP_NOT_REGISTERED") { super("FORBIDDEN", "This page is for confirmed attendees."); }
}

export function createJourneyService(deps: { ports: JourneyLivePorts; records: JourneyRecords; now?: () => Date }): JourneyService {
  const now = deps.now ?? (() => new Date());
  const { ports, records } = deps;

  const candidateOf = (event: JourneyEvent): DiscoverCandidate => ({
    badges: event.badges,
    capacity: event.capacity,
    ...(event.coverUrl ? { coverUrl: event.coverUrl } : {}),
    description: event.description,
    emoji: event.emoji,
    endsAt: event.endsAt,
    eventId: event.eventId,
    organizerId: event.organizerKey,
    organizerName: event.organizerName,
    priceYen: event.priceYen,
    registrationCount: event.registrationCount,
    startsAt: event.startsAt,
    title: event.title,
    venue: event.venue,
  });

  async function discoverRows(actorId: string | null, query: EventDiscoverParsedQuery, language: JourneyLanguage, forDaily = false): Promise<EventDiscoverResponse> {
      const at = now();
      // 開催済み（DISCOVER-RULES D4 / D5）：近 1 年结束的另读一次，和目录合并（每日候选不需要）。
      const [events, ended] = await Promise.all([ports.catalogue(at), forDaily ? [] : ports.recentlyEnded?.(at) ?? []]);
      const seen = new Set(events.map((event) => event.eventId));
      const candidates = [...events, ...ended.filter((event) => !seen.has(event.eventId))].map(candidateOf);
      if (!actorId) {
        return buildDiscover({ attendedOrganizers: new Set(), candidates, feedback: [], followedOrganizers: new Set(), hasPlan: false, hrefFor, myEventIds: new Set(), now: at, query, signedIn: false });
      }
      const [mine, followed, feedback] = await Promise.all([ports.myEvents(actorId), records.follows.followed(actorId), records.feedback.entries(actorId)]);
      // 只给最近的 40 场判分（有界读取）；其余照样出现在すべて，只是没有分。
      const scoredIds = candidates.filter((item) => Date.parse(item.startsAt) >= at.getTime()).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)).map((item) => item.eventId);
      // 開催済み不打分（discover-core 对 past 不用判定结果），这时不读计划和活动事实。
      const judged = query.period === "past" && !forDaily
        ? { goal: null, hasPlan: false, results: {} as Awaited<ReturnType<typeof ports.judge>>["results"] }
        : await ports.judge(actorId, scoredIds.slice(0, 40), language);
      if (forDaily && judged.hasPlan) {
        for (let index = 40; index < scoredIds.length; index += 40) {
          const batch = await ports.judge(actorId, scoredIds.slice(index, index + 40), language);
          Object.assign(judged.results, batch.results);
        }
      }
      for (const candidate of candidates) {
        const result = judged.results[candidate.eventId];
        if (result) candidate.judge = { knownAttendees: result.knownAttendees, meetCandidates: result.meetCandidates, reason: result.reason, reasonDetail: result.reasonDetail, relevance: result.relevance, score: result.score, verdict: result.verdict };
      }
      const attended = new Set(mine.filter((item) => item.status === "attended" && item.organizerKey).map((item) => item.organizerKey!));
      const myIds = new Set(mine.filter((item) => item.status !== "cancelled" && item.status !== "rejected" && item.status !== "planned").map((item) => item.eventId));
      return buildDiscover({ attendedOrganizers: attended, candidates, feedback, followedOrganizers: followed, goalKeywords: judged.goalKeywords, hasPlan: judged.hasPlan, hrefFor, myEventIds: myIds, now: at, planGoal: judged.goal, query, signedIn: true }, forDaily ? { dailyCandidates: true } : undefined);
  }

  return {
    async discover(actorId, query, language) {
      const response = await discoverRows(actorId, query, language);
      if (!actorId || !ports.discoverIndustryCounts) return response;
      // Optional display facts never change rankings or break the existing discover read.
      return withDiscoverIndustryCounts(response, actorId, ports.discoverIndustryCounts).catch(() => {
        console.warn(JSON.stringify({ event: "discover_industry_counts_unavailable" }));
        return response;
      });
    },
    async dailyCandidates(actorId, language) {
      return (await discoverRows(actorId, eventDiscoverQueryObject.parse({ sort: 'recommended' }), language, true)).planFit;
    },

    async search(actorId, query, limit) {
      const at = now();
      const [events, mine, followed, contacts] = await Promise.all([ports.catalogue(at), ports.myEvents(actorId), records.follows.followed(actorId), ports.contacts(actorId)]);
      const editions: Record<string, number> = {};
      for (const event of events) if (event.organizerKey) editions[event.organizerKey] = (editions[event.organizerKey] ?? 0) + 1;
      const myStatus = Object.fromEntries(mine.flatMap((item) => (item.status === "registered" || item.status === "pending_review" || item.status === "attended" || item.status === "planned" ? [[item.eventId, item.status]] : [])));
      // 人：只在 upcoming 活动的公开参加者里找我的联系人（有界：最近 20 场）。
      // roster-policy：只在我能看名单的活动（A：已报名确定）里找联系人；其余活动不透露谁参加。
      const upcoming = events.filter((event) => Date.parse(event.startsAt) >= at.getTime() && canSeeRoster({ registrationStatus: myStatus[event.eventId] ?? "none", signedIn: true })).slice(0, 20);
      const people = new Map<string, string[]>();
      await Promise.all(upcoming.map(async (event) => {
        const roster = await ports.publicAttendees(event.eventId).catch(() => ({ attendees: [], total: 0 }));
        people.set(event.eventId, roster.attendees.map((item) => item.name));
      }));
      return searchEvents({
        events: events.map((event) => ({ badges: event.badges, description: event.description, emoji: event.emoji, eventId: event.eventId, organizerId: event.organizerKey, organizerName: event.organizerName, people: people.get(event.eventId) ?? [], priceYen: event.priceYen, startsAt: event.startsAt, title: event.title, venue: event.venue })),
        following: followed,
        hrefFor,
        limit,
        myContacts: contacts,
        myStatus,
        now: at,
        organizerEditions: editions,
        query,
      });
    },

    async overview(actorId, eventId, language, _platform, options) {
      const cap = options?.allAttendees ? 200 : 8;
      // 2026-11-23「参加者 N 名」全名单页（两端）只显示名单、人数、我的报名状态与是否主办：主办方历史、计划评分、关注、
      // 会場记录这些详情页才用的读取跳过（生产上 38 条 SQL → 见 tests；读取只取页面要显示的）。
      const peopleOnly = Boolean(options?.allAttendees);
      // An event-scoped membership is the authority, not the bounded "my events" timeline. Read alongside the event (not after it).
      const [event, [mine, registered]] = await Promise.all([
        ports.event(eventId),
        actorId ? Promise.all([ports.myEvents(actorId), ports.registered(actorId, eventId)]) : Promise.resolve([[], false] as const),
      ]);
      if (!event) return null;
      const at = now();
      const mineRow = mine.find((item) => item.eventId === eventId);
      const status: EventOverviewResponse["registration"]["status"] = registered
        ? mineRow?.status === "attended" ? "attended" : "registered"
        : mineRow && mineRow.status !== "planned" && mineRow.status !== "registered" && mineRow.status !== "attended" ? mineRow.status : "none";
      const rosterVisible = canSeeRoster({ registrationStatus: status, signedIn: Boolean(actorId) });
      // Do not fetch portraits and answers merely to remove them from the response later.
      const [roster, stats] = await Promise.all([
        rosterVisible ? ports.publicAttendees(eventId) : Promise.resolve({ total: event.registrationCount, attendees: [] }),
        event.organizerKey && !peopleOnly ? optional("organizer_stats", eventId, ports.organizerStats(event.organizerKey, eventId), null) : Promise.resolve(null),
      ]);
      const base: EventOverviewResponse = {
        agenda: event.agenda,
        attendeeCounts: { all: roster.total, known: 0, planFit: 0 },
        attendees: [],
        capacity: event.capacity,
        ...(event.coverUrl ? { coverUrl: event.coverUrl } : {}),
        registrationClosesAt: event.registrationClosesAt ?? null,
        deadlineSoon: Boolean(event.registrationClosesAt && Date.parse(event.registrationClosesAt) - at.getTime() <= DEADLINE_SOON_MS && Date.parse(event.registrationClosesAt) > at.getTime()),
        description: event.description,
        emoji: event.emoji,
        endsAt: event.endsAt,
        eventId,
        knownAttendees: [],
        organizer: { averageAttendance: stats?.averageAttendance ?? null, editions: stats?.editions ?? null, monthly: stats?.monthly ?? false, name: event.organizerName ?? "", organizerId: actorId ? event.organizerKey : null, ...(isCanonicalPublicOrganizerLabel(event.organizerName) ? { unnamed: true } : {}), ...(event.organizerSlug ? { slug: event.organizerSlug } : {}), since: stats?.since ?? null, ...(stats?.typeShare ? { typeShare: stats.typeShare } : {}), ...(stats?.next ? { next: stats.next } : {}), bio: stats?.bio ?? null, past: stats?.past ?? [] },
        priceYen: event.priceYen,
        registration: { href: `/events/${eventId}/register`, status: "none" },
        remaining: event.capacity ? Math.max(0, event.capacity - event.registrationCount) : null,
        ...(event.waitlistEnabled ? { waitlistEnabled: true } : {}),
        review: event.review,
        startsAt: event.startsAt,
        title: event.title,
        venue: event.venue,
      };
      // 未登录只给人数：报名资料的「参加者に表示」是给同场参加者看的，不给匿名访客（旧的公开预览也只有聚合桶）。
      if (!actorId) return { ...base, attendees: [], rosterLocked: !canSeeRoster({ signedIn: false }), signedOut: true };
      // 会場の記録入口：只在已结束 + 我是报名者时读工作区（其余情况不多读）。
      const recordEligible = !peopleOnly && (status === "registered" || status === "attended") && eventEnded(event, at);
      const [contacts, judged, types, followed, hosting, recordWorkspace] = await Promise.all([
        optional("contacts", eventId, ports.contacts(actorId), [] as JourneyContact[]),
        peopleOnly ? Promise.resolve(null) : optional("judge", eventId, ports.judge(actorId, [eventId], language), null),
        rosterVisible ? optional("plan_types", eventId, ports.planTypesFor(actorId, roster.attendees), {} as Awaited<ReturnType<typeof ports.planTypesFor>>) : Promise.resolve({}),
        event.organizerKey && !peopleOnly ? optional("follows", eventId, records.follows.followed(actorId), new Set<string>()) : Promise.resolve(new Set<string>()),
        ports.hosting ? ports.hosting(actorId, eventId).catch(() => false) : Promise.resolve(false),
        recordEligible ? ports.venueWorkspace(actorId, eventId, language).catch(() => null) : Promise.resolve(null),
      ]);
      const venueRecord = recordWorkspace ? venueRecordFrom(recordWorkspace) : null;
      const contactNames = new Set(contacts.map((contact) => contact.name.replace(/\s+/g, "")));
      const lockedCounts = !rosterVisible && ports.publicRosterCounts
        ? await optional("locked_roster_counts", eventId, ports.publicRosterCounts(actorId, eventId, [...contactNames]), null)
        : null;
      const attendees = roster.attendees.map((item) => {
        const known = contactNames.has(item.name.replace(/\s+/g, ""));
        const planFit = Boolean(types[item.attendeeId]);
        return { attendeeId: item.attendeeId, initial: item.name.trim().charAt(0), known, name: item.name, note: item.note, org: item.org, planFit, role: item.role, wanted: planFit && !known };
      });
      const order = (a: typeof attendees[number], b: typeof attendees[number]) => Number(b.planFit) - Number(a.planFit) || Number(b.known) - Number(a.known);
      const known = roster.attendees.filter((item) => contactNames.has(item.name.replace(/\s+/g, "")));
      const result = judged?.results[eventId];
      return {
        ...base,
        assessment: result ? { assessmentId: result.assessmentId, basis: result.basis, display: result.display, relevance: result.relevance, score: result.score, verdict: result.verdict } : null,
        ...(result && roster.total === 0 ? { assessmentPeopleUnknown: true } : {}),
        ...(judged ? { hasPlan: judged.hasPlan } : {}),
        attendeeCounts: { all: roster.total, known: lockedCounts?.known ?? known.length, planFit: lockedCounts?.planFit ?? attendees.filter((item) => item.planFit).length },
        attendees: rosterVisible ? [...attendees].sort(order).slice(0, cap) : [],
        knownAttendees: rosterVisible ? known.slice(0, 5).map((item) => ({ initial: item.name.trim().charAt(0), name: item.name.split(" ")[0] ?? item.name, speaker: item.speaker })) : [],
        ...(rosterVisible ? {} : { rosterLocked: true }),
        organizer: { ...base.organizer, following: event.organizerKey ? followed.has(event.organizerKey) : false, myAttendance: event.organizerKey ? mine.filter((item) => item.organizerKey === event.organizerKey && item.status === "attended").length : null },
        registration: { href: `/events/${eventId}/register`, status: recordWorkspace?.checkIn ? "attended" : status },
        // 主催者の連絡先：只给本场已报名的人（服务端按我的报名状态决定；未报名 / 未登录 / 公开页都不带这个字段）。
        ...(canSeeHostContact(status) ? { hostContact: event.hostContact ?? null } : {}),
        hosting,
        ...(venueRecord ? { venueRecord } : {}),
      };
    },

    async summary(actorId, eventId, language) {
      const event = await ports.event(eventId);
      if (!event) return null;
      const at = now();
      const ended = eventEnded(event, at);
      const [mine, registered] = actorId
        ? await Promise.all([ports.myEvents(actorId), ports.registered(actorId, eventId)])
        : [[], false] as const;
      const mineRow = mine.find((item) => item.eventId === eventId);
      const status: EventSummaryResponse["status"] = registered
        ? mineRow?.status === "attended" ? "attended" : "registered"
        : mineRow && mineRow.status !== "planned" && mineRow.status !== "registered" && mineRow.status !== "attended" ? mineRow.status : "none";
      const went = ended && (status === "registered" || status === "attended");
      // 只读这一栏要画的：参加者首字（名单对我公开且不是「见过的人」时）、会场记录（参加过）、主办方下一场（没参加的已结束活动）、关注。
      const rosterVisible = !went && canSeeRoster({ registrationStatus: status, signedIn: Boolean(actorId) });
      const [roster, stats, followed, workspace, contacts] = await Promise.all([
        rosterVisible ? ports.publicAttendees(eventId).catch(() => null) : Promise.resolve(null),
        ended && !went && event.organizerKey ? ports.organizerStats(event.organizerKey, eventId).catch(() => null) : Promise.resolve(null),
        actorId && event.organizerKey ? records.follows.followed(actorId) : Promise.resolve(new Set<string>()),
        went && actorId ? ports.venueWorkspace(actorId, eventId, language).catch(() => null) : Promise.resolve(null),
        went && actorId ? (ports.contactNames ?? ports.contacts)(actorId).catch(() => []) : Promise.resolve([]),
      ]);
      // 下一场：只给还能报名的（未截止、未满员）。
      const nextEvent = stats?.next ? await ports.event(stats.next.eventId).catch(() => null) : null;
      const nextOpen = nextEvent && !(nextEvent.registrationClosesAt && Date.parse(nextEvent.registrationClosesAt) <= at.getTime()) && !(nextEvent.capacity && nextEvent.registrationCount >= nextEvent.capacity);
      const contactNames = new Set(contacts.map((contact) => contact.name.normalize("NFKC").replace(/\s+/g, "")));
      return buildEventSummary({
        attendeeNames: roster ? roster.attendees.map((item) => item.name) : [],
        event,
        ...(went ? { met: workspace ? metPeople(workspace, contactNames) : { count: 0, hasRecord: false, initials: [], notInContacts: 0 } } : {}),
        ...(ended && !went ? { next: nextEvent && nextOpen ? { coverUrl: nextEvent.coverUrl ?? null, emoji: nextEvent.emoji, eventId: nextEvent.eventId, startsAt: nextEvent.startsAt, title: nextEvent.title, venue: nextEvent.venue } : null } : {}),
        now: at,
        organizer: { following: event.organizerKey ? followed.has(event.organizerKey) : false, name: event.organizerName ?? "", organizerId: actorId ? event.organizerKey : null, ...(isCanonicalPublicOrganizerLabel(event.organizerName) ? { unnamed: true } : {}) },
        status: workspace?.checkIn ? "attended" : status,
      });
    },

    async prep(actorId, eventId, language) {
      const event = await ports.event(eventId);
      if (!event) return null;
      // 会う準備只给已确定参加的人（名单与话しかけ方都来自同场参加者的资料）。其余的人说清原因（不是「找不到活动」）：
      // 审核中 / 候补 → 等审核；没报名 / 已取消 / 被拒 → 先报名。
      if (!(await ports.registered(actorId, eventId).catch(() => false))) {
        const mine = (await ports.myEvents(actorId).catch(() => [])).find((item) => item.eventId === eventId)?.status;
        throw new JourneyRefusedError(mine === "pending_review" || mine === "waitlisted" ? "PREP_PENDING_REVIEW" : "PREP_NOT_REGISTERED");
      }
      const at = now();
      const [roster, contacts, checklist, selfIntro, workspace] = await Promise.all([
        ports.publicAttendees(eventId),
        ports.contacts(actorId),
        records.checklist.read(actorId, eventId),
        ports.selfIntro(actorId, eventId),
        ports.registered(actorId, eventId).then((ok) => (ok ? ports.venueWorkspace(actorId, eventId, language) : null)).catch(() => null),
      ]);
      const types = await ports.planTypesFor(actorId, roster.attendees);
      const byName = new Map(contacts.map((contact) => [contact.name.replace(/\s+/g, ""), contact]));
      const myTable = workspace?.roundTwoTable ?? workspace?.roundOneTable ?? null;
      const tableIds = new Set(myTable?.members.map((member) => member.participantId) ?? []);
      const attendees: PrepAttendee[] = roster.attendees.map((item) => {
        const contact = byName.get(item.name.replace(/\s+/g, ""));
        const recent = contact?.history[0] ? at.getTime() - Date.parse(contact.history[0].at) <= 30 * 86_400_000 : false;
        return {
          attendeeId: item.attendeeId,
          contactId: contact?.id ?? null,
          history: historyText(contact, at, language),
          name: item.name,
          org: item.org,
          planTypeLabel: types[item.attendeeId]?.label ?? null,
          relation: contact ? (recent ? "working" : "met") : "none",
          role: item.role,
          sameTable: tableIds.has(item.attendeeId) && myTable ? String(myTable.tableNumber) : null,
          speaker: item.speaker,
          why: item.note,
        };
      });
      return buildPrep({ agenda: event.agenda, attendees, checklist, event, language, now: at, selfIntro });
    },

    patchChecklist(actorId, eventId, items) {
      return records.checklist.patch(actorId, eventId, items);
    },

    async venue(actorId, eventId, _platform, language) {
      // 2026-11-23：6 段串行 → 3 段（活动与报名状态一起读；工作区 / 联系人名字 / 备注一起读；计划类型与受付 QR 一起读）。
      const [event, registered] = await Promise.all([ports.event(eventId), ports.registered(actorId, eventId)]);
      if (!event) return null;
      if (!registered) return buildVenue({ agenda: [], event, myContacts: [], now: now(), registered: false, wantedParticipantIds: new Set(), workspace: null });
      const at = now();
      // 会場只用联系人的 id 与名字（认人），不需要往来记录。
      const [workspace, contacts, memos] = await Promise.all([ports.venueWorkspace(actorId, eventId, language), (ports.contactNames ?? ports.contacts)(actorId), records.memos.read(actorId, eventId)]);
      const directory = workspace?.directory ?? [];
      const [types, checkInPass] = await Promise.all([
        ports.planTypesFor(actorId, directory.map((item) => ({ attendeeId: item.participantId, name: item.displayName, org: item.company, role: item.role }))),
        // Loading the pass can allocate a reception number. Ended records use the saved check-in only.
        workspace && ports.checkInPass && !isVenueEnded(event, at, workspace) ? ports.checkInPass(actorId, eventId, workspace.me.participantId, event.endsAt ?? workspace.configuration.eventEndsAt).catch(() => null) : Promise.resolve(null),
      ]);
      const wanted = new Set(directory.filter((item) => types[item.participantId]).map((item) => item.participantId));
      const slots = meetingSlotsAfter(event.startsAt);
      return withVenueMemos(buildVenue({ agenda: event.agenda, checkInPass, event, meetingSlots: slots, myContacts: contacts, now: at, registered: true, wantedParticipantIds: wanted, workspace }), memos);
    },

    async saveVenueMemo(actorId, eventId, attendeeId, text) {
      if (!(await ports.event(eventId)) || !(await ports.registered(actorId, eventId))) return null;
      return { attendeeId, memo: await records.memos.put(actorId, eventId, attendeeId, text) };
    },

    async attendeeProfile(actorId, eventId, attendeeId, language = "ja") {
      if (!ports.attendeeProfile || !attendeeId.trim()) return null;
      // 三项互不依赖：并行读（之前串行 3 段往返）。名单规则 A（roster-policy）：只有本场的报名者能看；
      // 不区分「不存在」与「无权」——没报名时读到的 facts 直接丢掉，不返回。
      const [event, registered, facts] = await Promise.all([
        ports.event(eventId),
        ports.registered(actorId, eventId).catch(() => false),
        ports.attendeeProfile(eventId, attendeeId),
      ]);
      if (!event || !registered || !facts) return null;
      const at = now();
      const [workspace, contacts, memos] = await Promise.all([
        ports.venueWorkspace(actorId, eventId, language).catch(() => null),
        ports.contactNames ? ports.contactNames(actorId) : ports.contacts(actorId),
        records.memos.read(actorId, eventId),
      ]);
      const self = workspace?.me.participantId === facts.attendeeId;
      // 认人：人脉里可能按当前姓名、也可能按报名时的名字存着，哪个对得上用哪个。
      const plainName = (value: string) => value.normalize("NFKC").replace(/\s+/g, "");
      const contactName = [facts.name, facts.registeredName ?? ""].find((name) => name && contacts.some((contact) => plainName(contact.name) === plainName(name))) ?? facts.name;
      const relation = workspace
        ? venueExchangeRelation(workspace, { displayName: contactName, participantId: facts.attendeeId }, contacts)
        : { contactId: contacts.find((contact) => plainName(contact.name) === plainName(contactName))?.id ?? null, exchange: "none" as const, known: false, request: null };
      const rec = workspace?.recommendations?.recommendations.find((item) => item.targetParticipantId === facts.attendeeId);
      const ended = eventEnded(event, at);
      const started = at.getTime() >= Date.parse(event.startsAt);
      const endsAt = event.endsAt ?? event.startsAt;
      return {
        answers: facts.answers.map((answer) => attendeeAnswerInLanguage(answer, language)),
        attendeeId: facts.attendeeId,
        // 运营服务开场前不接受交换申请：开场前也不给按钮。
        canRequestExchange: !self && relation.exchange === "none" && started && eventExchangeOpen(endsAt, at),
        exchangeClosedReason: self || relation.exchange !== "none" ? null : !started ? "not_started" : eventExchangeOpen(endsAt, at) ? null : "ended",
        contactId: relation.contactId,
        exchange: relation.exchange,
        exchangeUntil: ended ? eventExchangeUntil(endsAt) : null,
        initial: facts.name.trim().charAt(0),
        intro: facts.intro,
        memo: memos[facts.attendeeId] ?? null,
        name: facts.name,
        org: facts.org,
        participantId: facts.attendeeId,
        role: facts.role,
        together: {
          recommended: Boolean(rec),
          sharedRounds: workspace ? venueSharedRounds(workspace, facts.attendeeId) : [],
          why: rec?.reasons[0] ?? null,
          whyDetail: rec && rec.reasons.length > 1 ? rec.reasons.slice(1).join(" ") : null,
        },
        ...(relation.request ? { requestId: relation.request.requestId, requestRevision: relation.request.requestRevision } : {}),
      };
    },

    async after(actorId, eventId, language) {
      const event = await ports.event(eventId);
      if (!event) return null;
      const inputs = await ports.afterInputs(actorId, eventId);
      return buildAfter({ ...inputs, event, language });
    },

    async confirmAfter(actorId, eventId, input) {
      const event = await ports.event(eventId);
      if (!event) return null;
      return ports.confirmAfter(actorId, eventId, input);
    },

    async dismiss(actorId, eventId, input) {
      const event = await ports.event(eventId);
      if (!event) return null;
      const text = [event.title, event.description, event.organizerName].filter(Boolean).join(" ");
      return records.feedback.dismiss(actorId, { eventId, facts: { area: eventArea(event.venue), organizerId: event.organizerKey, startsAt: event.startsAt, themes: eventThemes(text) }, idempotencyKey: input.idempotencyKey, reason: input.reason });
    },

    async follow(actorId, organizerKey, following) {
      const events = await ports.catalogue(now());
      if (!events.some((event) => event.organizerKey === organizerKey)) return null;
      return following ? records.follows.follow(actorId, organizerKey) : records.follows.unfollow(actorId, organizerKey);
    },

    eventIdByCode(code) {
      return ports.eventIdByCode(code);
    },
  };
}

/** 会場メモ（自分だけ）贴到每个人身上（推荐 / 次に話す順 / 参加者）。 */
export function withVenueMemos(venue: EventVenueResponse, memos: Record<string, string>): EventVenueResponse {
  if (!Object.keys(memos).length) return venue;
  const attach = <T extends { attendeeId: string }>(person: T) => (memos[person.attendeeId] ? { ...person, memo: memos[person.attendeeId] } : person);
  return { ...venue, attendees: venue.attendees.map(attach), nextOrder: venue.nextOrder.map(attach), recommendations: venue.recommendations.map(attach) };
}
