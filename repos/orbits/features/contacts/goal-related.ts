/**
 * Goal-related contacts share one read for the endpoint and list/summary filters.
 * Active v1/v2 plans use their explicit links. Without an active plan, match the
 * actor's structured profile goal/seeking against owned contact offers, without AI.
 */
import type { PlanSnapshot } from "../plans/contract";
import type { ContactGoalRelatedIdsDTO, ContactGoalRelatedLinkDTO } from "../../shared/contract/contact-goal-related";
import { boundedGoalRelatedIds, internalGoalRelatedIds } from "./card-service";
import { offerAnswersNeed } from "../events/event-operations/match-concepts";

export interface GoalFallbackProfile { relationshipGoal?: string; seeking?: readonly string[] }
export interface GoalFallbackCandidate { id: string; offering: readonly string[] }

export interface GoalRelatedSources {
  readProfile?(actorId: string): Promise<GoalFallbackProfile | null>;
  readCandidates?(actorId: string): Promise<readonly GoalFallbackCandidate[]>;
  readV1(actorId: string): Promise<PlanSnapshot | null>;
  readV2: (actorId: string) => Promise<Awaited<ReturnType<typeof import("../plans/v2/active-needs").readActiveV2Needs>>>;
}

const LABEL_MAX = 120;

export const defaultGoalRelatedSources: GoalRelatedSources = {
  async readProfile(actorId) {
    const { createProfileService } = await import("../profile/service-factory");
    const result = await createProfileService("live").getProfile({actorId});
    if (result.success === false) throw new Error("CONTACT_GOAL_PROFILE_UNAVAILABLE");
    return result.data.profile;
  },
  async readCandidates(actorId) {
    const { readGoalFallbackCandidates } = await import("./storage/goal-fallback-reader");
    return readGoalFallbackCandidates(actorId);
  },
  async readV1(actorId) {
    const { resolvePlanService } = await import("../plans/service-factory");
    const resolution = resolvePlanService({ actorId, mode: "live" });
    if (resolution.success === false) return null;
    try {
      return await resolution.service.getCurrent();
    } catch (error) {
      if ((error as { code?: unknown })?.code === "42P01") return null;
      throw error;
    }
  },
  async readV2(actorId) {
    const { readActiveV2Needs } = await import("../plans/v2/active-needs");
    return readActiveV2Needs(actorId, "live");
  },
};

/** Links from the merged snapshot: the first need (plan order) that links a contact names it; established anywhere = talked. */
export function goalRelatedLinks(snapshot: Pick<PlanSnapshot, "items"> | null): ContactGoalRelatedLinkDTO[] {
  if (!snapshot) return [];
  const byContact = new Map<string, ContactGoalRelatedLinkDTO>();
  for (const item of snapshot.items) {
    if (item.kind !== "network_need") continue;
    for (const link of item.contactLinks) {
      const existing = byContact.get(link.contactId);
      const talked = link.state === "established";
      if (existing) existing.talked ||= talked;
      else byContact.set(link.contactId, { contactId: link.contactId, label: [...(item.title ?? "")].slice(0, LABEL_MAX).join(""), talked });
    }
  }
  return [...byContact.values()];
}

/** R11a：goal-related 响应里附带的「要フォロー」id（同一请求，一条只读语句）。 */
export async function readConfiguredOpenFollowUpIds(actorId: string): Promise<string[]> {
  const { createConfiguredPostgresLiveRecordStore } = await import("../../shared/storage/configured-live-record-store");
  const { readOpenFollowUpContactIds } = await import("./storage/contact-list-postgres-reader");
  const runtime = createConfiguredPostgresLiveRecordStore();
  if (!runtime) return [];
  return (await readOpenFollowUpContactIds(runtime.client, { workspaceId: runtime.workspaceId, actorId })).ids;
}

export async function readContactGoalRelated(actorId: string, now: () => Date = () => new Date(), sources: GoalRelatedSources = defaultGoalRelatedSources, publicLimit = true): Promise<ContactGoalRelatedIdsDTO> {
  const { mergeActivePlanNeeds } = await import("../plans/v2/active-needs");
  const [v1, v2] = await Promise.all([sources.readV1(actorId), sources.readV2(actorId)]);
  const active = mergeActivePlanNeeds(v1?.plan.status === "active" ? v1 : null, v2);
  let basis: "plan" | "profile" | "none" = active ? "plan" : "none";
  let links = goalRelatedLinks(active);
  if (!active && sources.readProfile) {
    const profile = await sources.readProfile(actorId);
    const needs = [...new Set([...(profile?.seeking ?? []), profile?.relationshipGoal ?? ""].map(value => value.trim()).filter(Boolean))];
    if (needs.length) {
      basis = "profile";
      const candidates = await sources.readCandidates?.(actorId) ?? [];
      links = candidates.flatMap(candidate => {
        const label = needs.find(need => candidate.offering.some(offer => offerAnswersNeed(need, offer)));
        return label ? [{contactId: candidate.id, label: [...label].slice(0, LABEL_MAX).join(""), talked: false}] : [];
      });
    }
  }
  const allIds = links.map((link) => link.contactId);
  const bounded = publicLimit ? boundedGoalRelatedIds(allIds) : {ids: internalGoalRelatedIds(allIds), truncated: false};
  const byId = new Map(links.map((link) => [link.contactId, link]));
  return { basis, ids: bounded.ids, truncated: bounded.truncated, asOf: now().toISOString(), links: bounded.ids.map((id) => byId.get(id)!) };
}
