import type { EventRegistrationService } from "../registration/service";
import { eventExchangeOpen } from "../../../shared/compute/event-exchange-window";
import type { EventOperationsGroupingResult } from "./contract";
import {
  EventOperationsError,
  type EventContactRequest,
  type EventOperationsCheckIn,
  type EventOperationsConfiguration,
  type EventOperationsGeneration,
  type EventOperationsParticipant,
  type EventOperationsProgress,
  type EventOperationsPublishedResult,
  type EventOperationsRelationshipGraph,
  type EventOperationsTable,
} from "./contract";
import type { EventOperationsEngine } from "./engine";
import { eventOperationsParticipantFromRegistration } from "./participant";
import { lateJoinerRecommendations, lateJoinerTables, placeLateJoiners } from "./late-joiner";
import { matchingParticipant } from "./matching-profile";
import type { EventOperationsRepository } from "./repository";
import type { EventOperationsLimitedCheckInRoster } from "./check-in-roster";
import type { EventAccessCapability } from "../event-access/contract";
import type { EventOperationsQueueWakeReason } from "./queue";

export interface EventOperationsAccessPolicy {
  requireCapability(input: {
    actorId: string;
    capability: EventAccessCapability;
    eventId: string;
  }): Promise<void>;
  isOrganizer(input: { actorId: string; eventId: string }): Promise<boolean>;
  isRegistered(input: { actorId: string; eventId: string }): Promise<boolean>;
}

export interface EventOperationsAttendeeWorkspace {
  checkIn: EventOperationsCheckIn | null;
  checkInAvailable: boolean;
  configuration: EventOperationsConfiguration;
  contactRequests: readonly EventContactRequest[];
  directory: readonly EventOperationsParticipant[];
  eventId: string;
  generationNotice: {
    errorCode: string | null;
    errorMessage: string | null;
    status: EventOperationsGeneration["status"];
  } | null;
  graph: EventOperationsRelationshipGraph | null;
  me: EventOperationsParticipant;
  profileEditable: boolean;
  publishedGenerationId: string | null;
  recommendations: EventOperationsPublishedResult["recommendations"][number] | null;
  /** Only published reasons are labelled as a publication snapshot; late/empty-profile recomputations are current. */
  recommendationsSource?: "published" | "current_profile";
  resultsState: "locked" | "not_generated" | "processing" | "failed" | "ready";
  roundOneTable: EventOperationsTable | null;
  roundTwoTable: EventOperationsTable | null;
}

export interface EventOperationsAdminWorkspace {
  checkIns: readonly EventOperationsCheckIn[];
  configuration: EventOperationsConfiguration;
  contactRequests: readonly EventContactRequest[];
  eventId: string;
  generations: readonly {
    generation: EventOperationsGeneration;
    progress: EventOperationsProgress;
  }[];
  metrics: {
    acceptedContactRequests: number;
    checkedIn: number;
    contactRequests: number;
    participantCount: number;
    publishedGenerationId: string | null;
  };
  participants: readonly EventOperationsParticipant[];
  publishedResult: EventOperationsPublishedResult | null;
}

export interface EventOperationsService {
  attendeeWorkspace(input: {
    actorId: string;
    eventId: string;
  }): Promise<EventOperationsAttendeeWorkspace>;
  checkIn(input: { actorId: string; eventId: string }): Promise<EventOperationsCheckIn>;
  checkInParticipant(input: {
    actorId: string;
    eventId: string;
    participantId: string;
  }): Promise<EventOperationsCheckIn>;
  getLimitedCheckInRoster(input: {
    actorId: string;
    eventId: string;
  }): Promise<EventOperationsLimitedCheckInRoster>;
  configure(input: {
    actorId: string;
    configuration: Omit<EventOperationsConfiguration, "organizerActorId" | "updatedAt">;
  }): Promise<EventOperationsConfiguration>;
  createContactRequest(input: {
    actorId: string;
    expectedRevision: number | null;
    eventId: string;
    targetParticipantId: string;
  }): Promise<EventContactRequest>;
  adminWorkspace(input: {
    actorId: string;
    eventId: string;
  }): Promise<EventOperationsAdminWorkspace>;
  publishGeneration(input: {
    actorId: string;
    eventId: string;
    generationId: string;
    /** R17：发布前的合成（见 engine.publishGeneration）。 */
    composeGrouping?: (grouping: EventOperationsGroupingResult) => EventOperationsGroupingResult;
  }): Promise<EventOperationsPublishedResult>;
  respondToContactRequest(input: {
    accept: boolean;
    actorId: string;
    expectedRevision: number;
    eventId: string;
    requestId: string;
  }): Promise<EventContactRequest>;
  withdrawContactRequest(input: {
    actorId: string;
    expectedRevision: number;
    eventId: string;
    requestId: string;
  }): Promise<EventContactRequest>;
  /**
   * People who registered after the published snapshot, with the seats they see in venue mode (late-joiner.ts,
   * computed on read; nothing is written). Empty before publication. For the host's matching view (2026-11-28).
   */
  lateJoinerPlacements(eventId: string): Promise<readonly {
    participant: EventOperationsParticipant;
    roundOneTable: EventOperationsTable | null;
    roundTwoTable: EventOperationsTable | null;
  }[]>;
  retryGeneration(input: {
    actorId: string;
    eventId: string;
    generationId: string;
  }): Promise<EventOperationsGeneration>;
  runGeneration(input: {
    actorId: string;
    eventId: string;
    generationId: string;
    maxConcurrency?: number;
    workerId: string;
  }): Promise<EventOperationsProgress>;
  startGeneration(input: {
    actorId: string;
    eventId: string;
    idempotencyKey?: string | null;
  }): Promise<EventOperationsGeneration>;
}

export interface EventOperationsServiceOptions {
  access: EventOperationsAccessPolicy;
  engine: EventOperationsEngine;
  eventSchedule: {
    getCanonicalSchedule(input: {
      actorId: string;
      eventId: string;
    }): Promise<{
      endsAt: string;
      startsAt: string;
    } | null>;
  };
  now?: () => string;
  /**
   * Best-effort cloud wake after a durable generation mutation. The database
   * rows are already committed; maintenance remains the lost-wake fallback.
   */
  notifyWorker?: (input: { reason: EventOperationsQueueWakeReason }) => Promise<void>;
  /**
   * R24 复核 M4：参加者本人签到成功之后（签到已提交）尽力而为地通知计划（v1 已参加 / v2 イベント枠计分）。
   * 失败只记日志，不影响签到结果；计划侧幂等，名片归属与对账任务是兜底。
   */
  onSelfCheckedIn?: (input: { actorId: string; eventId: string }) => Promise<void>;
  /**
   * R26（R26-04，DESIGN §6.3）：工作人员代签成功之后，按参加者记录上的 actor 尽力而为地通知计划（与本人签到同一函数）。
   * 失败只记结构化日志，不影响代签结果；计划侧幂等；对账任务的「已签到未记分」一路兜底。
   */
  onParticipantCheckedIn?: (input: { actorId: string; eventId: string; kind: "staff" }) => Promise<void>;
  registrationService: Pick<EventRegistrationService, "list">;
  repository: EventOperationsRepository;
}

function tableFor(
  round: readonly EventOperationsTable[],
  participantId: string,
): EventOperationsTable | null {
  return (
    round.find((table) =>
      table.members.some((member) => member.participantId === participantId),
    ) ?? null
  );
}

function requireConfiguration(
  configuration: EventOperationsConfiguration | null,
): EventOperationsConfiguration {
  if (!configuration) {
    throw new EventOperationsError(
      "EVENT_OPERATIONS_NOT_CONFIGURED",
      "Event operations are not configured for this event.",
    );
  }
  return configuration;
}

function validateConfiguration(
  configuration: Omit<
    EventOperationsConfiguration,
    "organizerActorId" | "updatedAt"
  >,
): void {
  const times = {
    checkInOpensAt: Date.parse(configuration.checkInOpensAt),
    eventEndsAt: Date.parse(configuration.eventEndsAt),
    eventStartsAt: Date.parse(configuration.eventStartsAt),
    profileEditDeadlineAt: Date.parse(configuration.profileEditDeadlineAt),
    registrationCutoffAt: Date.parse(configuration.registrationCutoffAt),
    resultsAvailableAt: Date.parse(configuration.resultsAvailableAt),
    roundOneStartsAt: Date.parse(configuration.roundOneStartsAt),
    roundTwoStartsAt: Date.parse(configuration.roundTwoStartsAt),
  };
  const positiveIntegers = [
    configuration.maxAttemptsPerTask,
    configuration.recommendationCount,
    configuration.shardSize,
    configuration.tableSize,
  ];
  const valid =
    Object.values(times).every(Number.isFinite) &&
    positiveIntegers.every((value) => Number.isInteger(value) && value > 0) &&
    configuration.tableSize >= 2 &&
    times.eventStartsAt < times.eventEndsAt &&
    times.checkInOpensAt <= times.eventEndsAt &&
    times.profileEditDeadlineAt <= times.registrationCutoffAt &&
    times.registrationCutoffAt <= times.resultsAvailableAt &&
    times.resultsAvailableAt <= times.roundOneStartsAt &&
    times.eventStartsAt <= times.roundOneStartsAt &&
    times.roundOneStartsAt < times.roundTwoStartsAt &&
    times.roundTwoStartsAt <= times.eventEndsAt;
  if (!valid) {
    throw new EventOperationsError(
      "EVENT_OPERATIONS_CONFIGURATION_INVALID",
      "Event operations time gates or positive-integer policies are invalid.",
    );
  }
}

export function createEventOperationsService({
  access,
  engine,
  eventSchedule,
  now = () => new Date().toISOString(),
  notifyWorker,
  onSelfCheckedIn,
  onParticipantCheckedIn,
  registrationService,
  repository,
}: EventOperationsServiceOptions): EventOperationsService {
  async function wakeWorker(reason: EventOperationsQueueWakeReason): Promise<void> {
    if (!notifyWorker) return;
    try {
      await notifyWorker({ reason });
    } catch {
      // The durable rows are committed before the wake. Maintenance scans the
      // same rows and repairs a lost queue publish, so a provider outage must
      // not turn a successful organizer command into a false HTTP failure.
      console.error(JSON.stringify({ event: "event_operations_worker_wake_failed", reason }));
    }
  }

  async function requireCanonicalScheduleAlignment(
    configuration: Pick<
      EventOperationsConfiguration,
      "eventEndsAt" | "eventId" | "eventStartsAt"
    >,
    actorId: string,
  ) {
    const canonical = await eventSchedule.getCanonicalSchedule({
      actorId,
      eventId: configuration.eventId,
    });
    if (
      !canonical ||
      Date.parse(canonical.startsAt) !== Date.parse(configuration.eventStartsAt) ||
      Date.parse(canonical.endsAt) !== Date.parse(configuration.eventEndsAt)
    ) {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_CONFIGURATION_INVALID",
        "Event operations must use the canonical published event schedule.",
      );
    }
  }

  async function requireOrganizer(eventId: string, actorId: string) {
    const configuration = await repository.getConfiguration(eventId);
    const authorized = await access.isOrganizer({ actorId, eventId });
    if (
      !authorized ||
      (configuration && configuration.organizerActorId !== actorId.trim())
    ) {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_FORBIDDEN",
        "This actor cannot operate this event.",
      );
    }
    return configuration;
  }

  async function requireConfigurationOwner(eventId: string, actorId: string) {
    const configuration = await repository.getConfiguration(eventId);
    if (configuration) {
      return configuration;
    }
    if (!(await access.isOrganizer({ actorId, eventId }))) {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_FORBIDDEN",
        "Only the event owner can configure an unconfigured event.",
      );
    }
    return null;
  }

  async function requireRegistered(eventId: string, actorId: string) {
    if (!(await access.isRegistered({ actorId, eventId }))) {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_FORBIDDEN",
        "An active registration is required for this event operation.",
      );
    }
  }

  async function currentParticipantsFor(
    eventId: string,
    configuration: EventOperationsConfiguration,
  ) {
    return (await repository.listCanonicalRegistrations(eventId))
      .filter((registration) => registration.status === "rsvped")
      .map((registration) =>
        eventOperationsParticipantFromRegistration(
          registration,
          configuration,
        ),
      )
      .sort((left, right) => left.displayName.localeCompare(right.displayName));
  }

  async function participantContext(
    eventId: string,
    actorId: string,
    published: EventOperationsPublishedResult | null,
  ) {
    const currentConfiguration = requireConfiguration(
      await repository.getConfiguration(eventId),
    );
    await requireCanonicalScheduleAlignment(currentConfiguration, actorId);
    const configuration = published
      ? {
          ...currentConfiguration,
          profileEditDeadlineAt: published.profileEditDeadlineAt,
          resultsAvailableAt: published.resultsAvailableAt,
        }
      : currentConfiguration;
    // Keep publication membership/ids stable, but display the person's current registration profile.
    // Recommendation reasons continue to come from the immutable publication below.
    const registrations = published
      ? await (repository.listCanonicalRegistrationsForDisplay
          ? repository.listCanonicalRegistrationsForDisplay(eventId)
          : repository.listCanonicalRegistrations(eventId))
      : null;
    const current: EventOperationsParticipant[] = registrations
      ? registrations
          .filter((registration) => registration.status === "rsvped")
          .map((registration) => eventOperationsParticipantFromRegistration(registration, configuration))
      : await currentParticipantsFor(eventId, configuration);
    const currentByActor = new Map(current.map((person) => [person.actorId, person]));
    const accounts = repository.readMatchingAccountProfiles
      ? await repository.readMatchingAccountProfiles(current.map((person) => person.actorId))
      : new Map<string, import("./matching-profile").MatchingAccountProfile>();
    const display = (person: EventOperationsParticipant) => {
      const account = accounts.get(person.actorId);
      return account ? {
        ...person,
        displayName: account.displayName?.trim() || person.displayName,
        company: account.company === undefined ? person.company : account.company,
        role: account.role === undefined ? person.role : account.role,
        experienceHighlight: account.bio === undefined ? person.experienceHighlight : account.bio,
      } : person;
    };
    const participants = published
      ? published.directory.map((snapshot) => {
          const person = currentByActor.get(snapshot.actorId);
          return person ? { ...display(person), participantId: snapshot.participantId } : { ...snapshot };
        })
      : current.map(display);
    const participant = participants.find((value) => value.actorId === actorId);
    if (participant) return { configuration, late: false, participant, participants };
    // 2026-11-28：匹配发布之后才报名的人（late-joiner.ts）：用本人当前的配对卡，加在已发布名单后面；已发布结果不改。
    const late = published ? await currentMatchingParticipant(eventId, actorId, configuration) : null;
    if (!late) {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_PARTICIPANT_NOT_FOUND",
        "The actor has no active participant profile for this event.",
      );
    }
    return { configuration, late: true, participant: late, participants: [...participants, late] };
  }

  /** Everyone who registered after the published snapshot, seated one after another in registration order. */
  async function placementsFor(eventId: string, published: EventOperationsPublishedResult, configuration: EventOperationsConfiguration) {
    const seatedActors = new Set(published.directory.map((participant) => participant.actorId));
    const lateRegistrations = (await repository.listCanonicalRegistrations(eventId))
      .filter((registration) => registration.status === "rsvped" && !seatedActors.has(registration.userId))
      .sort((a, b) => a.registeredAt.localeCompare(b.registeredAt) || a.userId.localeCompare(b.userId));
    const people: EventOperationsParticipant[] = [];
    for (const registration of lateRegistrations) {
      const participant = await currentMatchingParticipant(eventId, registration.userId, configuration).catch(() => null);
      if (participant) people.push(participant);
    }
    return placeLateJoiners(people, published);
  }

  /** The person's current matching card, built the way the generation snapshot builds it (registration answers + account). */
  async function currentMatchingParticipant(
    eventId: string,
    actorId: string,
    configuration: EventOperationsConfiguration,
  ): Promise<EventOperationsParticipant | null> {
    const registration = (await repository.listCanonicalRegistrationsForUser(actorId, [eventId]))
      .find((value) => value.eventId === eventId && value.status === "rsvped");
    if (!registration) return null;
    const base = eventOperationsParticipantFromRegistration(registration, configuration);
    const accounts = repository.readMatchingAccountProfiles
      ? await repository.readMatchingAccountProfiles([actorId]).catch(() => new Map())
      : new Map();
    return matchingParticipant(base, {
      account: accounts.get(actorId) ?? null,
      answers: registration.participantProfile?.answers ?? null,
    });
  }

  async function requireGenerationScope(input: {
    actorId: string;
    capability: "generation.publish" | "generation.run";
    eventId: string;
    generationId: string;
  }) {
    await access.requireCapability({
      actorId: input.actorId,
      capability: input.capability,
      eventId: input.eventId,
    });
    const generation = await repository.getGeneration(input.generationId);
    if (!generation) {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_GENERATION_NOT_FOUND",
        "The event operations generation does not exist.",
      );
    }
    if (
      generation.eventId !== input.eventId
    ) {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_FORBIDDEN",
        "The generation does not belong to this event.",
      );
    }
    const configuration = requireConfiguration(
      await repository.getGenerationConfiguration(input.generationId),
    );
    await requireCanonicalScheduleAlignment(configuration, input.actorId);
    if (
      configuration.eventId !== input.eventId ||
      configuration.organizerActorId !== generation.organizerActorId
    ) {
      throw new EventOperationsError(
        "EVENT_OPERATIONS_CONFIGURATION_INVALID",
        "The generation owner does not match its frozen event configuration.",
      );
    }
    return generation;
  }

  return {
    async attendeeWorkspace({ actorId, eventId }) {
      await requireRegistered(eventId, actorId);
      const [published, databaseVisiblePublished] = await Promise.all([
        repository.getPublishedResult(eventId),
        repository.getPublishedResultForAttendee(eventId),
      ]);
      const visiblePublished =
        published?.generationId === databaseVisiblePublished?.generationId
          ? databaseVisiblePublished
          : null;
      const { configuration, late, participant, participants } =
        await participantContext(eventId, actorId, published);
      const excludedActorIds = new Set([
        configuration.organizerActorId,
        ...await repository.readRecommendationExcludedActorIds?.(eventId) ?? [],
      ]);
      const [generations, checkIn, requests] = await Promise.all([
        repository.listGenerations(eventId),
        repository.getCheckIn(eventId, actorId),
        repository.listContactRequests(eventId, actorId),
      ]);
      const timestamp = now();
      const currentMs = Date.parse(timestamp);
      const resultsLocked = published
        ? visiblePublished === null
        : currentMs < Date.parse(configuration.resultsAvailableAt);
      const latest = generations[0] ?? null;
      let recommendations =
        visiblePublished?.recommendations.find(
          (row) => row.sourceParticipantId === participant.participantId,
        ) ?? null;
      let recommendationsSource: "published" | "current_profile" = "published";
      let roundOneTable = visiblePublished
        ? tableFor(visiblePublished.grouping.roundOne, participant.participantId)
        : null;
      let roundTwoTable = visiblePublished
        ? tableFor(visiblePublished.grouping.roundTwo, participant.participantId)
        : null;
      // 2026-11-28 迟到者（late-joiner.ts）：只给本人现算推荐和入桌（复制一张已有的桌加上本人），别人的结果不变。
      if (visiblePublished && late) {
        recommendationsSource = "current_profile";
        recommendations = lateJoinerRecommendations(participant, visiblePublished.directory, configuration.recommendationCount, excludedActorIds);
        // Same placement the host sees: all late joiners seated in registration order (placeLateJoiners).
        const placed = (await placementsFor(eventId, visiblePublished, configuration).catch(() => []))
          .find((entry) => entry.participant.actorId === participant.actorId);
        ({ roundOneTable, roundTwoTable } = placed ?? lateJoinerTables(participant, visiblePublished));
      } else if (visiblePublished && recommendations && recommendations.recommendations.length === 0) {
        // 匹配时资料还空着、之后才填完的人：按现在的资料给本人补推荐（桌次照旧）。
        const current = await currentMatchingParticipant(eventId, actorId, configuration).catch(() => null);
        const refreshed = current ? lateJoinerRecommendations({ ...current, participantId: participant.participantId }, visiblePublished.directory, configuration.recommendationCount, excludedActorIds) : null;
        if (refreshed?.recommendations.length) {
          recommendations = refreshed;
          recommendationsSource = "current_profile";
        }
      }

      // Existing publications may contain staff picks; filter only the read projection, never rewrite the snapshot.
      if (recommendations) {
        const staffIds = new Set(participants.filter((p) => excludedActorIds.has(p.actorId)).map((p) => p.participantId));
        recommendations = { ...recommendations, recommendations: recommendations.recommendations.filter((r) => !staffIds.has(r.targetParticipantId)) };
      }

      return {
        checkIn,
        checkInAvailable:
          currentMs >= Date.parse(configuration.checkInOpensAt) &&
          currentMs <= Date.parse(configuration.eventEndsAt),
        configuration,
        contactRequests: requests,
        directory: participants,
        eventId,
        generationNotice: latest
          ? {
              errorCode: latest.errorCode,
              errorMessage:
                latest.status === "failed"
                  ? "Event matching did not complete. The organizer can retry it."
                  : null,
              status: latest.status,
            }
          : null,
        graph: visiblePublished?.graph ?? null,
        me: participant,
        // 2026-11-28：资料一直改到活动结束（admission/registration-close.ts）。
        profileEditable:
          currentMs < Date.parse(configuration.eventEndsAt),
        publishedGenerationId: visiblePublished?.generationId ?? null,
        recommendations,
        recommendationsSource,
        resultsState: resultsLocked
          ? "locked"
          : visiblePublished
            ? "ready"
            : latest?.status === "failed"
              ? "failed"
              : latest?.status === "queued" || latest?.status === "running"
                ? "processing"
                : "not_generated",
        roundOneTable,
        roundTwoTable,
      };
    },

    async checkIn({ actorId, eventId }) {
      await requireRegistered(eventId, actorId);
      await requireCanonicalScheduleAlignment(
        requireConfiguration(await repository.getConfiguration(eventId)),
        actorId,
      );
      const checkIn = await repository.checkInAtomically({ actorId, eventId, kind: "self" });
      if (onSelfCheckedIn) {
        try {
          await onSelfCheckedIn({ actorId, eventId });
        } catch (error) {
          console.error(JSON.stringify({ error: error instanceof Error ? error.name : "unknown", event: "event_operations_plan_attendance_failed", eventId }));
        }
      }
      return checkIn;
    },

    async getLimitedCheckInRoster({ actorId, eventId }) {
      await access.requireCapability({
        actorId,
        capability: "check_in.roster.read_limited",
        eventId,
      });
      const participants = await repository.listLimitedCheckInRoster({
        actorId,
        capability: "check_in.roster.read_limited",
        eventId,
      });
      return Object.freeze({
        eventId,
        participants: Object.freeze(
          participants.map((participant) =>
            Object.freeze({
              checkedIn: participant.checkedIn,
              checkedInAt: participant.checkedInAt,
              displayName: participant.displayName,
              participantId: participant.participantId,
            }),
          ),
        ),
      });
    },

    async checkInParticipant({ actorId, eventId, participantId }) {
      await access.requireCapability({
        actorId,
        capability: "check_in.roster.write",
        eventId,
      });
      await requireCanonicalScheduleAlignment(
        requireConfiguration(await repository.getConfiguration(eventId)),
        actorId,
      );
      const checkIn = await repository.checkInAtomically({
        actorId,
        capability: "check_in.roster.write",
        eventId,
        kind: "staff",
        participantId,
      });
      // R26-04：代签也给计划记分（参加者有 Orbit 账号才有 actor；没有就不记、只记日志）。返回值不变。
      if (onParticipantCheckedIn) {
        const participantActor = checkIn.actorId?.trim();
        if (!participantActor) {
          console.info(JSON.stringify({ event: "event_operations_staff_checkin_no_actor", eventId }));
        } else {
          try {
            await onParticipantCheckedIn({ actorId: participantActor, eventId, kind: "staff" });
          } catch (error) {
            console.error(JSON.stringify({ error: error instanceof Error ? error.name : "unknown", event: "event_operations_plan_attendance_failed", eventId, kind: "staff" }));
          }
        }
      }
      return checkIn;
    },

    async configure({ actorId, configuration }) {
      await access.requireCapability({
        actorId,
        capability: "operations.configure",
        eventId: configuration.eventId,
      });
      const existingConfiguration = await requireConfigurationOwner(
        configuration.eventId,
        actorId,
      );
      validateConfiguration(configuration);
      await requireCanonicalScheduleAlignment(configuration, actorId);
      const timestamp = now();
      const value = {
        ...configuration,
        organizerActorId:
          existingConfiguration?.organizerActorId ?? actorId.trim(),
        updatedAt: timestamp,
      };
      const saved = await repository.saveConfigurationAsOperator({
        actorId,
        capability: "operations.configure",
        configuration: value,
      });
      const shadowRegistrations = await registrationService.list({
        eventId: configuration.eventId,
      });
      await repository.activateCanonicalRegistrations(
        configuration.eventId,
        shadowRegistrations,
      );
      return saved;
    },

    async createContactRequest({
      actorId,
      expectedRevision,
      eventId,
      targetParticipantId,
    }) {
      await requireRegistered(eventId, actorId);
      const configuration = requireConfiguration(
        await repository.getConfiguration(eventId),
      );
      const eventStartsAtMs = Date.parse(configuration.eventStartsAt);
      const currentMs = Date.parse(now());
      if (
        !Number.isFinite(eventStartsAtMs) ||
        !Number.isFinite(currentMs) ||
        currentMs < eventStartsAtMs
      ) {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_CONTACT_REQUEST_INVALID",
          "Contact requests open when the event starts.",
        );
      }
      // 会場の記録：结束后 30 天内还能申请（两端用同一个期限显示「M/D まで」），之后服务端拒绝新建。
      if (!eventExchangeOpen(configuration.eventEndsAt, new Date(currentMs))) {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_CONTACT_REQUEST_CLOSED",
          "Contact requests close 30 days after the event ends.",
        );
      }
      const published = await repository.getPublishedResult(eventId);
      const { participants } = await participantContext(
        eventId,
        actorId,
        published,
      );
      const target = participants.find(
        (value) => value.participantId === targetParticipantId,
      );
      if (!target || target.actorId === actorId) {
        throw new EventOperationsError(
          "EVENT_OPERATIONS_CONTACT_REQUEST_INVALID",
          "A business-card request must target one other registered participant.",
        );
      }
      return repository.createContactRequestAtomically({
        expectedRevision,
        eventId,
        requesterActorId: actorId,
        targetParticipantId: target.participantId,
      });
    },

    async adminWorkspace({ actorId, eventId }) {
      await access.requireCapability({
        actorId,
        capability: "operations.read_sensitive",
        eventId,
      });
      const configuration = requireConfiguration(
        await repository.getConfiguration(eventId),
      );
      const [participants, generations, publishedResult, checkIns, contactRequests] =
        await Promise.all([
          currentParticipantsFor(eventId, configuration),
          repository.listGenerations(eventId),
          repository.getPublishedResult(eventId),
          repository.listCheckIns(eventId),
          repository.listContactRequests(eventId, null),
        ]);
      const generationViews = await Promise.all(
        generations.map(async (generation) => ({
          generation,
          progress: await engine.getProgress(generation.generationId),
        })),
      );
      return {
        checkIns,
        configuration,
        contactRequests,
        eventId,
        generations: generationViews,
        metrics: {
          acceptedContactRequests: contactRequests.filter(
            (request) => request.status === "accepted",
          ).length,
          checkedIn: checkIns.length,
          contactRequests: contactRequests.length,
          participantCount: participants.length,
          publishedGenerationId: publishedResult?.generationId ?? null,
        },
        participants,
        publishedResult,
      };
    },

    async publishGeneration({ actorId, composeGrouping, eventId, generationId }) {
      await requireGenerationScope({
        actorId,
        capability: "generation.publish",
        eventId,
        generationId,
      });
      return engine.publishGeneration({ actorId, composeGrouping, generationId });
    },

    async respondToContactRequest({
      accept,
      actorId,
      expectedRevision,
      eventId,
      requestId,
    }) {
      await requireRegistered(eventId, actorId);
      return repository.respondToContactRequestAtomically({
        accept,
        expectedRevision,
        eventId,
        requestId,
        targetActorId: actorId,
      });
    },

    async withdrawContactRequest({
      actorId,
      expectedRevision,
      eventId,
      requestId,
    }) {
      await requireRegistered(eventId, actorId);
      return repository.withdrawContactRequestAtomically({
        eventId,
        expectedRevision,
        requestId,
        requesterActorId: actorId,
      });
    },

    async lateJoinerPlacements(eventId) {
      const published = await repository.getPublishedResult(eventId);
      if (!published) return [];
      const configuration = requireConfiguration(await repository.getConfiguration(eventId));
      const seatedActors = new Set(published.directory.map((participant) => participant.actorId));
      return placementsFor(eventId, published, configuration);
    },

    async retryGeneration({ actorId, eventId, generationId }) {
      await requireGenerationScope({
        actorId,
        capability: "generation.run",
        eventId,
        generationId,
      });
      const generation = await engine.retryGeneration({ actorId, generationId });
      await wakeWorker("retry");
      return generation;
    },

    async runGeneration({
      actorId,
      eventId,
      generationId,
      maxConcurrency,
      workerId,
    }) {
      await requireGenerationScope({
        actorId,
        capability: "generation.run",
        eventId,
        generationId,
      });
      return engine.runGeneration({
        actorId,
        generationId,
        maxConcurrency,
        workerId,
      });
    },

    async startGeneration({ actorId, eventId, idempotencyKey }) {
      await access.requireCapability({
        actorId,
        capability: "generation.run",
        eventId,
      });
      const configuration = requireConfiguration(
        await repository.getConfiguration(eventId),
      );
      await requireCanonicalScheduleAlignment(configuration, actorId);
      const capturedSnapshot =
        await repository.captureGenerationSnapshotAsOperator({
          actingActorId: actorId.trim(),
          capability: "generation.run",
          eventId,
          ownerOrganizerActorId: configuration.organizerActorId,
        });
      const generation = await engine.createGeneration({
        actorId,
        capturedSnapshot,
        idempotencyKey,
      });
      await wakeWorker("generation");
      return generation;
    },
  };
}
