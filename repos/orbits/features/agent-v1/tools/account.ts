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
      for (const plan of goals.slice(0, 5)) {
        // one after another: the plan reads share the account's connection
        const overview = await resolved.service.overview(plan.planId).catch(() => null);
        const awards = (overview as { recentAwards?: readonly { contactName: string | null; shortLabel: string; at: string }[] } | null)?.recentAwards ?? [];
        people.push(awards.filter((award) => award.contactName).map((award) => ({ as: award.shortLabel, name: award.contactName, on: award.at })));
      }
      return goals.map((plan, index) => ({ goal: plan.goal, kind: plan.goalKind, last_opened: plan.lastOpenedAt, people_talked_to: plan.talkedPeople, ...(people[index]?.length ? { recent_people: people[index] } : {}), progress_score_0_100: plan.total, status: plan.status }));
    },
    async profile(actorId, locale) {
      const { getSelfProfileForAi } = await import("../../profile/self-profile-reader");
      const result = await getSelfProfileForAi({ actorId, mode: live ? "live" : mode === "hybrid" ? "hybrid" : "mock" }, { locale: languageOf(locale) as never });
      if (result.status === "error") throw new Error("SOURCE_UNAVAILABLE");
      return result.status === "ok" ? (result.profile as unknown as Record<string, unknown>) : null;
    },
  };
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
  return compact({
    items: plans.map((plan) => ({ ...plan, last_opened: localWhen(plan.last_opened, turn.timeZone, false), recent_people: Array.isArray(plan.recent_people) ? (plan.recent_people as Record<string, unknown>[]).map((item) => ({ ...item, on: localWhen(item.on, turn.timeZone, false) })) : undefined })),
    note: "people_talked_to is the plan's count; recent_people names the people of its recent score entries (may be fewer than the count).",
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
