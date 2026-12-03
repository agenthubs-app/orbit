/**
 * Account-level read functions (tool-use rewrite r0), read-only, the authenticated account's own:
 * - get_my_profile: the user's own profile card (features/profile/self-profile-reader.ts getSelfProfileForAi);
 * - get_account: plan tier (auth_users.payload.tier) and this month's AI usage (features/ai-quota/usage-read.ts
 *   readAccountUsage), notification switches (notifications reminder-plan preferences), memory switches
 *   (agent memory settings), web search switch (agent-v1 web settings);
 * - read_inbox: the typed inbox (features/notifications inbox record service);
 * - list_plans: 我的计划 (features/plans/v2 listGoals);
 * - list_card_scans: business-card scans waiting for review (bc_ingest_batches / bc_ingest_items);
 * - list_memories, list_rules: saved memory entries and the account's scheduled tasks.
 * Every function reads through ToolAccountAccess, which the executor configures; tests replace it.
 */
import type { FeatureMode } from "../../../shared/config/feature-mode";
import { memoryInEffect } from "./context";
import { compact } from "./present";
import { createMemoryContactQuery } from "./contact-query";
import { requireRecords, type Args } from "./records";
import { bool, deniedOf, limitOf, str, type ToolTurn } from "./turn";
import { localWhen } from "./present";

export interface ToolAccountAccess {
  profile(actorId: string, locale: string): Promise<Record<string, unknown> | null>;
  /** `now`: the turn's clock (the quota period is the one containing it), never the machine clock. */
  account(actorId: string, now: string): Promise<Record<string, unknown>>;
  inbox(actorId: string, input: { limit: number; locale: string }): Promise<{ items: Record<string, unknown>[]; unreadCount: number } | null>;
  plans(actorId: string): Promise<Record<string, unknown>[] | null>;
  /** Each batch with the cards' contents as read from the card (name, company, title, department; never a contact method). */
  cardScans(actorId: string): Promise<{ batches: Record<string, unknown>[]; waiting: number } | null>;
}

const languageOf = (locale: string): "zh" | "ja" | "en" => (locale.startsWith("ja") ? "ja" : locale.startsWith("en") ? "en" : "zh");

export function configuredAccountAccess(mode: FeatureMode): ToolAccountAccess {
  const live = mode === "live";
  const tx = async () => {
    const { createConfiguredTransactionalPostgresRuntime } = await import("../../../shared/storage/transactional-postgres");
    return createConfiguredTransactionalPostgresRuntime();
  };
  return {
    async account(actorId, now) {
      const runtime = await tx();
      const out: Record<string, unknown> = {};
      if (runtime) {
        const { accountTierOf } = await import("../../ai-quota/tiers");
        const row = (await runtime.client.query<{ tier: unknown }>("select payload->>'tier' as tier from orbit_records where workspace_id = $1 and collection_name = 'auth_users' and user_id = $2 and lifecycle_state <> 'deleted' limit 1", [runtime.workspaceId, actorId]).catch(() => ({ rows: [] as { tier: unknown }[] }))).rows[0];
        const tier = accountTierOf(row?.tier);
        const { readAccountUsage } = await import("../../ai-quota/usage-read");
        const usage = await readAccountUsage(runtime.client, { actorId, now: new Date(now), tier, workspaceId: runtime.workspaceId }).catch(() => null);
        out.plan_tier = tier;
        out.ai_usage_this_month = usage ? usage.items.map((item) => ({ feature: item.feature, limit: item.limit, period: item.period, resets_on: item.retryOn, unit: item.unit, used: item.used })) : "unavailable";
      }
      try {
        const { createConfiguredReminderPlanService } = await import("../../notifications/reminder-plan-service-factory");
        const service = createConfiguredReminderPlanService();
        const preferences = service ? await service.getPreferences(actorId) : null;
        if (preferences) out.notifications = { in_app: preferences.inAppEnabled, ios_push: preferences.iosPushEnabled, lock_screen_content: preferences.lockScreenContent, quiet_hours: preferences.quietHours };
      } catch {
        out.notifications = "unavailable";
      }
      try {
        const { createAgentMemoryService } = await import("../../agent/memory/service-factory");
        const settings = await createAgentMemoryService({ actorId, mode }).getSettings();
        out.memory = { learn_from_conversations: settings.allowConversationLearning, use_saved_memory: settings.enabled };
      } catch {
        out.memory = "unavailable";
      }
      try {
        const { configuredWebSettings, webSwitchOn } = await import("../web/settings");
        out.web_search = webSwitchOn() && (await configuredWebSettings(mode).userWebOn(actorId));
      } catch {
        out.web_search = "unavailable";
      }
      return out;
    },
    async cardScans(actorId) {
      const runtime = await tx();
      if (!runtime) return null;
      try {
        const result = await runtime.client.query<{ id: string; status: string; created_at: unknown; waiting: number; total: number }>(
          `select b.id, b.status, b.created_at, count(i.id) filter (where i.status = 'extracted')::int as waiting, count(i.id)::int as total
           from bc_ingest_batches b left join bc_ingest_items i on i.workspace_id = b.workspace_id and i.batch_id = b.id
           where b.workspace_id = $1 and b.actor_id = $2 group by b.id, b.status, b.created_at order by b.created_at desc limit 20`,
          [runtime.workspaceId, actorId],
        );
        // what each card says (as extracted), never its e-mail, phone or address
        const ids = result.rows.map((row) => row.id);
        type CardRow = { batch_id: string; seq: number; status: string; card_name: string | null; native_name: string | null; organization: string | null; title: string | null; departments: unknown; contact_id: string | null };
        const items = ids.length
          ? (await runtime.client.query<CardRow>(
              `select i.batch_id, i.seq, i.status, i.extraction->>'fullName' as card_name, i.extraction->>'nativeFullName' as native_name, i.extraction->>'organization' as organization,
                      i.extraction->>'title' as title, i.extraction->'departments' as departments, i.confirmed_contact_id as contact_id
               from bc_ingest_items i where i.workspace_id = $1 and i.batch_id = any($2::text[]) order by i.batch_id, i.seq limit 400`,
              [runtime.workspaceId, ids],
            )).rows
          : [];
        const cardsOf = (id: string) => items.filter((item) => item.batch_id === id).map((item) => ({
          company: item.organization ?? undefined,
          department: Array.isArray(item.departments) ? item.departments.filter((value) => typeof value === "string").join(" / ") || undefined : undefined,
          name: item.native_name && item.card_name && item.native_name !== item.card_name ? `${item.native_name} (${item.card_name})` : item.native_name ?? item.card_name ?? undefined,
          saved_as_contact: item.contact_id ? true : undefined,
          status: item.status,
          title: item.title ?? undefined,
        }));
        const batches = result.rows.map((row) => ({ cards: row.total, cards_read: cardsOf(row.id), created: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at), status: row.status, waiting_for_review: row.status === "ready_for_review" ? row.waiting : 0 }));
        return { batches, waiting: batches.reduce((sum, batch) => sum + batch.waiting_for_review, 0) };
      } catch (error) {
        if ((error as { code?: string }).code === "42P01") return { batches: [], waiting: 0 };
        throw error;
      }
    },
    async inbox(actorId, input) {
      if (!live) return null;
      const { createConfiguredInboxRuntime } = await import("../../notifications/inbox-record-service-factory");
      const runtime = createConfiguredInboxRuntime();
      if (!runtime) return null;
      const list = await runtime.service.list(actorId, { language: languageOf(input.locale), limit: input.limit });
      return { items: list.items.map((item) => ({ kind: item.kind, read: Boolean(item.readAt), reason: item.reason, time: item.occurredAt, title: item.title })), unreadCount: list.unreadCount };
    },
    async plans(actorId) {
      const { resolvePlanV2Service } = await import("../../plans/v2/service-factory");
      const resolved = resolvePlanV2Service({ actorId, mode });
      if (!resolved.success) return null;
      const goals = await resolved.service.listGoals();
      // who: the plan's recent score entries name the people talked to (a read, nothing marked as opened)
      const people: { as: string; name: string | null; on: string }[][] = [];
      const details: (Record<string, unknown> | null)[] = [];
      for (const plan of goals.slice(0, 5)) {
        // one after another: the plan reads share the account's connection
        const overview = await resolved.service.overview(plan.planId).catch(() => null);
        const awards = (overview as { recentAwards?: readonly { contactName: string | null; shortLabel: string; at: string }[] } | null)?.recentAwards ?? [];
        people.push(awards.filter((award) => award.contactName).map((award) => ({ as: award.shortLabel, name: award.contactName, on: award.at })));
        // v5a (opportunity a): an active plan's steps and network needs, and per need who was talked to (reads only)
        details.push(overview && plan.status === "active" && details.filter(Boolean).length < 3 ? await planNeeds(overview as unknown as PlanOverview, (itemId) => resolved.service.typeDetail(plan.planId, itemId).catch(() => null) as Promise<PlanTypeDetail | null>) : null);
      }
      return goals.map((plan, index) => ({ goal: plan.goal, kind: plan.goalKind, last_opened: plan.lastOpenedAt, people_talked_to: plan.talkedPeople, ...(people[index]?.length ? { recent_people: people[index] } : {}), progress_score_0_100: plan.total, status: plan.status, ...(details[index] ?? {}) }));
    },
    async profile(actorId, locale) {
      const { getSelfProfileForAi } = await import("../../profile/self-profile-reader");
      const result = await getSelfProfileForAi({ actorId, mode: live ? "live" : mode === "hybrid" ? "hybrid" : "mock" }, { locale: languageOf(locale) as never });
      if (result.status === "error") throw new Error("SOURCE_UNAVAILABLE");
      return result.status === "ok" ? (result.profile as unknown as Record<string, unknown>) : null;
    },
  };
}

/* ── a plan's needs (v5a, opportunity a) ────────────────────────────── */

/** The parts of a plan's overview read here (shared/contract/plan-v2.ts PlanV2Detail). */
export interface PlanOverview {
  content?: {
    steps?: readonly { key: string; title: string; doneCriteria?: string; personTypeKeys?: readonly string[]; completedAt?: string | null }[];
    personTypes?: readonly { itemId: string; key: string; shortLabel: string; roleSituation?: string; recognizeHints?: readonly string[]; targetCount?: number; skipped?: boolean; stepKey?: string | null; countRule?: string; questions?: readonly string[] }[];
    /** v5b: the plan's event target (how many events to attend). */
    event?: { targetCount?: number };
  };
  /** v5b: events counted since the plan was confirmed; the events the plan page recommends. */
  sinceConfirmed?: { events?: number };
  recommendedEvents?: readonly { eventId: string; title?: string | null; startsAt?: string | null }[];
}

/** The parts of one need's detail read here (PlanPersonTypeDetail). */
export interface PlanTypeDetail {
  metCount?: number;
  talked?: readonly { contactId: string | null; name: string | null; anonymous?: boolean; at: string }[];
  introRoutes?: readonly { viaContactId: string; viaName: string; why: string }[];
  candidates?: readonly { contactId: string; name: string; company: string | null; reason: string | null }[];
}

/**
 * An active plan's steps and network needs — per need: who (role × situation), keywords to recognise such a person, how
 * many, who was already talked to (named; anonymous ones counted), intro routes, and up to 3 suggested candidates.
 * Contact ids stay ids here; listPlans turns them into refs and leaves out people the account may not read.
 */
export async function planNeeds(overview: PlanOverview, typeDetail: (itemId: string) => Promise<PlanTypeDetail | null>): Promise<Record<string, unknown>> {
  const types = overview.content?.personTypes ?? [];
  const labelOf = new Map(types.map((type) => [type.key, type.shortLabel]));
  const needs: Record<string, unknown>[] = [];
  for (const type of types.slice(0, 8)) {
    const detail = await typeDetail(type.itemId);
    const talked = (detail?.talked ?? []).filter((item) => !item.anonymous && (item.contactId || item.name));
    needs.push({
      candidates: (detail?.candidates ?? []).slice(0, 3).map((item) => ({ company: item.company ?? undefined, contact_id: item.contactId, name: item.name, why: item.reason ?? undefined })),
      intro_routes: (detail?.introRoutes ?? []).slice(0, 3).map((item) => ({ via: item.viaName, via_contact_id: item.viaContactId, why: item.why })),
      keywords: type.recognizeHints?.length ? type.recognizeHints : undefined,
      // v5b (base fix 2): how a person counts as talked to, and what to ask them
      count_rule: type.countRule || undefined,
      questions: type.questions?.length ? type.questions.slice(0, 3) : undefined,
      need: type.shortLabel,
      skipped: type.skipped ? true : undefined,
      step: type.stepKey ?? undefined,
      talked_count: detail?.metCount ?? talked.length,
      talked_to: talked.map((item) => ({ contact_id: item.contactId ?? undefined, name: item.name ?? undefined, on: item.at })),
      target: type.targetCount,
      who: type.roleSituation,
    });
  }
  const steps = (overview.content?.steps ?? []).map((step) => ({ done: Boolean(step.completedAt), done_when: step.doneCriteria, key: step.key, needs: (step.personTypeKeys ?? []).map((key) => labelOf.get(key) ?? key), title: step.title }));
  // v5b (base fix 2): the plan's event target and how many events count so far
  const target = overview.content?.event?.targetCount;
  const events = typeof target === "number" && target > 0 ? { events: { target, counted: overview.sinceConfirmed?.events ?? 0, recommended: (overview.recommendedEvents ?? []).slice(0, 3).map((event) => ({ starts: event.startsAt ?? undefined, title: event.title ?? undefined })) } } : {};
  return { ...(needs.length ? { needs } : {}), ...(steps.length ? { steps } : {}), ...events };
}

function access(turn: ToolTurn): ToolAccountAccess {
  const account = turn.deps.account;
  if (!account) throw new Error("SOURCE_UNAVAILABLE");
  return account;
}

export async function getMyProfile(turn: ToolTurn): Promise<Record<string, unknown>> {
  const profile = await access(turn).profile(turn.input.actorId, turn.input.locale);
  if (!profile) return { found: false, note: "The user has not filled in their own profile card in Orbit." };
  const { email: _email, phone: _phone, ...rest } = profile as Record<string, unknown> & { email?: unknown; phone?: unknown };
  return compact({ found: true, profile: rest });
}

export async function getAccount(turn: ToolTurn): Promise<Record<string, unknown>> {
  return compact(await access(turn).account(turn.input.actorId, turn.now));
}

export async function readInbox(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const inbox = await access(turn).inbox(turn.input.actorId, { limit: limitOf(args.limit, 20), locale: turn.input.locale });
  if (!inbox) return { available: false, note: "The inbox could not be read in this environment." };
  const items = bool(args.unread_only) ? inbox.items.filter((item) => !item.read) : inbox.items;
  turn.totals.push({ tool: "read_inbox", total: inbox.unreadCount });
  return compact({ items: items.map((item) => ({ ...item, time: localWhen(item.time, turn.timeZone) })), shown: items.length, unread_total: inbox.unreadCount });
}

export async function listPlans(turn: ToolTurn): Promise<Record<string, unknown>> {
  const plans = await access(turn).plans(turn.input.actorId);
  if (!plans) return { available: false, note: "Plans could not be read in this environment." };
  turn.totals.push({ tool: "list_plans", total: plans.length });
  // v5a: people on a plan's needs are named by ref (citable after the same ownership check); a contact the account may
  // not read now is left out
  const denied = new Set(turn.records ? deniedOf(turn.records) : []);
  const person = (item: Record<string, unknown>, idKey: string, refKey: string) => {
    const id = typeof item[idKey] === "string" ? (item[idKey] as string) : null;
    if (id && denied.has(id)) return null;
    const { [idKey]: _id, ...rest } = item;
    return { ...rest, ...(id ? { [refKey]: `contact:${id}` } : {}) };
  };
  const needsOf = (needs: unknown) => (Array.isArray(needs) ? (needs as Record<string, unknown>[]).map((need) => ({
    ...need,
    candidates: Array.isArray(need.candidates) ? (need.candidates as Record<string, unknown>[]).map((item) => person(item, "contact_id", "ref")).filter(Boolean) : undefined,
    intro_routes: Array.isArray(need.intro_routes) ? (need.intro_routes as Record<string, unknown>[]).map((item) => person(item, "via_contact_id", "via_ref")).filter(Boolean) : undefined,
    talked_to: Array.isArray(need.talked_to) ? (need.talked_to as Record<string, unknown>[]).map((item) => person(item, "contact_id", "ref")).filter(Boolean).map((item) => ({ ...item, on: localWhen((item as Record<string, unknown>).on, turn.timeZone, false) })) : undefined,
  })) : undefined);
  return compact({
    items: plans.map((plan) => ({ ...plan, last_opened: localWhen(plan.last_opened, turn.timeZone, false), needs: needsOf(plan.needs), recent_people: Array.isArray(plan.recent_people) ? (plan.recent_people as Record<string, unknown>[]).map((item) => ({ ...item, on: localWhen(item.on, turn.timeZone, false) })) : undefined })),
    note: "people_talked_to is the plan's count; recent_people names the people of its recent score entries (may be fewer than the count). needs (active plans): the kinds of people the plan needs — per need how many (target), who was already talked to (talked_to / talked_count), intro routes and suggested candidates; a need with talked_count below target is still missing people. steps: the plan's steps and which needs each covers. count_rule says when a person counts as talked to for that need (follow it when counting); questions are what to ask such a person. events: how many events the plan aims to attend (target) and how many count so far.",
    total: plans.length,
  });
}

export async function listCardScans(turn: ToolTurn): Promise<Record<string, unknown>> {
  const scans = await access(turn).cardScans(turn.input.actorId);
  if (!scans) return { available: false, note: "Business-card scans could not be read in this environment." };
  turn.totals.push({ tool: "list_card_scans", total: scans.waiting });
  for (const batch of scans.batches) if (typeof batch.cards === "number") turn.totals.push({ tool: "list_card_scans.batch", total: batch.cards });
  // v4a (P4): the other half of "unreviewed cards" — contacts already saved from a scan and not reviewed yet (a count)
  const saved = await savedNotReviewed(turn).catch(() => null);
  if (saved !== null) turn.totals.push({ tool: "list_card_scans.saved_not_reviewed", total: saved });
  return compact({
    ...scans,
    ...(saved !== null ? { saved_not_reviewed: saved } : {}),
    note: `A scan batch is not a contact list: its cards waiting for review are not contacts yet; ${saved !== null ? "saved_not_reviewed is how many contacts were already saved from a card scan and not reviewed yet (list_contacts source=business_card_ocr stage=captured lists them). When asked about unreviewed cards, give both numbers, apart (add them only with the breakdown)" : "contacts already saved from a scan are found with list_contacts source=business_card_ocr (stage captured = not reviewed yet)"}. cards_read is what each card says (contact methods are never shown).`,
  });
}

/** Contacts saved from a business-card scan that the user has not reviewed (source business_card_ocr, stage captured). */
async function savedNotReviewed(turn: ToolTurn): Promise<number> {
  const { records, scope } = requireRecords(turn);
  const store = records.contactQuery ?? createMemoryContactQuery(records.source);
  return store.count(scope, { asOf: turn.now, sources: ["business_card_ocr"], stages: ["captured"] }, deniedOf(records));
}

export async function listMemories(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const memory = turn.memory;
  if (!memory) return { available: false };
  // "all" names no task: every active entry (entries that apply everywhere are in every task's list anyway)
  const asked = str(args.applies_to);
  const task = asked && !["all", "any", "*"].includes(asked.trim().toLowerCase()) ? asked : undefined;
  const entries = memory.entries.filter((entry) => memoryInEffect(entry, turn) && (!task || entry.appliesTo.includes(task as never) || entry.appliesTo.includes("all")));
  turn.totals.push({ tool: "list_memories", total: entries.length });
  return compact({
    items: entries.map((entry) => ({ applies_to: entry.appliesTo, category: entry.category, content: entry.content, ref: `memory:${entry.memoryId}`, revision: entry.revision, valid_until: entry.validUntil })),
    settings: { learn_from_conversations: memory.settings.allowConversationLearning, use_saved_memory: memory.settings.enabled },
    total: entries.length,
  });
}

export async function listRules(turn: ToolTurn): Promise<Record<string, unknown>> {
  const rules = turn.deps.rules ? await turn.deps.rules.list(turn.input.actorId) : null;
  if (!rules) return { available: false };
  turn.totals.push({ tool: "list_rules", total: rules.length });
  return compact({ items: rules.map((rule) => ({ ref: `rule:${rule.automationId}`, schedule: rule.schedule, status: rule.status, title: rule.title, version: rule.version })), total: rules.length });
}
