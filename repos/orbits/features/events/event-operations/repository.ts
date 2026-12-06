import { isSelfhost } from "../../../shared/runtime-target";
import type { LiveDatabaseEnv } from "../../../shared/storage/live-database-config";
import {
  publishEventOperationsWake,
  type EventOperationsWorkerWakeNotifier,
} from "./queue";
import type {
  CancelEventRegistrationInput,
  EventRegistration,
  EventRegistrationRosterEntry,
  EventRegistrationRosterFields,
  EventRegistrationStatusRecord,
  RegisterForEventInput,
} from "../registration/contract";
import type {
  EventContactRequest,
  EventOperationsCheckIn,
  EventOperationsCandidate,
  EventOperationsCapturedSnapshot,
  EventOperationsAiResponseMetadata,
  EventOperationsConfiguration,
  EventOperationsFailureCode,
  EventOperationsGeneration,
  EventOperationsGenerationTask,
  EventOperationsPublishedResult,
  EventOperationsTaskOutput,
} from "./contract";
import { createPostgresEventOperationsRepository } from "./storage/postgres-repository";
import { createConfiguredEventOperationsPostgresRuntime } from "./storage/postgres-client";
import type { EventOperationsLimitedCheckInRosterItem } from "./check-in-roster";

export interface EventOperationsGenerationRunAuthorization {
  actingActorId: string;
  capability: "generation.run";
  eventId: string;
  ownerOrganizerActorId: string;
}

export interface EventOperationsGenerationPublishAuthorization {
  actingActorId: string;
  capability: "generation.publish";
  eventId: string;
  ownerOrganizerActorId: string;
}

export interface InitializeEventOperationsGenerationInput {
  authorization: EventOperationsGenerationRunAuthorization;
  candidates: readonly EventOperationsCandidate[];
  capturedSnapshot: EventOperationsCapturedSnapshot;
  generation: EventOperationsGeneration;
  tasks: readonly EventOperationsGenerationTask[];
}

export interface ClaimEventOperationsTasksInput {
  aiRequestFingerprint: string;
  generationId: string;
  leaseMs: number;
  leaseTokenPrefix: string;
  limit: number;
  now: string;
  workerId: string;
}

export type EventOperationsTaskAttemptOutcome =
  | "completed"
  | "retryable_failed"
  | "terminal_failed"
  | "lease_lost";

export interface EventOperationsTaskAttemptMeasurement {
  domainValidationDurationMs: number;
  model: string | null;
  provider: string | null;
  providerAdapterDurationMs: number;
  requestBytes: number;
  responseMetadata?: EventOperationsAiResponseMetadata | null;
  responseBytes: number;
}

export interface EventOperationsTaskAttemptTelemetry {
  attempt: number;
  claimedAt: string;
  dependencyCount: number;
  domainValidationDurationMs: number | null;
  eligibleAt: string;
  failureCode: EventOperationsFailureCode | null;
  finishReason: string | null;
  finishedAt: string | null;
  generationId: string;
  kind: EventOperationsGenerationTask["kind"];
  leaseEpoch: number;
  model: string | null;
  outcome: EventOperationsTaskAttemptOutcome | null;
  participantCount: number;
  provider: string | null;
  providerAdapterDurationMs: number | null;
  promptTokens: number | null;
  completionTokens: number | null;
  reasoningTokens: number | null;
  cacheHitTokens: number | null;
  requestBytes: number | null;
  responseBytes: number | null;
  retryRound: number;
  taskId: string;
  workerId: string;
}

export interface EventOperationsCatalogueSummary {
  activeRegistrationCount: number;
  attendeeResultsAvailable: boolean;
  eventId: string;
  hasPublishedResults: boolean;
}

export interface CompleteEventOperationsTaskInput {
  artifact: {
    evidenceMetadata: Readonly<Record<string, unknown>>;
    kind: string;
    model: string;
    provider: string;
    requestHash: string;
    responseHash: string;
    schemaVersion: number;
  };
  completedAt: string;
  leaseEpoch: number;
  leaseToken: string;
  output: EventOperationsTaskOutput;
  taskId: string;
  telemetry: EventOperationsTaskAttemptMeasurement | null;
}

export interface FailEventOperationsTaskInput {
  code: EventOperationsFailureCode;
  failedAt: string;
  leaseEpoch: number;
  leaseToken: string;
  message: string;
  retryable: boolean;
  taskId: string;
  telemetry: EventOperationsTaskAttemptMeasurement | null;
}

export interface HeartbeatEventOperationsTaskInput {
  heartbeatAt: string;
  leaseEpoch: number;
  leaseMs: number;
  leaseToken: string;
  taskId: string;
  workerId: string;
}

export interface CreateEventOperationsSelfCheckInInput {
  actorId: string;
  eventId: string;
  kind: "self";
}

export interface CreateEventOperationsStaffCheckInInput {
  actorId: string;
  capability: "check_in.roster.write";
  eventId: string;
  kind: "staff";
  participantId: string;
}

export type CreateEventOperationsCheckInInput =
  | CreateEventOperationsSelfCheckInInput
  | CreateEventOperationsStaffCheckInInput;

export interface ListEventOperationsLimitedCheckInRosterInput {
  actorId: string;
  capability: "check_in.roster.read_limited";
  eventId: string;
}

export interface SaveEventOperationsConfigurationAsOperatorInput {
  actorId: string;
  capability: "operations.configure";
  configuration: EventOperationsConfiguration;
}

export interface CreateEventContactRequestInput {
  expectedRevision: number | null;
  eventId: string;
  requesterActorId: string;
  targetParticipantId: string;
}

export interface RespondToEventContactRequestInput {
  accept: boolean;
  expectedRevision: number;
  eventId: string;
  requestId: string;
  targetActorId: string;
}

export interface WithdrawEventContactRequestInput {
  expectedRevision: number;
  eventId: string;
  requestId: string;
  requesterActorId: string;
}

export interface CanonicalRegistrationMigrationOptions {
  evidenceId: string;
  profileEditDeadlineAt: string;
  source: "operator_manifest";
}

export interface EventOperationsRepository {
  activateCanonicalRegistrations(
    eventId: string,
    registrations: readonly EventRegistration[],
    registrationMigrationOptions?: CanonicalRegistrationMigrationOptions,
  ): Promise<{
    count: number;
    hash: string;
    state: "canonical";
  }>;
  cancelCanonicalRegistration(
    input: CancelEventRegistrationInput,
  ): Promise<EventRegistration | null>;
  captureGenerationSnapshot(
    eventId: string,
  ): Promise<EventOperationsCapturedSnapshot>;
  captureGenerationSnapshotAsOperator(
    authorization: EventOperationsGenerationRunAuthorization,
  ): Promise<EventOperationsCapturedSnapshot>;
  checkInAtomically(
    input: CreateEventOperationsCheckInInput,
  ): Promise<EventOperationsCheckIn>;
  claimTasks(
    input: ClaimEventOperationsTasksInput,
  ): Promise<readonly EventOperationsGenerationTask[]>;
  completeTask(input: CompleteEventOperationsTaskInput): Promise<boolean>;
  createContactRequestAtomically(
    input: CreateEventContactRequestInput,
  ): Promise<EventContactRequest>;
  failTask(input: FailEventOperationsTaskInput): Promise<boolean>;
  finalizeGeneration(
    generationId: string,
    finalizedAt: string,
  ): Promise<EventOperationsGeneration>;
  findGenerationByIdempotencyKey(
    eventId: string,
    idempotencyKey: string,
  ): Promise<EventOperationsGeneration | null>;
  getCheckIn(
    eventId: string,
    actorId: string,
  ): Promise<EventOperationsCheckIn | null>;
  getCanonicalRegistration(
    eventId: string,
    userId: string,
  ): Promise<EventRegistration | null>;
  /** Same row and failure semantics as `getCanonicalRegistration`, event id and status only (W0028). */
  getCanonicalRegistrationStatus(
    eventId: string,
    userId: string,
  ): Promise<EventRegistrationStatusRecord | null>;
  getConfiguration(eventId: string): Promise<EventOperationsConfiguration | null>;
  getGeneration(generationId: string): Promise<EventOperationsGeneration | null>;
  getGenerationConfiguration(
    generationId: string,
  ): Promise<EventOperationsConfiguration | null>;
  getPublishedResult(eventId: string): Promise<EventOperationsPublishedResult | null>;
  getPublishedResultForAttendee(
    eventId: string,
  ): Promise<EventOperationsPublishedResult | null>;
  getTask(taskId: string): Promise<EventOperationsGenerationTask | null>;
  heartbeatTask(input: HeartbeatEventOperationsTaskInput): Promise<boolean>;
  initializeGeneration(
    input: InitializeEventOperationsGenerationInput,
  ): Promise<EventOperationsGeneration>;
  listCheckIns(eventId: string): Promise<readonly EventOperationsCheckIn[]>;
  listLimitedCheckInRoster(
    input: ListEventOperationsLimitedCheckInRosterInput,
  ): Promise<readonly EventOperationsLimitedCheckInRosterItem[]>;
  listCandidates(
    generationId: string,
    sourceParticipantIds: readonly string[],
  ): Promise<readonly EventOperationsCandidate[]>;
  listCanonicalRegistrations(
    eventId: string,
  ): Promise<readonly EventRegistration[]>;
  /**
   * The account profiles' matching facts (see matching-profile.ts) for a few people, read the way the generation snapshot
   * reads them. Optional (2026-11-28, late joiners): repositories without the account store leave it out.
   */
  readMatchingAccountProfiles?(
    actorIds: readonly string[],
  ): Promise<ReadonlyMap<string, import("./matching-profile").MatchingAccountProfile>>;
  /** Current owner and active co-hosts: never recommendation targets (seating/registration is unaffected). */
  readRecommendationExcludedActorIds?(eventId: string): Promise<ReadonlySet<string>>;
  /**
   * `listCanonicalRegistrations` for showing people: one statement, with each person's current profile name in place of
   * the name stored at registration (which stays when there is no profile name). Not for matching, exports or writes.
   * Optional: memory repositories leave it out and callers use `listCanonicalRegistrations`.
   */
  listCanonicalRegistrationsForDisplay?(
    eventId: string,
  ): Promise<readonly EventRegistration[]>;
  /**
   * Same rows, order and failure semantics as `listCanonicalRegistrations`,
   * trimmed to what the roster (`attendees`) or the anonymous preview
   * (`preview`) reads (W0029).
   */
  listCanonicalRosterEntries(
    eventId: string,
    fields: EventRegistrationRosterFields,
  ): Promise<readonly EventRegistrationRosterEntry[]>;
  /**
   * Batched `listCanonicalRosterEntries` for many events (2026-11-22, discover
   * judging): two statements in all. Only events whose registration migration
   * state is `canonical` are answered; the caller reads every other id through
   * the legacy path, exactly as `listRuntimeEventRosterEntries` would.
   * Optional: memory repositories leave it out and callers read per event.
   */
  listCanonicalRosterEntriesForEvents?(
    eventIds: readonly string[],
    fields: EventRegistrationRosterFields,
  ): Promise<ReadonlyMap<string, readonly EventRegistrationRosterEntry[]>>;
  /**
   * W0041: the same rows and failure semantics as
   * `listCanonicalRegistrationStatusesForUser(userId, <every published event id>)`,
   * with the published-event restriction joined in SQL instead of reading the
   * catalogue first. Every row of the user on a published event is validated
   * (cancelled included) before any status filtering. Optional: only the
   * PostgreSQL repository knows which events are published.
   */
  listPublishedCanonicalRegistrationStatusesForUser?(
    userId: string,
    /** Agent v2 fix: only events starting in [from, to) (ISO instants; an event with no start is then left out). */
    window?: {
      from?: string;
      to?: string;
      /** Agent v3b: only events whose title, venue or description holds every one of these words (case-insensitive). */
      words?: readonly string[];
    },
  ): Promise<readonly EventRegistrationStatusRecord[]>;
  /** Same rows and failure semantics as `listCanonicalRegistrationsForUser`, event id and status only (W0028). */
  listCanonicalRegistrationStatusesForUser(
    userId: string,
    eventIds: readonly string[],
  ): Promise<readonly EventRegistrationStatusRecord[]>;
  listCanonicalRegistrationsForUser(
    userId: string,
    eventIds: readonly string[],
  ): Promise<readonly EventRegistration[]>;
  listCatalogueSummaries(
    eventIds: readonly string[],
  ): Promise<readonly EventOperationsCatalogueSummary[]>;
  listContactRequests(
    eventId: string,
    viewerActorId: string | null,
  ): Promise<readonly EventContactRequest[]>;
  listGenerations(eventId: string): Promise<readonly EventOperationsGeneration[]>;
  listTasks(generationId: string): Promise<readonly EventOperationsGenerationTask[]>;
  listTaskAttempts(
    generationId: string,
  ): Promise<readonly EventOperationsTaskAttemptTelemetry[]>;
  publishGenerationAtomically(
    value: EventOperationsPublishedResult,
    organizerActorId: string,
    authorization: EventOperationsGenerationPublishAuthorization,
  ): Promise<EventOperationsPublishedResult>;
  resetEventForSeed(eventId: string): Promise<void>;
  registerCanonicalParticipant(
    input: RegisterForEventInput,
  ): Promise<EventRegistration>;
  respondToContactRequestAtomically(
    input: RespondToEventContactRequestInput,
  ): Promise<EventContactRequest>;
  retryFailedGeneration(
    generationId: string,
    retriedAt: string,
    authorization: EventOperationsGenerationRunAuthorization,
  ): Promise<EventOperationsGeneration>;
  saveConfiguration(
    value: EventOperationsConfiguration,
  ): Promise<EventOperationsConfiguration>;
  saveConfigurationAsOperator(
    input: SaveEventOperationsConfigurationAsOperatorInput,
  ): Promise<EventOperationsConfiguration>;
  seedCanonicalRegistration(value: EventRegistration): Promise<EventRegistration>;
  withdrawContactRequestAtomically(
    input: WithdrawEventContactRequestInput,
  ): Promise<EventContactRequest>;
}

export interface ConfiguredEventOperationsRepositoryOptions {
  env?: LiveDatabaseEnv;
  max?: number;
  notifyWorker?: EventOperationsWorkerWakeNotifier;
}

export function createConfiguredEventOperationsRepository({
  env,
  max,
  notifyWorker,
}: ConfiguredEventOperationsRepositoryOptions = {}): EventOperationsRepository | null {
  const runtime = createConfiguredEventOperationsPostgresRuntime({ env, max });
  if (!runtime) return null;

  const configuredEnv = env ?? process.env;
  const defaultNotifier: EventOperationsWorkerWakeNotifier | undefined =
    isSelfhost(configuredEnv) || configuredEnv.VERCEL === "1"
      ? async ({ reason, workspaceId }) => {
          await publishEventOperationsWake({
            enabled: true,
            reason,
            workspaceId,
          });
        }
      : undefined;
  return createPostgresEventOperationsRepository({
    ...runtime,
    notifyWorker: notifyWorker ?? defaultNotifier,
  });
}
