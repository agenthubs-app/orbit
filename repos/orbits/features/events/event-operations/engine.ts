import { Buffer } from "node:buffer";
import { ruleOwnValue } from "./match-rules";
import { createHash, randomUUID } from "node:crypto";

import {
  EventOperationsError,
  type EventOperationsAiProvider,
  type EventOperationsAiResult,
  type EventOperationsConfiguration,
  type EventOperationsCapturedSnapshot,
  type EventOperationsFailureCode,
  type EventOperationsGeneration,
  type EventOperationsGenerationTask,
  type EventOperationsGraphEdge,
  type EventOperationsGroupingFeature,
  type EventOperationsGroupingResult,
  type EventOperationsParticipant,
  type EventOperationsParticipantRecommendations,
  type EventOperationsProgress,
  type EventOperationsPublishedResult,
  type EventOperationsRecommendationTaskOutput,
  type EventOperationsRelationshipGraph,
  type EventOperationsTable,
  type EventOperationsTaskOutput,
} from "./contract";
import { buildDeterministicCandidates } from "./candidate-retrieval";
import { offerAnswersNeed, topicsShare } from "./match-concepts";
import { validateRecommendations } from "./recommendation-validation";
import type {
  EventOperationsRepository,
  EventOperationsTaskAttemptMeasurement,
} from "./repository";

export interface EventOperationsEngine {
  createGeneration(input: {
    actorId: string;
    capturedSnapshot: EventOperationsCapturedSnapshot;
    idempotencyKey?: string | null;
  }): Promise<EventOperationsGeneration>;
  getProgress(generationId: string): Promise<EventOperationsProgress>;
  publishGeneration(input: {
    actorId: string;
    generationId: string;
    /**
     * R17（host/DESIGN.md §2.4「人工调整层」）：发布前把产物与规则后处理 + 主催者的拖动合成一份（可选；不传 = 原样）。
     * 合成结果照样过 `validateGrouping`，之后的冻结、指纹、不可变约束不变。
     */
    composeGrouping?: (grouping: EventOperationsGroupingResult) => EventOperationsGroupingResult;
  }): Promise<EventOperationsPublishedResult>;
  retryGeneration(input: {
    actorId: string;
    generationId: string;
  }): Promise<EventOperationsGeneration>;
  runGeneration(input: {
    actorId: string;
    generationId: string;
    maxConcurrency?: number;
    signal?: AbortSignal;
    workerId: string;
  }): Promise<EventOperationsProgress>;
}

export interface EventOperationsEngineOptions {
  aiProvider: EventOperationsAiProvider;
  heartbeatMs?: number;
  leaseMs?: number;
  maxConcurrency?: number;
  monotonicNow?: () => number;
  now?: () => string;
  repository: EventOperationsRepository;
  token?: () => string;
}

const DEFAULT_LEASE_MS = 5 * 60 * 1_000;
const DEFAULT_MAX_CONCURRENCY = 4;

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => [key, stableValue(item)]),
  );
}

function hash(value: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(stableValue(value)))
    .digest("hex");
}

function safeSerializedBytes(value: unknown): number {
  try {
    const serialized = JSON.stringify(stableValue(value));
    return serialized === undefined ? 0 : Buffer.byteLength(serialized, "utf8");
  } catch {
    return 0;
  }
}

function normalizedParticipants(
  participants: readonly EventOperationsParticipant[],
): EventOperationsParticipant[] {
  const byId = new Map<string, EventOperationsParticipant>();
  for (const participant of participants) {
    const participantId = participant.participantId.trim();
    const actorId = participant.actorId.trim();
    if (!participantId || !actorId || byId.has(participantId)) {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_PARTICIPANT_NOT_FOUND",
        "Every generation participant must have unique participant and actor ids.",
      );
    }
    byId.set(participantId, {
      ...participant,
      actorId,
      participantId,
    });
  }
  return [...byId.values()].sort((left, right) =>
    left.participantId.localeCompare(right.participantId),
  );
}

function requireOrganizer(
  generation: EventOperationsGeneration,
  actorId: string,
): void {
  if (!actorId.trim() || generation.organizerActorId !== actorId.trim()) {
    throw new EventOperationsError(
      "EVENT_OPERATIONS_FORBIDDEN",
      "Only this event's organizer can operate recommendation generations.",
    );
  }
}

function failureCodeFor(
  result: Extract<EventOperationsAiResult<unknown>, { success: false }>,
): EventOperationsFailureCode {
  switch (result.error.code) {
    case "AI_UNAVAILABLE":
      return "EVENT_OPERATIONS_AI_UNAVAILABLE";
    case "AI_TIMEOUT":
      return "EVENT_OPERATIONS_AI_TIMEOUT";
    case "AI_JSON_INVALID":
      return "EVENT_OPERATIONS_AI_JSON_INVALID";
    case "AI_SCHEMA_INVALID":
      return "EVENT_OPERATIONS_AI_SCHEMA_INVALID";
    case "AI_REQUEST_FAILED":
    default:
      return "EVENT_OPERATIONS_SHARD_FAILED";
  }
}

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validateRound(input: {
  participants: readonly EventOperationsParticipant[];
  round: readonly EventOperationsTable[];
  tableSize: number;
}): void {
  const expected = new Set(
    input.participants.map((participant) => participant.participantId),
  );
  const assigned = new Set<string>();
  const tableNumbers = new Set<number>();

  for (const table of input.round) {
    if (
      !Number.isInteger(table.tableNumber) ||
      table.tableNumber < 1 ||
      tableNumbers.has(table.tableNumber) ||
      !nonEmpty(table.theme) ||
      !nonEmpty(table.rationale) ||
      table.members.length === 0 ||
      table.members.length > input.tableSize ||
      !table.memberPrompts ||
      typeof table.memberPrompts !== "object" ||
      Array.isArray(table.memberPrompts) ||
      !table.memberRationales ||
      typeof table.memberRationales !== "object" ||
      Array.isArray(table.memberRationales) ||
      !Array.isArray(table.icebreakers) ||
      table.icebreakers.length !== 3 ||
      !table.icebreakers.every(nonEmpty)
    ) {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_AI_SCHEMA_INVALID",
        "An AI table violated the event operations table schema.",
      );
    }
    tableNumbers.add(table.tableNumber);
    const seats = new Set<string>();
    const memberIds = new Set(
      table.members.map((member) => member.participantId),
    );
    const promptIds = Object.keys(table.memberPrompts);
    const rationaleIds = Object.keys(table.memberRationales);
    if (
      memberIds.size !== table.members.length ||
      promptIds.length !== memberIds.size ||
      promptIds.some((participantId) => !memberIds.has(participantId)) ||
      rationaleIds.length !== memberIds.size ||
      rationaleIds.some((participantId) => !memberIds.has(participantId))
    ) {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_AI_SCHEMA_INVALID",
        "Table member prompts and rationales must have exactly one key per assigned member.",
      );
    }

    for (const member of table.members) {
      const prompts = table.memberPrompts[member.participantId];
      const memberRationale = table.memberRationales[member.participantId];
      if (
        !expected.has(member.participantId) ||
        assigned.has(member.participantId) ||
        !nonEmpty(member.seat) ||
        seats.has(member.seat) ||
        !Array.isArray(prompts) ||
        prompts.length !== 2 ||
        !prompts.every(nonEmpty) ||
        !nonEmpty(memberRationale)
      ) {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_AI_SCHEMA_INVALID",
          "An AI table member, prompt, or member rationale violated the schema.",
        );
      }
      assigned.add(member.participantId);
      seats.add(member.seat);
    }
  }

  if (assigned.size !== expected.size) {
    throw new EventOperationsError(
      "EVENT_OPERATIONS_AI_SCHEMA_INVALID",
      "Every snapshot participant must be assigned exactly once in each round.",
    );
  }
}

/**
 * The highest share of round-two table pairs that may repeat a round-one tablemate. 34% is the target, but with
 * few tables it is unreachable (2 tables of 6: even a perfect 3+3 split repeats 6 of 15 pairs = 40%), which made
 * every 6–10 person event unpublishable. The bound is max(34%, the best share achievable for these table sizes
 * + 5 points): a grouping must be near-optimal for its configuration, never better than mathematics allows.
 */
export function maxRoundTwoRepeatRate(roundOneSizes: readonly number[], roundTwoSizes: readonly number[]): number {
  const pairs = (n: number) => (n * (n - 1)) / 2;
  const available = [...roundOneSizes];
  let repeated = 0;
  let total = 0;
  for (const size of roundTwoSizes) {
    total += pairs(size);
    // Spread this table's seats over the round-one tables as evenly as their remaining members allow.
    const take = available.map(() => 0);
    for (let seat = 0; seat < size; seat += 1) {
      let best = -1;
      for (let index = 0; index < available.length; index += 1) {
        if (take[index]! >= available[index]!) continue;
        if (best === -1 || take[index]! < take[best]!) best = index;
      }
      if (best === -1) break;
      take[best]! += 1;
    }
    take.forEach((count, index) => { repeated += pairs(count); available[index]! -= count; });
  }
  const achievable = total > 0 ? repeated / total : 0;
  return Math.max(0.34, achievable + 0.05);
}

function validateGrouping(input: {
  participants: readonly EventOperationsParticipant[];
  tableSize: number;
  value: EventOperationsGroupingResult;
}): EventOperationsGroupingResult {
  validateRound({
    participants: input.participants,
    round: input.value.roundOne,
    tableSize: input.tableSize,
  });
  validateRound({
    participants: input.participants,
    round: input.value.roundTwo,
    tableSize: input.tableSize,
  });
  if (input.value.roundOne.length > 1) {
    if (
      input.value.roundOne.some((table) => table.members.length < 2) ||
      input.value.roundTwo.some((table) => table.members.length < 2)
    ) {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_AI_SCHEMA_INVALID",
        "A multi-table round cannot contain a singleton table.",
      );
    }
    const roundOneTableByParticipant = new Map(
      input.value.roundOne.flatMap((table) =>
        table.members.map((member) => [
          member.participantId,
          table.tableNumber,
        ] as const),
      ),
    );
    let repeatedPairs = 0;
    let totalPairs = 0;
    for (const table of input.value.roundTwo) {
      const originCounts = new Map<number, number>();
      for (const member of table.members) {
        const origin = roundOneTableByParticipant.get(member.participantId)!;
        originCounts.set(origin, (originCounts.get(origin) ?? 0) + 1);
      }
      if (
        Math.max(...originCounts.values()) >
        Math.ceil(table.members.length / 2)
      ) {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_AI_SCHEMA_INVALID",
          "Round two over-concentrated members from one round-one table.",
        );
      }
      for (let left = 0; left < table.members.length; left += 1) {
        for (let right = left + 1; right < table.members.length; right += 1) {
          totalPairs += 1;
          if (
            roundOneTableByParticipant.get(
              table.members[left].participantId,
            ) ===
            roundOneTableByParticipant.get(
              table.members[right].participantId,
            )
          ) {
            repeatedPairs += 1;
          }
        }
      }
    }
    if (totalPairs > 0 && repeatedPairs / totalPairs > maxRoundTwoRepeatRate(input.value.roundOne.map((table) => table.members.length), input.value.roundTwo.map((table) => table.members.length))) {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_AI_SCHEMA_INVALID",
        "Round two repeated too many round-one peer pairs.",
      );
    }
  }
  return input.value;
}

function validateGroupingFeatures(input: {
  allowedTargetIdsBySource: ReadonlyMap<string, ReadonlySet<string>>;
  maxAffinityCount: number;
  participantIds: readonly string[];
  value: readonly EventOperationsGroupingFeature[];
}): readonly EventOperationsGroupingFeature[] {
  const expected = new Set(input.participantIds);
  const seen = new Set<string>();
  if (input.value.length !== expected.size) {
    throw new EventOperationsError(
      "EVENT_OPERATIONS_AI_SCHEMA_INVALID",
      "The grouping feature shard must return one row per source participant.",
    );
  }
  for (const feature of input.value) {
    const affinities = new Set(feature.affinityParticipantIds);
    if (
      !expected.has(feature.participantId) ||
      seen.has(feature.participantId) ||
      !nonEmpty(feature.primaryTopic) ||
      !nonEmpty(feature.secondaryTopic) ||
      !nonEmpty(feature.facilitationHint) ||
      feature.affinityParticipantIds.length > input.maxAffinityCount ||
      affinities.size !== feature.affinityParticipantIds.length ||
      feature.affinityParticipantIds.some(
        (participantId) =>
          participantId === feature.participantId ||
          !input.allowedTargetIdsBySource
            .get(feature.participantId)
            ?.has(participantId),
      )
    ) {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_AI_SCHEMA_INVALID",
        "A grouping feature row violated its bounded candidate schema.",
      );
    }
    seen.add(feature.participantId);
  }
  return input.value;
}

function balancedCapacities(participantCount: number, tableSize: number): number[] {
  const tableCount = Math.ceil(participantCount / tableSize);
  if (tableCount <= 1) return [participantCount];
  if (Math.floor(participantCount / tableCount) < 2) {
    throw new EventOperationsError(
      "EVENT_OPERATIONS_CONFIGURATION_INVALID",
      "This participant count and table size cannot avoid singleton tables.",
    );
  }
  const base = Math.floor(participantCount / tableCount);
  const remainder = participantCount % tableCount;
  return Array.from(
    { length: tableCount },
    (_, index) => base + (index < remainder ? 1 : 0),
  );
}

function signalTokens(values: readonly (string | null)[]): ReadonlySet<string> {
  return new Set(
    values
      .flatMap((value) =>
        (value ?? "")
          .normalize("NFKC")
          .toLocaleLowerCase("en")
          .split(/[^\p{L}\p{N}]+/u),
      )
      .filter((value) => value.length >= 2),
  );
}

function signalOverlap(
  left: ReadonlySet<string>,
  right: ReadonlySet<string>,
): number {
  let count = 0;
  for (const value of left) if (right.has(value)) count += 1;
  return count;
}

function deterministicAssignments(input: {
  features: readonly EventOperationsGroupingFeature[];
  participants: readonly EventOperationsParticipant[];
  recommendations?: readonly EventOperationsParticipantRecommendations[];
  tableSize: number;
}): readonly {
  participantIds: readonly string[];
  roundNumber: 1 | 2;
  tableNumber: number;
}[] {
  const participantById = new Map(
    input.participants.map((participant) => [
      participant.participantId,
      participant,
    ]),
  );
  const affinityByParticipant = new Map(
    input.features.map((feature) => [
      feature.participantId,
      new Set(feature.affinityParticipantIds),
    ]),
  );
  const needsByParticipant = new Map(
    input.participants.map((participant) => [
      participant.participantId,
      signalTokens(participant.needs),
    ]),
  );
  const offersByParticipant = new Map(
    input.participants.map((participant) => [
      participant.participantId,
      signalTokens(participant.offers),
    ]),
  );
  const companyFrequency = new Map<string, number>();
  for (const participant of input.participants) {
    const company = participant.company?.trim().toLocaleLowerCase("en");
    if (company) companyFrequency.set(company, (companyFrequency.get(company) ?? 0) + 1);
  }
  const capacities = balancedCapacities(
    input.participants.length,
    input.tableSize,
  );
  const companyLimit = (company: string): number =>
    Math.ceil((companyFrequency.get(company) ?? 1) / capacities.length);
  // Seating signals (2026-11-28): the same concept table the recommendations use (a need answered by the other's
  // offer, a shared topic), and the AI's own recommendations — a recommended pair is worth seating together.
  const recommended = new Set(
    (input.recommendations ?? []).flatMap((row) =>
      row.recommendations.map((item) => `${row.sourceParticipantId}\u0000${item.targetParticipantId}`),
    ),
  );
  const conceptCache = new Map<string, number>();
  const conceptFit = (left: EventOperationsParticipant, right: EventOperationsParticipant): number => {
    const key = left.participantId < right.participantId
      ? `${left.participantId}\u0000${right.participantId}`
      : `${right.participantId}\u0000${left.participantId}`;
    const cached = conceptCache.get(key);
    if (cached !== undefined) return cached;
    const answered = (from: EventOperationsParticipant, to: EventOperationsParticipant) =>
      Math.min(3, from.needs.reduce((count, need) => count + (to.offers.some((offer) => offerAnswersNeed(need, offer)) ? 1 : 0), 0));
    const shared = Math.min(2, left.topics.filter((topic) => right.topics.some((other) => topicsShare(topic, other))).length);
    const value = (answered(left, right) + answered(right, left)) * 8 + shared * 3
      + (recommended.has(`${left.participantId}\u0000${right.participantId}`) ? 15 : 0)
      + (recommended.has(`${right.participantId}\u0000${left.participantId}`) ? 15 : 0);
    conceptCache.set(key, value);
    return value;
  };
  const pairScore = (
    left: EventOperationsParticipant,
    right: EventOperationsParticipant,
    repeatedPairPenalty: number,
  ): number => {
    const affinity =
      (affinityByParticipant.get(left.participantId)?.has(right.participantId)
        ? 20
        : 0) +
      (affinityByParticipant.get(right.participantId)?.has(left.participantId)
        ? 20
        : 0);
    const complementarity =
      signalOverlap(
        needsByParticipant.get(left.participantId)!,
        offersByParticipant.get(right.participantId)!,
      ) +
      signalOverlap(
        needsByParticipant.get(right.participantId)!,
        offersByParticipant.get(left.participantId)!,
      );
    const sameCompany =
      left.company &&
      right.company &&
      left.company.trim().toLocaleLowerCase("en") ===
        right.company.trim().toLocaleLowerCase("en")
        ? 1
        : 0;
    // Word overlap stays as a small tie-breaker for free-text values outside the concept table.
    return affinity + conceptFit(left, right) + complementarity * 2 - sameCompany * 30 - repeatedPairPenalty;
  };
  // Table quality (2026-11-28): a table sparks when every member has someone there who answers what they came for.
  // gain = what a member gets from a tablemate (match-benefit.ts) plus the AI's own picks; the table value rewards each
  // member's best and second-best tablemate, so scarce people (the only investors) spread across tables instead of
  // gathering where the pair sum is highest.
  const gainCache = new Map<string, number>();
  const gain = (member: EventOperationsParticipant, mate: EventOperationsParticipant): number => {
    const key = `${member.participantId}\u0000${mate.participantId}`;
    let value = gainCache.get(key);
    if (value === undefined) {
      value = 0.5 * ruleOwnValue(member, mate).own
        + (recommended.has(key) ? 0.8 : 0)
        + (affinityByParticipant.get(member.participantId)?.has(mate.participantId) ? 0.3 : 0);
      gainCache.set(key, value);
    }
    return value;
  };
  const tableValue = (
    members: readonly EventOperationsParticipant[],
    metBefore: (left: string, right: string) => boolean,
    repeatedPairPenalty: number,
  ): number => {
    let value = 0;
    for (const member of members) {
      let best = 0;
      let second = 0;
      for (const mate of members) {
        if (mate === member) continue;
        const own = gain(member, mate) * (metBefore(member.participantId, mate.participantId) ? 0.2 : 1);
        if (own > best) [best, second] = [own, best];
        else if (own > second) second = own;
      }
      value += best * 10 + second * 4;
    }
    for (let left = 0; left < members.length; left += 1) {
      for (let right = left + 1; right < members.length; right += 1) {
        const repeated = metBefore(members[left]!.participantId, members[right]!.participantId);
        value += pairScore(members[left]!, members[right]!, repeated ? repeatedPairPenalty : 0) * 0.25;
      }
    }
    return value;
  };
  const companyAllowed = (members: readonly EventOperationsParticipant[]): boolean => {
    const counts = new Map<string, number>();
    for (const member of members) {
      const company = member.company?.trim().toLocaleLowerCase("en");
      if (!company) continue;
      const count = (counts.get(company) ?? 0) + 1;
      if (count > companyLimit(company)) return false;
      counts.set(company, count);
    }
    return true;
  };
  /** Swap members between tables while the total table value improves (first improvement, bounded passes). */
  const refine = (
    groups: EventOperationsParticipant[][],
    value: (members: readonly EventOperationsParticipant[]) => number,
    allowed: (members: readonly EventOperationsParticipant[]) => boolean,
    swapAllowed: (before: readonly (readonly EventOperationsParticipant[])[], after: readonly (readonly EventOperationsParticipant[])[]) => boolean = () => true,
  ) => {
    const values = groups.map(value);
    for (let pass = 0; pass < 12; pass += 1) {
      let improved = false;
      for (let a = 0; a < groups.length; a += 1) {
        for (let b = a + 1; b < groups.length; b += 1) {
          for (let i = 0; i < groups[a]!.length; i += 1) {
            for (let j = 0; j < groups[b]!.length; j += 1) {
              const left = [...groups[a]!];
              const right = [...groups[b]!];
              [left[i], right[j]] = [right[j]!, left[i]!];
              if (!allowed(left) || !allowed(right) || !swapAllowed([groups[a]!, groups[b]!], [left, right])) continue;
              const leftValue = value(left);
              const rightValue = value(right);
              if (leftValue + rightValue > values[a]! + values[b]! + 1e-6) {
                groups[a] = left;
                groups[b] = right;
                values[a] = leftValue;
                values[b] = rightValue;
                improved = true;
              }
            }
          }
        }
      }
      if (!improved) break;
    }
  };
  const ordered = [...input.participants].sort((left, right) => {
    const leftCompany = left.company?.trim().toLocaleLowerCase("en") ?? "";
    const rightCompany = right.company?.trim().toLocaleLowerCase("en") ?? "";
    return (
      (companyFrequency.get(rightCompany) ?? 0) -
        (companyFrequency.get(leftCompany) ?? 0) ||
      (affinityByParticipant.get(right.participantId)?.size ?? 0) -
        (affinityByParticipant.get(left.participantId)?.size ?? 0) ||
      left.participantId.localeCompare(right.participantId)
    );
  });
  const roundOneParticipants = capacities.map(
    () => [] as EventOperationsParticipant[],
  );
  for (const participant of ordered) {
    const company = participant.company?.trim().toLocaleLowerCase("en") ?? "";
    const available = roundOneParticipants
      .map((members, index) => ({ index, members }))
      .filter(({ index, members }) => members.length < capacities[index]!);
    const companySafe = company
      ? available.filter(
          ({ members }) =>
            members.filter(
              (member) =>
                member.company?.trim().toLocaleLowerCase("en") === company,
            ).length < companyLimit(company),
        )
      : available;
    const choices = companySafe.length > 0 ? companySafe : available;
    const selected = choices
      .map(({ index, members }) => ({
        index,
        score:
          members.reduce(
            (sum, member) => sum + pairScore(participant, member, 0),
            0,
          ) -
          (members.length / capacities[index]!) * 5,
      }))
      .sort(
        (left, right) => right.score - left.score || left.index - right.index,
      )[0]!;
    roundOneParticipants[selected.index]!.push(participant);
  }
  refine(roundOneParticipants, (members) => tableValue(members, () => false, 0), companyAllowed);
  const remixedOrder: EventOperationsParticipant[] = [];
  for (let seat = 0; seat < input.tableSize; seat += 1) {
    for (const table of roundOneParticipants) {
      const participant = table[seat];
      if (participant) remixedOrder.push(participant);
    }
  }
  const roundTwoParticipants: EventOperationsParticipant[][] = [];
  let offset = 0;
  for (const capacity of capacities) {
    roundTwoParticipants.push(remixedOrder.slice(offset, offset + capacity));
    offset += capacity;
  }
  const roundOneOrigin = new Map(
    roundOneParticipants.flatMap((members, tableIndex) =>
      members.map((member) => [member.participantId, tableIndex] as const),
    ),
  );
  const tableScore = (members: readonly EventOperationsParticipant[]): number => {
    let score = 0;
    for (let left = 0; left < members.length; left += 1) {
      for (let right = left + 1; right < members.length; right += 1) {
        const repeated =
          roundOneOrigin.get(members[left]!.participantId) ===
          roundOneOrigin.get(members[right]!.participantId);
        score += pairScore(members[left]!, members[right]!, repeated ? 40 : 0);
      }
    }
    return score;
  };
  const respectsOriginCap = (
    members: readonly EventOperationsParticipant[],
  ): boolean => {
    const counts = new Map<number, number>();
    for (const member of members) {
      const origin = roundOneOrigin.get(member.participantId)!;
      counts.set(origin, (counts.get(origin) ?? 0) + 1);
    }
    return Math.max(...counts.values()) <= Math.ceil(members.length / 2);
  };
  for (const participant of ordered) {
    const currentTableIndex = roundTwoParticipants.findIndex((members) =>
      members.some((member) => member.participantId === participant.participantId),
    );
    const affinityTargets = [...(affinityByParticipant.get(participant.participantId) ?? [])]
      .sort()
      .slice(0, 8);
    for (const targetId of affinityTargets) {
      const target = participantById.get(targetId);
      if (!target) continue;
      const targetTableIndex = roundTwoParticipants.findIndex((members) =>
        members.some((member) => member.participantId === targetId),
      );
      if (targetTableIndex < 0 || targetTableIndex === currentTableIndex) continue;
      const left = [...roundTwoParticipants[currentTableIndex]!];
      const right = [...roundTwoParticipants[targetTableIndex]!];
      const participantIndex = left.findIndex(
        (member) => member.participantId === participant.participantId,
      );
      const targetIndex = right.findIndex(
        (member) => member.participantId === targetId,
      );
      left[participantIndex] = target;
      right[targetIndex] = participant;
      if (!respectsOriginCap(left) || !respectsOriginCap(right)) continue;
      const before =
        tableScore(roundTwoParticipants[currentTableIndex]!) +
        tableScore(roundTwoParticipants[targetTableIndex]!);
      const after = tableScore(left) + tableScore(right);
      if (after > before) {
        roundTwoParticipants[currentTableIndex] = left;
        roundTwoParticipants[targetTableIndex] = right;
        break;
      }
    }
  }
  const metInRoundOne = (left: string, right: string) => roundOneOrigin.get(left) === roundOneOrigin.get(right);
  // Keep the remix's slack: a host may still move people in round one before publishing, and publish refuses a round
  // two that concentrates one round-one table (R17). The refinement never raises the largest same-origin group above
  // the remix's, nor the number of repeated pairs.
  const originCounts = (members: readonly EventOperationsParticipant[]) => {
    const counts = new Map<number, number>();
    for (const member of members) {
      const origin = roundOneOrigin.get(member.participantId)!;
      counts.set(origin, (counts.get(origin) ?? 0) + 1);
    }
    return [...counts.values()];
  };
  const remixMaxOrigin = Math.max(1, ...roundTwoParticipants.map((members) => Math.max(0, ...originCounts(members))));
  const repeatedPairs = (members: readonly EventOperationsParticipant[]) =>
    originCounts(members).reduce((sum, count) => sum + (count * (count - 1)) / 2, 0);
  // With no headroom anywhere (e.g. 2 tables of 4: every round-two table must be exactly 2 + 2), keep the remix: any
  // reshuffle there can turn a later host move into a publish refusal.
  // Make room first (2026-11-28): swap members between round-two tables until every table sits one seat below the
  // publish limit where the sizes allow it, never adding repeated pairs, so a host's round-one move cannot break publish.
  const slackLimit = (members: readonly EventOperationsParticipant[]) => Math.ceil(members.length / 2) - 1;
  const excess = (members: readonly EventOperationsParticipant[]) => Math.max(0, Math.max(0, ...originCounts(members)) - slackLimit(members));
  for (let pass = 0; pass < 64 && roundTwoParticipants.some((members) => excess(members) > 0); pass += 1) {
    let best: { i: number; j: number; a: number; b: number; gain: number } | null = null;
    for (let i = 0; i < roundTwoParticipants.length; i += 1) {
      if (excess(roundTwoParticipants[i]!) === 0) continue;
      for (let j = 0; j < roundTwoParticipants.length; j += 1) {
        if (i === j) continue;
        for (let a = 0; a < roundTwoParticipants[i]!.length; a += 1) {
          for (let b = 0; b < roundTwoParticipants[j]!.length; b += 1) {
            const left = [...roundTwoParticipants[i]!];
            const right = [...roundTwoParticipants[j]!];
            [left[a], right[b]] = [right[b]!, left[a]!];
            if (!companyAllowed(left) || !companyAllowed(right)) continue;
            const gain = excess(roundTwoParticipants[i]!) + excess(roundTwoParticipants[j]!) - excess(left) - excess(right);
            const pairsBefore = repeatedPairs(roundTwoParticipants[i]!) + repeatedPairs(roundTwoParticipants[j]!);
            if (gain > 0 && repeatedPairs(left) + repeatedPairs(right) <= pairsBefore && (!best || gain > best.gain)) best = { a, b, gain, i, j };
          }
        }
      }
    }
    if (!best) break;
    const left = [...roundTwoParticipants[best.i]!];
    const right = [...roundTwoParticipants[best.j]!];
    [left[best.a], right[best.b]] = [right[best.b]!, left[best.a]!];
    roundTwoParticipants[best.i] = left;
    roundTwoParticipants[best.j] = right;
  }
  const headroom = roundTwoParticipants.every((members) => Math.max(0, ...originCounts(members)) <= Math.ceil(members.length / 2) - 1);
  if (headroom) {
    refine(
      roundTwoParticipants,
      (members) => tableValue(members, metInRoundOne, 40),
      // One seat below the publish limit, so one host move cannot break publish.
      (members) => companyAllowed(members) && Math.max(0, ...originCounts(members)) <= Math.min(remixMaxOrigin, Math.ceil(members.length / 2) - 1),
      (before, after) => after.reduce((sum, members) => sum + repeatedPairs(members), 0) <= before.reduce((sum, members) => sum + repeatedPairs(members), 0),
    );
  }
  const assignments = (
    groups: readonly (readonly EventOperationsParticipant[])[],
    roundNumber: 1 | 2,
  ) =>
    groups.map((members, tableIndex) => ({
      participantIds: members.map((member) => member.participantId),
      roundNumber,
      tableNumber: tableIndex + 1,
    }));
  return [
    ...assignments(roundOneParticipants, 1),
    ...assignments(roundTwoParticipants, 2),
  ];
}

/**
 * After a host's round-one moves (2026-11-28): if round two now seats more than half of a table from one round-one
 * table, swap the fewest people between round-two tables to bring every table back within the limit. Seats stay;
 * each person's own prompts and rationale (all languages) move with them. A grouping already within limits is unchanged.
 */
function rebalanceRoundTwo(grouping: EventOperationsGroupingResult): EventOperationsGroupingResult {
  const origin = new Map(grouping.roundOne.flatMap((table) => table.members.map((member) => [member.participantId, table.tableNumber] as const)));
  const ids = grouping.roundTwo.map((table) => table.members.map((member) => member.participantId));
  const excess = (members: readonly string[]) => {
    const counts = new Map<number, number>();
    for (const id of members) counts.set(origin.get(id) ?? -1, (counts.get(origin.get(id) ?? -1) ?? 0) + 1);
    return Math.max(0, Math.max(0, ...counts.values()) - Math.ceil(members.length / 2));
  };
  if (ids.every((members) => excess(members) === 0)) return grouping;
  const moves: { from: number; to: number; id: string }[] = [];
  for (let pass = 0; pass < 64 && ids.some((members) => excess(members) > 0); pass += 1) {
    let best: { i: number; j: number; a: number; b: number; gain: number } | null = null;
    for (let i = 0; i < ids.length; i += 1) {
      if (excess(ids[i]!) === 0) continue;
      for (let j = 0; j < ids.length; j += 1) {
        if (i === j) continue;
        for (let a = 0; a < ids[i]!.length; a += 1) {
          for (let b = 0; b < ids[j]!.length; b += 1) {
            const left = [...ids[i]!];
            const right = [...ids[j]!];
            [left[a], right[b]] = [right[b]!, left[a]!];
            const gain = excess(ids[i]!) + excess(ids[j]!) - excess(left) - excess(right);
            if (gain > 0 && (!best || gain > best.gain)) best = { a, b, gain, i, j };
          }
        }
      }
    }
    if (!best) break;
    const x = ids[best.i]![best.a]!;
    const y = ids[best.j]![best.b]!;
    ids[best.i]![best.a] = y;
    ids[best.j]![best.b] = x;
    moves.push({ from: best.i, id: x, to: best.j }, { from: best.j, id: y, to: best.i });
  }
  if (!moves.length) return grouping;
  const tables = grouping.roundTwo.map((table) => ({
    ...table,
    i18n: table.i18n ? Object.fromEntries(Object.entries(table.i18n).map(([lang, text]) => [lang, { ...text, memberPrompts: { ...text.memberPrompts }, memberRationales: { ...text.memberRationales } }])) as typeof table.i18n : undefined,
    memberPrompts: { ...table.memberPrompts },
    memberRationales: { ...table.memberRationales },
  }));
  for (const { from, to, id } of moves) {
    const source = tables[from]!;
    const target = tables[to]!;
    if (source.memberPrompts[id]) { (target.memberPrompts as Record<string, readonly [string, string]>)[id] = source.memberPrompts[id]!; delete (source.memberPrompts as Record<string, unknown>)[id]; }
    if (source.memberRationales[id]) { (target.memberRationales as Record<string, string>)[id] = source.memberRationales[id]!; delete (source.memberRationales as Record<string, unknown>)[id]; }
    for (const lang of Object.keys(source.i18n ?? {}) as (keyof NonNullable<typeof source.i18n>)[]) {
      const from18 = source.i18n![lang] as { memberPrompts: Record<string, unknown>; memberRationales: Record<string, unknown> };
      const to18 = target.i18n?.[lang] as { memberPrompts: Record<string, unknown>; memberRationales: Record<string, unknown> } | undefined;
      if (!to18) continue;
      if (id in from18.memberPrompts) { to18.memberPrompts[id] = from18.memberPrompts[id]; delete from18.memberPrompts[id]; }
      if (id in from18.memberRationales) { to18.memberRationales[id] = from18.memberRationales[id]; delete from18.memberRationales[id]; }
    }
  }
  return {
    ...grouping,
    roundTwo: tables.map((table, index) => {
      const { i18n, ...rest } = table;
      return { ...rest, ...(i18n ? { i18n } : {}), members: table.members.map((member, seatIndex) => ({ ...member, participantId: ids[index]![seatIndex]! })) };
    }),
  };
}

function graphFor(input: {
  grouping: EventOperationsGroupingResult;
  participants: readonly EventOperationsParticipant[];
  recommendations: readonly EventOperationsParticipantRecommendations[];
}): EventOperationsRelationshipGraph {
  const edges = new Map<string, EventOperationsGraphEdge>();

  for (const row of input.recommendations) {
    for (const recommendation of row.recommendations) {
      const edgeKey = `recommendation:${row.sourceParticipantId}:${recommendation.targetParticipantId}`;
      edges.set(edgeKey, {
        fromParticipantId: row.sourceParticipantId,
        id: `event-operations-edge:recommendation:${hash(edgeKey).slice(0, 20)}`,
        kind: "recommendation",
        label: `AI recommendation #${recommendation.rank} · ${recommendation.score}`,
        toParticipantId: recommendation.targetParticipantId,
      });
    }
  }

  const addTableEdges = (
    round: readonly EventOperationsTable[],
    kind: "round_one_table" | "round_two_topic",
  ) => {
    for (const table of round) {
      for (let left = 0; left < table.members.length; left += 1) {
        for (let right = left + 1; right < table.members.length; right += 1) {
          const leftParticipantId = table.members[left].participantId;
          const rightParticipantId = table.members[right].participantId;
          for (const [fromParticipantId, toParticipantId] of [
            [leftParticipantId, rightParticipantId],
            [rightParticipantId, leftParticipantId],
          ] as const) {
            const edgeKey = `${kind}:${fromParticipantId}:${toParticipantId}`;
            edges.set(edgeKey, {
              fromParticipantId,
              id: `event-operations-edge:${kind}:${hash(edgeKey).slice(0, 20)}`,
              kind,
              label: `${table.theme} · table ${table.tableNumber}`,
              toParticipantId,
            });
          }
        }
      }
    }
  };

  addTableEdges(input.grouping.roundOne, "round_one_table");
  addTableEdges(input.grouping.roundTwo, "round_two_topic");

  return {
    edges: [...edges.values()],
    nodes: input.participants.map((participant) => ({
      company: participant.company,
      displayName: participant.displayName,
      participantId: participant.participantId,
    })),
  };
}

function progressFor(
  generation: EventOperationsGeneration,
  tasks: readonly EventOperationsGenerationTask[],
  claimedTasks = 0,
): EventOperationsProgress {
  const completedTasks = tasks.filter((task) => task.status === "completed").length;
  const failedTasks = tasks.filter((task) => task.status === "failed").length;
  const runningTasks = tasks.filter((task) => task.status === "running").length;
  const queuedTasks = tasks.length - completedTasks - failedTasks - runningTasks;
  return {
    claimedTasks,
    completedTasks,
    failedTasks,
    generationId: generation.generationId,
    percent: tasks.length === 0 ? 0 : Math.round((completedTasks / tasks.length) * 100),
    queuedTasks,
    runningTasks,
    status: generation.status,
    totalTasks: tasks.length,
  };
}

export function createEventOperationsEngine({
  aiProvider,
  heartbeatMs: requestedHeartbeatMs,
  leaseMs = DEFAULT_LEASE_MS,
  maxConcurrency = DEFAULT_MAX_CONCURRENCY,
  monotonicNow = () => globalThis.performance.now(),
  now = () => new Date().toISOString(),
  repository,
  token = randomUUID,
}: EventOperationsEngineOptions): EventOperationsEngine {
  const aiRequestFingerprint =
    aiProvider.requestFingerprint ?? "event-operations-ai-provider:unspecified";
  const aiRequestHash = (request: unknown) =>
    hash({ aiRequestFingerprint, request });
  const heartbeatMs = Math.max(
    25,
    Math.min(
      Math.floor(leaseMs / 3),
      Math.floor(requestedHeartbeatMs ?? leaseMs / 3),
    ),
  );
  async function requireGeneration(
    generationId: string,
  ): Promise<EventOperationsGeneration> {
    const generation = await repository.getGeneration(generationId);
    if (!generation) {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_GENERATION_NOT_FOUND",
        "The event operations generation does not exist.",
      );
    }
    return generation;
  }

  async function configurationFor(
    generation: EventOperationsGeneration,
  ): Promise<EventOperationsConfiguration> {
    const configuration = await repository.getGenerationConfiguration(
      generation.generationId,
    );
    if (!configuration) {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_NOT_CONFIGURED",
        "Event operations must be configured before running AI.",
      );
    }
    return configuration;
  }

  async function executeTask(input: {
    configuration: EventOperationsConfiguration;
    generation: EventOperationsGeneration;
    task: EventOperationsGenerationTask;
  }): Promise<void> {
    const claimed = input.task;
    if (!claimed.leaseToken || claimed.status !== "running") {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_LEASE_LOST",
        "The repository returned an invalid task lease.",
      );
    }

    const measurement: EventOperationsTaskAttemptMeasurement = {
      domainValidationDurationMs: 0,
      model: null,
      provider: null,
      providerAdapterDurationMs: 0,
      requestBytes: 0,
      responseMetadata: null,
      responseBytes: 0,
    };
    const elapsed = (startedAt: number) =>
      Math.max(0, monotonicNow() - startedAt);

    async function measureProvider<T>(
      request: unknown,
      operation: () => Promise<EventOperationsAiResult<T>>,
    ): Promise<EventOperationsAiResult<T>> {
      measurement.requestBytes += safeSerializedBytes(request);
      const startedAt = monotonicNow();
      try {
        const result = await operation();
        const responseMetadata = result.responseMetadata;
        if (responseMetadata) {
          measurement.responseBytes = responseMetadata.providerResponseBytes;
          measurement.responseMetadata = responseMetadata;
        }
        if (result.success) {
          measurement.provider = result.provider;
          measurement.model = result.model;
        }
        return result;
      } finally {
        measurement.providerAdapterDurationMs += elapsed(startedAt);
      }
    }

    function measureValidation<T>(operation: () => T): T {
      const startedAt = monotonicNow();
      try {
        return operation();
      } finally {
        measurement.domainValidationDurationMs += elapsed(startedAt);
      }
    }

    async function fail(
      code: EventOperationsFailureCode,
      message: string,
      providerRetryable?: boolean,
    ): Promise<void> {
      await repository.failTask({
        code,
        failedAt: now(),
        leaseEpoch: claimed.leaseEpoch,
        leaseToken: claimed.leaseToken!,
        message,
        retryable: providerRetryable ?? (
          code !== "EVENT_OPERATIONS_CONFIGURATION_INVALID" &&
          code !== "EVENT_OPERATIONS_GENERATION_NOT_READY" &&
          code !== "EVENT_OPERATIONS_PARTICIPANT_NOT_FOUND" &&
          code !== "EVENT_OPERATIONS_AI_JSON_INVALID" &&
          code !== "EVENT_OPERATIONS_AI_SCHEMA_INVALID"),
        taskId: claimed.taskId,
        telemetry: { ...measurement },
      });
    }

    async function complete(
      completion: Omit<
        Parameters<EventOperationsRepository["completeTask"]>[0],
        "telemetry"
      >,
    ): Promise<void> {
      if (
        !(
          await repository.completeTask({
            ...completion,
            telemetry: {
              ...measurement,
              model: measurement.model ?? completion.artifact.model,
              provider: measurement.provider ?? completion.artifact.provider,
              responseBytes:
                measurement.responseBytes || safeSerializedBytes(completion.output),
            },
          })
        )
      ) {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_LEASE_LOST",
          "The task lease was lost before the AI artifact could be persisted.",
        );
      }
    }

    if (input.generation.aiRequestFingerprint !== aiRequestFingerprint) {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_CONFIGURATION_INVALID",
        "The repository returned a task for a different AI request fingerprint.",
      );
    }

    try {
      const participantById = new Map(
        input.generation.snapshot.participants.map((participant) => [
          participant.participantId,
          participant,
        ]),
      );
      const candidateRecords =
        claimed.kind === "grouping_reduce"
          ? []
          : await repository.listCandidates(
              input.generation.generationId,
              claimed.participantIds,
            );
      const candidatesBySource = new Map<string, EventOperationsParticipant[]>();
      const allowedTargetIdsBySource = new Map<string, Set<string>>();
      for (const sourceParticipantId of claimed.participantIds) {
        const sourceCandidates = candidateRecords
          .filter((candidate) => candidate.sourceParticipantId === sourceParticipantId)
          // Best first (2026-11-28): the provider offers the model only the top real matches.
          .sort((left, right) => left.retrievalRank - right.retrievalRank);
        candidatesBySource.set(
          sourceParticipantId,
          sourceCandidates.flatMap((candidate) => {
            const participant = participantById.get(
              candidate.targetParticipantId,
            );
            return participant ? [participant] : [];
          }),
        );
        allowedTargetIdsBySource.set(
          sourceParticipantId,
          new Set(
            sourceCandidates.map(
              (candidate) => candidate.targetParticipantId,
            ),
          ),
        );
      }

      if (claimed.kind === "recommendation_shard") {
        const request = {
          eventId: input.generation.eventId,
          recommendationCount: input.configuration.recommendationCount,
          sources: claimed.participantIds.map((participantId) => ({
            candidateParticipants: candidatesBySource.get(participantId) ?? [],
            sourceParticipant: participantById.get(participantId)!,
          })),
        };
        const result = await measureProvider(request, () =>
          aiProvider.generateRecommendations(request),
        );
        if (result.success === false) {
          await fail(failureCodeFor(result), result.error.message, result.retryable);
          return;
        }
        const recommendations = measureValidation(() =>
          validateRecommendations({
            allowedTargetIdsBySource,
            participantIds: claimed.participantIds,
            recommendationCount: input.configuration.recommendationCount,
            snapshotParticipants: input.generation.snapshot.participants,
            value: result.data,
          }),
        );
        const output: EventOperationsTaskOutput = {
          kind: "recommendation_shard",
          recommendations,
        };
        await complete({
          artifact: {
            evidenceMetadata: {
              aiRequestFingerprint,
              participantIds: [...claimed.participantIds],
              snapshotHash: input.generation.snapshot.hash,
            },
            kind: "recommendation_shard",
            model: result.model,
            provider: result.provider,
            requestHash: aiRequestHash(request),
            responseHash: hash(output),
            schemaVersion: 1,
          },
          completedAt: now(),
          leaseEpoch: claimed.leaseEpoch,
          leaseToken: claimed.leaseToken,
          output,
          taskId: claimed.taskId,
        });
        return;
      }

      const dependencyTasks = await repository.listTasks(
        input.generation.generationId,
      );
      const recommendations = dependencyTasks.flatMap((task) =>
        task.output?.kind === "recommendation_shard"
          ? task.output.recommendations
          : [],
      );
      const groupingFeatures = dependencyTasks.flatMap((task) =>
        task.output?.kind === "grouping_feature_shard"
          ? task.output.features
          : [],
      );

      if (claimed.kind === "grouping_feature_shard") {
        const maxAffinityCount = Math.min(
          4,
          Math.max(1, input.configuration.recommendationCount),
        );
        const request = {
          eventId: input.generation.eventId,
          maxAffinityCount,
          sources: claimed.participantIds.map((participantId) => {
            const recommendation = recommendations.find(
              (row) => row.sourceParticipantId === participantId,
            );
            if (!recommendation) {
              throw new EventOperationsError(
                "EVENT_OPERATIONS_GENERATION_NOT_READY",
                "A grouping feature task is missing its recommendation dependency.",
              );
            }
            return {
              candidateParticipants:
                candidatesBySource.get(participantId) ?? [],
              recommendations: recommendation,
              sourceParticipant: participantById.get(participantId)!,
            };
          }),
        };
        const result = await measureProvider(request, () =>
          aiProvider.generateGroupingFeatures(request),
        );
        if (result.success === false) {
          await fail(failureCodeFor(result), result.error.message, result.retryable);
          return;
        }
        const features = measureValidation(() =>
          validateGroupingFeatures({
            allowedTargetIdsBySource,
            maxAffinityCount,
            participantIds: claimed.participantIds,
            value: result.data,
          }),
        );
        const output: EventOperationsTaskOutput = {
          features,
          kind: "grouping_feature_shard",
        };
        await complete({
          artifact: {
            evidenceMetadata: {
              aiRequestFingerprint,
              participantIds: [...claimed.participantIds],
              snapshotHash: input.generation.snapshot.hash,
            },
            kind: "grouping_feature_shard",
            model: result.model,
            provider: result.provider,
            requestHash: aiRequestHash(request),
            responseHash: hash(output),
            schemaVersion: 1,
          },
          completedAt: now(),
          leaseEpoch: claimed.leaseEpoch,
          leaseToken: claimed.leaseToken,
          output,
          taskId: claimed.taskId,
        });
        return;
      }

      if (claimed.kind === "grouping_reduce") {
        if (groupingFeatures.length !== input.generation.snapshot.participants.length) {
          throw new EventOperationsError(
            "EVENT_OPERATIONS_GENERATION_NOT_READY",
            "The grouping reducer requires one validated feature per participant.",
          );
        }
        const reducerRequest = {
          features: groupingFeatures,
          tableSize: input.configuration.tableSize,
        };
        measurement.requestBytes += safeSerializedBytes(reducerRequest);
        const assignments = measureValidation(() =>
          deterministicAssignments({
            features: groupingFeatures,
            participants: input.generation.snapshot.participants,
            recommendations,
            tableSize: input.configuration.tableSize,
          }),
        );
        const output: EventOperationsTaskOutput = {
          assignments,
          kind: "grouping_reduce",
        };
        await complete({
          artifact: {
            evidenceMetadata: {
              aiRequestFingerprint,
              dependencyTaskIds: [...claimed.dependsOnTaskIds],
              snapshotHash: input.generation.snapshot.hash,
            },
            kind: "grouping_reduce",
            model: "grouping-assignment-v1",
            provider: "orbit-hard-constraint-reducer",
            requestHash: aiRequestHash(reducerRequest),
            responseHash: hash(output),
            schemaVersion: 1,
          },
          completedAt: now(),
          leaseEpoch: claimed.leaseEpoch,
          leaseToken: claimed.leaseToken,
          output,
          taskId: claimed.taskId,
        });
        return;
      }

      const reducer = dependencyTasks.find(
        (task) => task.output?.kind === "grouping_reduce",
      )?.output;
      if (!reducer || reducer.kind !== "grouping_reduce") {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_GENERATION_NOT_READY",
          "Table content requires a completed grouping assignment.",
        );
      }
      const partition = /:table-content:r([12]):(\d+)$/u.exec(claimed.taskId);
      if (!partition) {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_CONFIGURATION_INVALID",
          "The table content task id has no round/table partition.",
        );
      }
      const roundNumber = Number(partition[1]) as 1 | 2;
      const tableNumber = Number(partition[2]);
      const assignment = reducer.assignments.find(
        (value) =>
          value.roundNumber === roundNumber &&
          value.tableNumber === tableNumber,
      );
      if (!assignment) {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_GENERATION_NOT_READY",
          "The reducer produced no assignment for this table content task.",
        );
      }
      const members = assignment.participantIds.map(
        (participantId) => participantById.get(participantId)!,
      );
      const memberIds = new Set(assignment.participantIds);
      const request = {
        eventId: input.generation.eventId,
        features: groupingFeatures.filter((feature) =>
          memberIds.has(feature.participantId),
        ),
        members,
        roundNumber,
        tableNumber,
      };
      const result = await measureProvider(request, () =>
        aiProvider.generateTableContent(request),
      );
      if (result.success === false) {
        await fail(failureCodeFor(result), result.error.message, result.retryable);
        return;
      }
      measureValidation(() => {
        if (result.data.tableNumber !== tableNumber) {
          throw new EventOperationsError(
            "EVENT_OPERATIONS_AI_SCHEMA_INVALID",
            "The table content response changed its assigned table number.",
          );
        }
        validateRound({
          participants: members,
          round: [result.data],
          tableSize: input.configuration.tableSize,
        });
      });
      const output: EventOperationsTaskOutput = {
        kind: "table_content_shard",
        roundNumber,
        table: result.data,
      };
      await complete({
        artifact: {
          evidenceMetadata: {
            aiRequestFingerprint,
            participantIds: [...assignment.participantIds],
            roundNumber,
            snapshotHash: input.generation.snapshot.hash,
            tableNumber,
          },
          kind: "table_content_shard",
          model: result.model,
          provider: result.provider,
          requestHash: aiRequestHash(request),
          responseHash: hash(output),
          schemaVersion: 2,
        },
        completedAt: now(),
        leaseEpoch: claimed.leaseEpoch,
        leaseToken: claimed.leaseToken,
        output,
        taskId: claimed.taskId,
      });
    } catch (error) {
      const eventError =
        error instanceof EventOperationsError
          ? error
          : new EventOperationsError(
              "EVENT_OPERATIONS_SHARD_FAILED",
              error instanceof Error ? error.message : "The AI task failed.",
            );
      if (eventError.code === "EVENT_OPERATIONS_LEASE_LOST") return;
      // 2026-11-22 review: a model output the engine's own validation rejects (wrong table number, duplicate
      // seat, bad grouping) is a content error of this attempt — retry it within the attempt limit, like the
      // provider's own schema failures. Configuration and readiness errors stay terminal.
      await fail(eventError.code, eventError.message, eventError.code === "EVENT_OPERATIONS_AI_SCHEMA_INVALID" ? true : undefined);
    }
  }

  async function executeTaskWithHeartbeat(input: {
    configuration: EventOperationsConfiguration;
    generation: EventOperationsGeneration;
    task: EventOperationsGenerationTask;
  }): Promise<void> {
    const task = input.task;
    if (!task.leaseToken || !task.workerId || task.status !== "running") {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_LEASE_LOST",
        "The repository returned an invalid task lease for heartbeat.",
      );
    }

    let finished = false;
    let heartbeatFailure: unknown = null;
    let pendingHeartbeat = Promise.resolve();
    const timer = setInterval(() => {
      pendingHeartbeat = pendingHeartbeat.then(async () => {
        if (finished || heartbeatFailure) return;
        const heartbeatAt = now();
        try {
          const retained = await repository.heartbeatTask({
            heartbeatAt,
            leaseEpoch: task.leaseEpoch,
            leaseMs,
            leaseToken: task.leaseToken!,
            taskId: task.taskId,
            workerId: task.workerId!,
          });
          if (!retained && !finished) {
            heartbeatFailure = new EventOperationsError(
              "EVENT_OPERATIONS_LEASE_LOST",
              "The task lease heartbeat was rejected by its fencing token.",
            );
          }
        } catch (error) {
          if (!finished) heartbeatFailure = error;
        }
      });
    }, heartbeatMs);
    timer.unref?.();

    try {
      await executeTask(input);
      finished = true;
      await pendingHeartbeat;
    } finally {
      finished = true;
      clearInterval(timer);
      await pendingHeartbeat;
    }
  }

  return {
    async createGeneration({
      actorId,
      capturedSnapshot,
      idempotencyKey,
    }) {
      const configuration = capturedSnapshot.configuration;
      if (hash(configuration) !== capturedSnapshot.configurationHash) {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_CONFIGURATION_INVALID",
          "The captured event configuration hash is invalid.",
        );
      }
      if (!actorId.trim()) {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_FORBIDDEN",
          "An authenticated event operator is required to create an AI generation.",
        );
      }
      const normalized = normalizedParticipants(
        capturedSnapshot.snapshot.participants,
      );
      const timestamp = capturedSnapshot.snapshot.capturedAt;
      if (normalized.length === 0) {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_PARTICIPANT_NOT_FOUND",
          "A generation requires at least one registered participant.",
        );
      }
      const snapshotHash = hash(normalized);
      if (snapshotHash !== capturedSnapshot.snapshot.hash) {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_CONFIGURATION_INVALID",
          "The captured participant snapshot hash is invalid.",
        );
      }
      const resolvedIdempotencyKey =
        idempotencyKey?.trim() ||
        hash({
          configuration: {
            recommendationCount: configuration.recommendationCount,
            shardSize: configuration.shardSize,
            tableSize: configuration.tableSize,
          },
          aiRequestFingerprint,
          eventId: configuration.eventId,
          snapshotHash,
        });
      const generationId = `event-operations-generation:${hash({
        eventId: configuration.eventId,
        idempotencyKey: resolvedIdempotencyKey,
      }).slice(0, 32)}`;
      const shardSize = Math.max(1, Math.floor(Math.min(configuration.shardSize, aiProvider.maxRecommendationShardSize ?? Number.POSITIVE_INFINITY)));
      const shardTaskIds = Array.from(
        { length: Math.ceil(normalized.length / shardSize) },
        (_, shardIndex) => `${generationId}:recommendations:${shardIndex}`,
      );
      const featureTaskIds = shardTaskIds.map(
        (_, shardIndex) => `${generationId}:grouping-features:${shardIndex}`,
      );
      const reducerTaskId = `${generationId}:grouping-reduce`;
      const tableCount = Math.ceil(normalized.length / configuration.tableSize);
      const tableContentTaskIds = ([1, 2] as const).flatMap((roundNumber) =>
        Array.from(
          { length: tableCount },
          (_, tableIndex) =>
            `${generationId}:table-content:r${roundNumber}:${tableIndex + 1}`,
        ),
      );
      const expectedTaskCount =
        shardTaskIds.length +
        featureTaskIds.length +
        1 +
        tableContentTaskIds.length;
      const generation: EventOperationsGeneration = {
        aiRequestFingerprint,
        completedAt: null,
        createdAt: timestamp,
        errorCode: null,
        errorMessage: null,
        eventId: configuration.eventId,
        expectedTaskCount,
        generationId,
        idempotencyKey: resolvedIdempotencyKey,
        organizerActorId: configuration.organizerActorId.trim(),
        publishedAt: null,
        snapshot: {
          capturedAt: capturedSnapshot.snapshot.capturedAt,
          hash: snapshotHash,
          participants: normalized,
        },
        status: "queued",
        updatedAt: timestamp,
      };
      const tasks: EventOperationsGenerationTask[] = shardTaskIds.map(
        (taskId, shardIndex) => {
          const index = shardIndex * shardSize;
          return {
          attemptLimit: Math.max(1, configuration.maxAttemptsPerTask),
          attempts: 0,
          completedAt: null,
          createdAt: timestamp,
          dependsOnTaskIds: [],
          errorCode: null,
          errorMessage: null,
          eventId: configuration.eventId,
          generationId,
          kind: "recommendation_shard",
          leaseEpoch: 0,
          leaseExpiresAt: null,
          leaseToken: null,
          output: null,
          participantIds: normalized
            .slice(index, index + shardSize)
            .map((participant) => participant.participantId),
          retryRound: 0,
          status: "queued",
          taskId,
          updatedAt: timestamp,
          workerId: null,
          };
        },
      );
      tasks.push(
        ...featureTaskIds.map((taskId, shardIndex) => {
          const index = shardIndex * shardSize;
          return {
            attemptLimit: Math.max(1, configuration.maxAttemptsPerTask),
            attempts: 0,
            completedAt: null,
            createdAt: timestamp,
            dependsOnTaskIds: [shardTaskIds[shardIndex]!],
            errorCode: null,
            errorMessage: null,
            eventId: configuration.eventId,
            generationId,
            kind: "grouping_feature_shard" as const,
            leaseEpoch: 0,
            leaseExpiresAt: null,
            leaseToken: null,
            output: null,
            participantIds: normalized
              .slice(index, index + shardSize)
              .map((participant) => participant.participantId),
            retryRound: 0,
            status: "queued" as const,
            taskId,
            updatedAt: timestamp,
            workerId: null,
          };
        }),
      );
      tasks.push({
        attemptLimit: Math.max(1, configuration.maxAttemptsPerTask),
        attempts: 0,
        completedAt: null,
        createdAt: timestamp,
        dependsOnTaskIds: featureTaskIds,
        errorCode: null,
        errorMessage: null,
        eventId: configuration.eventId,
        generationId,
        kind: "grouping_reduce",
        leaseEpoch: 0,
        leaseExpiresAt: null,
        leaseToken: null,
        output: null,
        participantIds: normalized.map((participant) => participant.participantId),
        retryRound: 0,
        status: "queued",
        taskId: reducerTaskId,
        updatedAt: timestamp,
        workerId: null,
      });
      tasks.push(
        ...tableContentTaskIds.map((taskId) => ({
          attemptLimit: Math.max(1, configuration.maxAttemptsPerTask),
          attempts: 0,
          completedAt: null,
          createdAt: timestamp,
          dependsOnTaskIds: [reducerTaskId],
          errorCode: null,
          errorMessage: null,
          eventId: configuration.eventId,
          generationId,
          kind: "table_content_shard" as const,
          leaseEpoch: 0,
          leaseExpiresAt: null,
          leaseToken: null,
          output: null,
          participantIds: [],
          retryRound: 0,
          status: "queued" as const,
          taskId,
          updatedAt: timestamp,
          workerId: null,
        })),
      );
      const candidateRetrieval = buildDeterministicCandidates({
        excludedActorIds: new Set([
          configuration.organizerActorId,
          ...await repository.readRecommendationExcludedActorIds?.(configuration.eventId) ?? [],
        ]),
        generationId,
        participants: normalized,
        recommendationCount: configuration.recommendationCount,
      });
      return repository.initializeGeneration({
        authorization: {
          actingActorId: actorId.trim(),
          capability: "generation.run",
          eventId: configuration.eventId,
          ownerOrganizerActorId: configuration.organizerActorId,
        },
        candidates: candidateRetrieval.candidates,
        capturedSnapshot,
        generation,
        tasks,
      });
    },

    async getProgress(generationId) {
      const generation = await requireGeneration(generationId);
      return progressFor(
        generation,
        await repository.listTasks(generation.generationId),
      );
    },

    async publishGeneration({ actorId, composeGrouping, generationId }) {
      const generation = await requireGeneration(generationId);
      if (!actorId.trim()) {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_FORBIDDEN",
          "An authenticated event operator is required to publish an AI generation.",
        );
      }
      const configuration = await configurationFor(generation);
      if (
        configuration.eventId !== generation.eventId ||
        configuration.organizerActorId !== generation.organizerActorId
      ) {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_CONFIGURATION_INVALID",
          "The generation owner no longer matches its frozen event configuration.",
        );
      }
      const authorization = {
        actingActorId: actorId.trim(),
        capability: "generation.publish" as const,
        eventId: generation.eventId,
        ownerOrganizerActorId: generation.organizerActorId,
      };
      if (generation.status === "published") {
        const existing = await repository.getPublishedResult(generation.eventId);
        if (existing?.generationId !== generation.generationId) {
          throw new EventOperationsError(
            "EVENT_OPERATIONS_GENERATION_NOT_READY",
            "The published generation is not the current publication head.",
          );
        }
        return repository.publishGenerationAtomically(
          existing,
          generation.organizerActorId,
          authorization,
        );
      }
      if (generation.status !== "completed") {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_GENERATION_NOT_READY",
          "Only a fully completed AI generation can be published.",
        );
      }
      const tasks = await repository.listTasks(generation.generationId);
      if (tasks.length === 0 || tasks.some((task) => task.status !== "completed")) {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_GENERATION_NOT_READY",
          "Every generation task must complete before atomic publication.",
        );
      }
      const recommendations = tasks.flatMap((task) =>
        task.output?.kind === "recommendation_shard"
          ? task.output.recommendations
          : [],
      );
      const tableOutputs = tasks.flatMap((task) =>
        task.output?.kind === "table_content_shard" ? [task.output] : [],
      );
      if (tableOutputs.length === 0) {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_GENERATION_NOT_READY",
          "The completed generation has no validated AI table content.",
        );
      }
      const generatedGrouping: EventOperationsGroupingResult = {
        roundOne: tableOutputs
          .filter((output) => output.roundNumber === 1)
          .map((output) => output.table)
          .sort((left, right) => left.tableNumber - right.tableNumber),
        roundTwo: tableOutputs
          .filter((output) => output.roundNumber === 2)
          .map((output) => output.table)
          .sort((left, right) => left.tableNumber - right.tableNumber),
      };
      const grouping = validateGrouping({
        participants: generation.snapshot.participants,
        tableSize: configuration.tableSize,
        value: composeGrouping ? rebalanceRoundTwo(composeGrouping(generatedGrouping)) : generatedGrouping,
      });
      const publishedAt = now();
      const result: EventOperationsPublishedResult = {
        directory: generation.snapshot.participants,
        eventId: generation.eventId,
        generationId: generation.generationId,
        graph: graphFor({
          grouping,
          participants: generation.snapshot.participants,
          recommendations,
        }),
        grouping,
        profileEditDeadlineAt: configuration.profileEditDeadlineAt,
        publishedAt,
        recommendations,
        resultsAvailableAt: configuration.resultsAvailableAt,
        snapshotHash: generation.snapshot.hash,
      };

      return repository.publishGenerationAtomically(
        result,
        generation.organizerActorId,
        authorization,
      );
    },

    async retryGeneration({ actorId, generationId }) {
      const generation = await requireGeneration(generationId);
      if (!actorId.trim()) {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_FORBIDDEN",
          "An authenticated event operator is required to retry an AI generation.",
        );
      }
      return repository.retryFailedGeneration(generationId, now(), {
        actingActorId: actorId.trim(),
        capability: "generation.run",
        eventId: generation.eventId,
        ownerOrganizerActorId: generation.organizerActorId,
      });
    },

    async runGeneration({
      actorId,
      generationId,
      maxConcurrency: requestedConcurrency,
      signal,
      workerId,
    }) {
      let generation = await requireGeneration(generationId);
      requireOrganizer(generation, actorId);
      if (
        generation.status === "completed" ||
        generation.status === "published" ||
        generation.status === "superseded"
      ) {
        return progressFor(
          generation,
          await repository.listTasks(generation.generationId),
        );
      }
      if (generation.status === "failed") {
        return progressFor(
          generation,
          await repository.listTasks(generation.generationId),
        );
      }
      if (generation.aiRequestFingerprint !== aiRequestFingerprint) {
        return progressFor(
          generation,
          await repository.listTasks(generation.generationId),
        );
      }
      const configuration = await configurationFor(generation);
      const concurrency = Math.max(
        1,
        Math.min(32, Math.floor(requestedConcurrency ?? maxConcurrency)),
      );

      const inFlight = new Set<Promise<void>>();
      let claimedTasks = 0;
      let executionError: unknown = null;

      async function fillAvailableSlots(): Promise<void> {
        if (signal?.aborted || executionError !== null) return;
        const availableSlots = concurrency - inFlight.size;
        if (availableSlots <= 0) return;
        let claimed: readonly EventOperationsGenerationTask[];
        try {
          claimed = await repository.claimTasks({
            aiRequestFingerprint,
            generationId: generation.generationId,
            leaseMs,
            leaseTokenPrefix: token(),
            limit: availableSlots,
            now: now(),
            workerId,
          });
        } catch (error) {
          executionError ??= error;
          return;
        }
        claimedTasks += claimed.length;
        for (const task of claimed) {
          let execution!: Promise<void>;
          execution = executeTaskWithHeartbeat({ configuration, generation, task })
            .catch((error: unknown) => {
              executionError ??= error;
            })
            .finally(() => {
              inFlight.delete(execution);
            });
          inFlight.add(execution);
        }
      }

      for (;;) {
        await fillAvailableSlots();
        if (inFlight.size === 0) break;
        await Promise.race(inFlight);
      }
      if (executionError !== null) throw executionError;
      generation = await repository.finalizeGeneration(generationId, now());
      return progressFor(
        generation,
        await repository.listTasks(generation.generationId),
        claimedTasks,
      );
    },
  };
}

/** Tests and offline replays only. */
export const __eventOperationsEngineTestExports = { deterministicAssignments };
