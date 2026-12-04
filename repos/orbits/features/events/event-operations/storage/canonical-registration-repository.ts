import { acquireSyncCommitOrderLock } from "../../../sync/commit-order-lock";
import { createHash } from "node:crypto";

import type {
  EventParticipantProfile,
  EventRegistration,
  EventRegistrationRosterEntry,
  EventRegistrationRosterFields,
  EventRegistrationStatusRecord,
  RegisterForEventInput,
} from "../../registration/contract";
import {
  rosterEntryFromRow,
  rosterEntryLeafColumnsSql,
  rosterEntryShapeSql,
  type RosterEntryRow,
} from "../../registration/roster-entry";
import {
  answersFromProfileResponses,
  type EventProfileResponseSnapshot,
} from "../../registration/interview-response-contract";
import { validateCanonicalRegistrationActivationAudit } from "../../registration/canonical-migration/activation-audit-contract";
import {
  EventRegistrationWindowError,
} from "../../registration/deadline-gated-service";
import type { EventOperationsParticipant } from "../contract";
import {
  eventParticipantAnswersEqual,
  normalizeEventParticipantAnswers,
} from "../participant";
import type {
  CanonicalRegistrationMigrationOptions,
  EventOperationsRepository,
} from "../repository";
import { jsDateSafeTimestampSql } from "../../../../shared/storage/postgres-js-date-sql";
import { appendCanonicalMembershipVersion } from "./canonical-membership-writer";
import type {
  EventOperationsPostgresRuntime,
  EventOperationsSqlExecutor,
} from "./postgres-client";

type CanonicalRegistrationMethods = Pick<
  EventOperationsRepository,
  | "activateCanonicalRegistrations"
  | "cancelCanonicalRegistration"
  | "getCanonicalRegistration"
  | "getCanonicalRegistrationStatus"
  | "listCanonicalRegistrations"
  | "listCanonicalRegistrationsForDisplay"
  | "listCanonicalRegistrationStatusesForUser"
  | "listPublishedCanonicalRegistrationStatusesForUser"
  | "listCanonicalRosterEntries"
  | "listCanonicalRosterEntriesForEvents"
  | "listCanonicalRegistrationsForUser"
  | "registerCanonicalParticipant"
  | "seedCanonicalRegistration"
>;

type SqlRow = Record<string, unknown>;

interface CanonicalProfilePayload {
  participant: EventOperationsParticipant;
  registrationProfile: EventParticipantProfile;
}

interface ConfigurationWindowRow {
  db_now: Date | string;
  profile_edit_deadline_at: Date | string;
  registration_cutoff_at: Date | string;
}

type MigrationProfileDeadlineSource =
  | "event_operations_configuration"
  | "operator_manifest";

function clone<TValue>(value: TValue): TValue {
  return JSON.parse(JSON.stringify(value)) as TValue;
}

function timestamp(value: unknown, field: string): string {
  if (value instanceof Date) return value.toISOString();
  const parsed = Date.parse(String(value));
  if (!Number.isFinite(parsed)) {
    throw new Error(`Canonical event registration row has an invalid ${field}.`);
  }
  return new Date(parsed).toISOString();
}

function optionalTimestamp(value: unknown, field: string): string | null {
  return value === null || value === undefined
    ? null
    : timestamp(value, field);
}

function text(value: unknown, field: string): string {
  if (typeof value !== "string" || !value) {
    throw new Error(`Canonical event registration row is missing ${field}.`);
  }
  return value;
}

function positiveInteger(value: unknown, field: string): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new Error(`Canonical event registration row has an invalid ${field}.`);
  }
  return parsed;
}

function jsonValue<TValue>(value: unknown, field: string): TValue {
  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`Canonical event registration row has an invalid ${field}.`);
  }
  return clone(parsed) as TValue;
}

function noSideEffects(): EventRegistration["sideEffects"] {
  return {
    calendarUpdateExecuted: false,
    emailSent: false,
    globalProfileWriteExecuted: false,
    notificationDelivered: false,
    organizerMessageSent: false,
    refundRequested: false,
  };
}

function stableParticipantProfileId(eventId: string, userId: string): string {
  return `event-participant-profile:${encodeURIComponent(eventId)}:${encodeURIComponent(userId)}`;
}

function stableRegistrationId(eventId: string, userId: string): string {
  return `event-registration:${encodeURIComponent(eventId)}:${encodeURIComponent(userId)}`;
}

function payloadHash(value: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(stableValue(value)))
    .digest("hex");
}

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => [key, stableValue(item)]),
  );
}

function registrationMigrationHash(
  registrations: readonly EventRegistration[],
): string {
  return payloadHash(
    [...registrations].sort(
      (left, right) =>
        left.userId.localeCompare(right.userId) || left.id.localeCompare(right.id),
    ),
  );
}

function strictIsoTimestamp(value: unknown, field: string): string {
  if (typeof value !== "string") {
    throw new EventRegistrationWindowError(
      "EVENT_REGISTRATION_WINDOW_INVALID",
      `Canonical membership migration requires ${field} to be an ISO timestamp.`,
    );
  }
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString() !== value) {
    throw new EventRegistrationWindowError(
      "EVENT_REGISTRATION_WINDOW_INVALID",
      `Canonical membership migration requires ${field} to be a canonical ISO timestamp.`,
    );
  }
  return value;
}

function migrationProfileDeadline(
  eventId: string,
  row: SqlRow,
  options: CanonicalRegistrationMigrationOptions | undefined,
): {
  evidenceId: string;
  profileEditDeadlineAt: string;
  reason: string;
  source: MigrationProfileDeadlineSource;
} {
  if (
    row.profile_edit_deadline_at !== null &&
    row.profile_edit_deadline_at !== undefined
  ) {
    return {
      evidenceId: [
        "event-operations-configuration",
        encodeURIComponent(eventId),
        String(row.configuration_version),
      ].join(":"),
      profileEditDeadlineAt: timestamp(
        row.profile_edit_deadline_at,
        "profile_edit_deadline_at",
      ),
      reason: "EXISTING_EVENT_OPERATIONS_CONFIGURATION",
      source: "event_operations_configuration",
    };
  }
  if (!options) {
    throw new EventRegistrationWindowError(
      "EVENT_REGISTRATION_CONFIGURATION_REQUIRED",
      "Canonical membership migration without an operations configuration requires an explicit operator manifest.",
    );
  }
  if (
    options.source !== "operator_manifest" ||
    typeof options.evidenceId !== "string" ||
    !options.evidenceId.trim()
  ) {
    throw new EventRegistrationWindowError(
      "EVENT_REGISTRATION_WINDOW_INVALID",
      "Canonical membership migration requires a valid operator manifest source and evidenceId.",
    );
  }
  return {
    evidenceId: options.evidenceId.trim(),
    profileEditDeadlineAt: strictIsoTimestamp(
      options.profileEditDeadlineAt,
      "profileEditDeadlineAt",
    ),
    reason: "OPERATOR_MANIFEST_PROFILE_DEADLINE",
    source: "operator_manifest",
  };
}

function legacyMembershipStages(
  registration: EventRegistration,
): readonly { effectiveAt: string; registration: EventRegistration }[] {
  const registeredAt = timestamp(registration.registeredAt, "registered_at");
  const cancelledAt = optionalTimestamp(
    registration.cancelledAt,
    "cancelled_at",
  );
  const reactivatedAt = optionalTimestamp(
    registration.reactivatedAt,
    "reactivated_at",
  );
  const sourceUpdatedAt = timestamp(registration.updatedAt, "updated_at");
  if (
    (registration.status === "cancelled" && !cancelledAt) ||
    (registration.status === "rsvped" && Boolean(cancelledAt) !== Boolean(reactivatedAt)) ||
    (cancelledAt && Date.parse(cancelledAt) < Date.parse(registeredAt)) ||
    (registration.status === "rsvped" &&
      reactivatedAt &&
      cancelledAt &&
      Date.parse(reactivatedAt) < Date.parse(cancelledAt)) ||
    (registration.status === "cancelled" &&
      reactivatedAt &&
      (Date.parse(reactivatedAt) < Date.parse(registeredAt) ||
        Date.parse(reactivatedAt) >= Date.parse(cancelledAt))) ||
    Date.parse(sourceUpdatedAt) < Date.parse(registeredAt) ||
    (cancelledAt && Date.parse(cancelledAt) > Date.parse(sourceUpdatedAt)) ||
    (reactivatedAt && Date.parse(reactivatedAt) > Date.parse(sourceUpdatedAt))
  ) {
    throw new EventRegistrationWindowError(
      "EVENT_REGISTRATION_WINDOW_INVALID",
      "Legacy event registration lifecycle timestamps are inconsistent.",
    );
  }

  const stages: { effectiveAt: string; registration: EventRegistration }[] = [
    {
      effectiveAt: registeredAt,
      registration: {
        ...clone(registration),
        cancelledAt: null,
        reactivatedAt: null,
        status: "rsvped",
        updatedAt: registeredAt,
      },
    },
  ];
  if (registration.status === "cancelled" && cancelledAt) {
    stages.push({
      effectiveAt: cancelledAt,
      registration: {
        ...clone(registration),
        updatedAt: cancelledAt,
      },
    });
  } else if (cancelledAt && reactivatedAt) {
    stages.push({
      effectiveAt: cancelledAt,
      registration: {
        ...clone(registration),
        cancelledAt,
        reactivatedAt: null,
        status: "cancelled",
        updatedAt: cancelledAt,
      },
    });
    stages.push({
      effectiveAt: reactivatedAt,
      registration: {
        ...clone(registration),
        cancelledAt,
        reactivatedAt,
        status: "rsvped",
        updatedAt: reactivatedAt,
      },
    });
  }

  const last = stages[stages.length - 1]!;
  if (Date.parse(sourceUpdatedAt) < Date.parse(last.effectiveAt)) {
    throw new EventRegistrationWindowError(
      "EVENT_REGISTRATION_WINDOW_INVALID",
      "Legacy event registration updatedAt precedes its lifecycle state.",
    );
  }
  if (Date.parse(sourceUpdatedAt) > Date.parse(last.effectiveAt)) {
    stages.push({
      effectiveAt: sourceUpdatedAt,
      registration: {
        ...clone(registration),
        updatedAt: sourceUpdatedAt,
      },
    });
  } else {
    stages[stages.length - 1] = {
      ...last,
      registration: {
        ...last.registration,
        updatedAt: sourceUpdatedAt,
      },
    };
  }
  return stages;
}

function registrationFromRow(row: SqlRow): EventRegistration {
  const profilePayload = jsonValue<CanonicalProfilePayload>(
    row.profile_payload,
    "profile_payload",
  );
  const status = text(row.status, "status");
  if (status !== "rsvped" && status !== "cancelled") {
    throw new Error("Canonical event registration row has an invalid status.");
  }
  return {
    cancelledAt: optionalTimestamp(row.cancelled_at, "cancelled_at"),
    eventId: text(row.event_id, "event_id"),
    id: text(row.source_registration_id, "source_registration_id"),
    participantProfile: clone(profilePayload.registrationProfile),
    participantProfileId: text(row.participant_id, "participant_id"),
    reactivatedAt: optionalTimestamp(row.reactivated_at, "reactivated_at"),
    registeredAt: timestamp(row.registered_at, "registered_at"),
    sideEffects: noSideEffects(),
    status,
    updatedAt: timestamp(row.head_updated_at, "head_updated_at"),
    userId: text(row.actor_id, "actor_id"),
  };
}

// 2026-11-28：账号删除（features/account/data-rights/purge/events.ts）把这个人在每场活动的报名改成占位 actor、
// profile_payload='{}'、source_registration_id='deleted'。这些行刻意没有资料，不是坏数据：名单 / 盘点 / 名册读取一律跳过，
// 否则一场活动里有人删号，所有能看名单的人打开详情都会 500（第六期 11-27 22:01 起即如此）。
const REGISTRATION_FROM = `
    from event_ops_membership_heads membership_head
    join event_ops_membership_versions membership_version
      on membership_version.workspace_id = membership_head.workspace_id
      and membership_version.event_id = membership_head.event_id
      and membership_version.actor_id = membership_head.actor_id
      and membership_version.membership_version = membership_head.membership_version
    join event_ops_profile_versions profile_version
      on profile_version.workspace_id = membership_head.workspace_id
      and profile_version.event_id = membership_head.event_id
      and profile_version.participant_id = membership_head.participant_id
      and profile_version.profile_version = membership_head.profile_version
      and profile_version.source_registration_id <> 'deleted'
  `;

// `registrationFromRow` throws for any of these; the status read keeps the
// same joins and computes the same verdict in SQL (W28-4 A), so a row the
// full read cannot parse still rejects the lightweight read.
//   * profile_payload must be an object holding a `registrationProfile` key
//     (`clone(undefined)` throws; a null or non-object value does not);
//   * text columns are non-empty;
//   * timestamps parse to a valid JS Date (see `jsDateSafeTimestampSql`);
//   * status is rsvped or cancelled (also a CHECK constraint).
const jsTimestamp = jsDateSafeTimestampSql;
const REGISTRATION_ROW_VALID = `coalesce(
      jsonb_typeof(profile_version.profile_payload) = 'object'
      and profile_version.profile_payload ? 'registrationProfile'
      and membership_head.event_id <> ''
      and membership_head.actor_id <> ''
      and membership_head.participant_id <> ''
      and membership_version.source_registration_id <> ''
      and ${jsTimestamp("membership_version.registered_at")}
      and ${jsTimestamp("membership_head.updated_at")}
      and (membership_version.cancelled_at is null or ${jsTimestamp("membership_version.cancelled_at")})
      and (membership_version.reactivated_at is null or ${jsTimestamp("membership_version.reactivated_at")})
      and membership_head.status in ('rsvped', 'cancelled'),
      false
    )`;

function registrationStatusSelect(): string {
  return `
    select
      membership_head.event_id,
      membership_head.status,
      ${REGISTRATION_ROW_VALID} as valid
    ${REGISTRATION_FROM}
  `;
}

function registrationStatusFromRow(row: SqlRow): EventRegistrationStatusRecord {
  if (row.valid !== true) {
    throw new Error("Canonical event registration row is invalid.");
  }
  return {
    eventId: text(row.event_id, "event_id"),
    status: text(row.status, "status"),
  };
}

// Whole-event roster projection (W0029): the same joins, filter and order as
// the full inventory read, one row per registration. `k` is 'invalid' where
// `registrationFromRow` would throw (any row, cancelled included), so the
// projection rejects exactly where the full read does; otherwise it is the
// rsvped row's profile shape. Leaves stay jsonb (see roster-entry.ts).
function registrationRosterSelect(fields: EventRegistrationRosterFields, manyEvents = false): string {
  const profile = "(profile_version.profile_payload -> 'registrationProfile')";
  const rsvped = "membership_head.status = 'rsvped'";
  return `
    select
      ${manyEvents ? "membership_head.event_id as roster_event_id," : ""}
      membership_head.status as s,
      case when not ${REGISTRATION_ROW_VALID} then 'invalid'
        else ${rosterEntryShapeSql(profile, rsvped)} end as k,
      ${rosterEntryLeafColumnsSql(profile, rsvped, fields)}
    ${REGISTRATION_FROM}
    where membership_head.workspace_id = $1
      and membership_head.event_id ${manyEvents ? "= any($2::text[])" : "= $2"}
    order by ${manyEvents ? "membership_head.event_id, " : ""}membership_head.participant_id`;
}

/** 这个人当前的资料姓名（走 workspace + collection + user_id 索引；没有资料 = null）。参数都是可信的 SQL 列名。 */
export function profileNameSql(workspace: string, actor: string): string {
  return `(select person.payload ->> 'displayName' from orbit_records person
        where person.workspace_id = ${workspace} and person.collection_name = 'profiles' and person.user_id = ${actor}
          and person.lifecycle_state <> 'deleted' order by person.updated_at desc limit 1)`;
}

/** 显示用的名字：这个人当前的资料姓名，没有才用 `stored`（报名时存的名字）。名单、详情、主办方后台共用这一条规则。 */
export function displayNameSql(workspace: string, actor: string, stored: string): string {
  return `coalesce(nullif(btrim(${profileNameSql(workspace, actor)}), ''), ${stored})`;
}

function registrationSelect(extraColumns = ""): string {
  return `
    select
      membership_head.event_id,
      membership_head.actor_id,
      membership_head.participant_id,
      membership_head.profile_version::text as profile_version,
      membership_head.membership_version::text as membership_version,
      membership_head.status,
      membership_head.updated_at as head_updated_at,
      membership_version.registered_at,
      membership_version.cancelled_at,
      membership_version.reactivated_at,
      membership_version.late_registration,
      membership_version.source_registration_id,
      profile_version.profile_payload${extraColumns}
    ${REGISTRATION_FROM}
  `;
}

async function getRegistrationWith(
  executor: EventOperationsSqlExecutor,
  workspaceId: string,
  eventId: string,
  userId: string,
): Promise<EventRegistration | null> {
  const result = await executor.query<SqlRow>(
    `${registrationSelect()}
     where membership_head.workspace_id = $1
       and membership_head.event_id = $2
       and membership_head.actor_id = $3`,
    [workspaceId, eventId, userId],
  );
  return result.rows[0] ? registrationFromRow(result.rows[0]) : null;
}

export async function listCanonicalRegistrationsWithExecutor(input: {
  eventId: string;
  executor: EventOperationsSqlExecutor;
  workspaceId: string;
}): Promise<readonly EventRegistration[]> {
  const inventory = await readCanonicalRegistrationInventoryWithExecutor(input);
  if (inventory.invalidCount > 0) {
    throw new Error("Canonical event registration rows contain invalid data.");
  }
  return inventory.registrations;
}

export async function readCanonicalRegistrationInventoryWithExecutor(input: {
  eventId: string;
  executor: EventOperationsSqlExecutor;
  workspaceId: string;
}): Promise<{
  invalidCount: number;
  rawCount: number;
  registrations: readonly EventRegistration[];
}> {
  const result = await input.executor.query<SqlRow>(
    `${registrationSelect()}
     where membership_head.workspace_id = $1
       and membership_head.event_id = $2
     order by membership_head.participant_id`,
    [input.workspaceId, input.eventId],
  );
  const registrations: EventRegistration[] = [];
  let invalidCount = 0;
  for (const row of result.rows) {
    try {
      registrations.push(registrationFromRow(row));
    } catch {
      invalidCount += 1;
    }
  }
  return {
    invalidCount,
    rawCount: result.rows.length,
    registrations,
  };
}

async function lockRegistrationScope(
  transaction: EventOperationsSqlExecutor,
  workspaceId: string,
  eventId: string,
  userId: string,
): Promise<ConfigurationWindowRow> {
  await transaction.query(
    `select pg_advisory_xact_lock(hashtextextended($1, 0))`,
    [`event-operations-registration:${workspaceId}:${eventId}:${userId}`],
  );
  const result = await transaction.query<ConfigurationWindowRow>(
    `
      select
        statement_timestamp() as db_now,
        configuration.profile_edit_deadline_at,
        coalesce(
          admission_policy.registration_closes_at,
          configuration.registration_cutoff_at
        ) as registration_cutoff_at
      from event_ops_events event_row
      join event_ops_configuration_heads configuration_head
        on configuration_head.workspace_id = event_row.workspace_id
        and configuration_head.event_id = event_row.event_id
      join event_ops_configurations configuration
        on configuration.workspace_id = configuration_head.workspace_id
        and configuration.event_id = configuration_head.event_id
        and configuration.configuration_version =
          configuration_head.configuration_version
      left join event_ops_admission_policy_heads admission_policy_head
        on admission_policy_head.workspace_id = event_row.workspace_id
        and admission_policy_head.event_id = event_row.event_id
      left join event_ops_admission_policy_versions admission_policy
        on admission_policy.workspace_id = admission_policy_head.workspace_id
        and admission_policy.event_id = admission_policy_head.event_id
        and admission_policy.policy_version = admission_policy_head.policy_version
      where event_row.workspace_id = $1
        and event_row.event_id = $2
        and event_row.lifecycle_state_v2 = 'published'
        and event_row.registration_migration_state = 'canonical'
      for share of event_row, configuration_head, configuration
    `,
    [workspaceId, eventId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new EventRegistrationWindowError(
      "EVENT_REGISTRATION_CONFIGURATION_REQUIRED",
      "The published registration configuration is unavailable; registration writes are unavailable.",
    );
  }
  return row;
}

async function currentVersions(
  transaction: EventOperationsSqlExecutor,
  workspaceId: string,
  eventId: string,
  userId: string,
): Promise<{ membershipVersion: number; profileVersion: number }> {
  const result = await transaction.query<SqlRow>(
    `
      select membership_version::text, profile_version::text
      from event_ops_membership_heads
      where workspace_id = $1 and event_id = $2 and actor_id = $3
    `,
    [workspaceId, eventId, userId],
  );
  if (!result.rows[0]) return { membershipVersion: 0, profileVersion: 0 };
  return {
    membershipVersion: positiveInteger(
      result.rows[0].membership_version,
      "membership_version",
    ),
    profileVersion: positiveInteger(
      result.rows[0].profile_version,
      "profile_version",
    ),
  };
}

async function appendRegistrationVersion(input: {
  copyResponsesFromProfileVersion?: number;
  effectiveAt?: string;
  eventId: string;
  membershipVersion: number;
  profileChanged: boolean;
  interviewResponses?: readonly EventProfileResponseSnapshot[];
  profileEffectiveAt?: string;
  profileVersion: number;
  registration: EventRegistration;
  transaction: EventOperationsSqlExecutor;
  workspaceId: string;
  window: Pick<ConfigurationWindowRow, "profile_edit_deadline_at">;
  observedAt?: string;
}): Promise<EventRegistration> {
  return appendCanonicalMembershipVersion({
    admissionApplicationVersion: null,
    copyResponsesFromProfileVersion: input.copyResponsesFromProfileVersion,
    effectiveAt: input.effectiveAt,
    executor: input.transaction,
    interviewResponses: input.interviewResponses,
    membershipVersion: input.membershipVersion,
    observedAt: input.observedAt,
    origin: "legacy_registration",
    profileChanged: input.profileChanged,
    profileEditDeadlineAt: timestamp(
      input.window.profile_edit_deadline_at,
      "profile_edit_deadline_at",
    ),
    profileEffectiveAt: input.profileEffectiveAt,
    profileVersion: input.profileVersion,
    registration: input.registration,
    workspaceId: input.workspaceId,
  });
}

interface PreparedCanonicalRegistrationActivation {
  migrationHash: string;
  ordered: readonly EventRegistration[];
}

function prepareCanonicalRegistrationActivation(
  eventId: string,
  registrations: readonly EventRegistration[],
): PreparedCanonicalRegistrationActivation {
  const ordered = [...registrations].sort(
    (left, right) =>
      left.userId.localeCompare(right.userId) || left.id.localeCompare(right.id),
  );
  const actorIds = new Set<string>();
  const participantIds = new Set<string>();
  const registrationIds = new Set<string>();
  for (const registration of ordered) {
    if (
      registration.eventId !== eventId ||
      !registration.userId.trim() ||
      !registration.participantProfileId.trim() ||
      registration.participantProfile.eventId !== eventId ||
      registration.participantProfile.userId !== registration.userId ||
      actorIds.has(registration.userId) ||
      participantIds.has(registration.participantProfileId) ||
      registrationIds.has(registration.id)
    ) {
      throw new EventRegistrationWindowError(
        "EVENT_REGISTRATION_WINDOW_INVALID",
        "Legacy event registrations contain mismatched or duplicate migration identities.",
      );
    }
    actorIds.add(registration.userId);
    participantIds.add(registration.participantProfileId);
    registrationIds.add(registration.id);
  }
  return {
    migrationHash: registrationMigrationHash(ordered),
    ordered,
  };
}

async function activatePreparedCanonicalRegistrationsWithExecutor(input: {
  eventId: string;
  executor: EventOperationsSqlExecutor;
  prepared: PreparedCanonicalRegistrationActivation;
  registrationMigrationOptions?: CanonicalRegistrationMigrationOptions;
  workspaceId: string;
}): Promise<{ count: number; hash: string; state: "canonical" }> {
  const {
    eventId,
    executor: transaction,
    prepared: { migrationHash, ordered },
    registrationMigrationOptions,
    workspaceId,
  } = input;

  // Sprint 0113: event head tables carry sync_revision (strict trigger); take the commit-order lock first.
  await acquireSyncCommitOrderLock(transaction);
  const event = await transaction.query<SqlRow>(
    `
      select
        event_row.registration_migration_state,
        event_row.registration_migration_count,
        event_row.registration_migration_hash,
        event_row.registration_migrated_at,
        configuration.configuration_version,
        configuration.profile_edit_deadline_at,
        statement_timestamp() as db_now
      from event_ops_events event_row
      left join event_ops_configuration_heads configuration_head
        on configuration_head.workspace_id = event_row.workspace_id
        and configuration_head.event_id = event_row.event_id
      left join event_ops_configurations configuration
        on configuration.workspace_id = configuration_head.workspace_id
        and configuration.event_id = configuration_head.event_id
        and configuration.configuration_version = configuration_head.configuration_version
      where event_row.workspace_id = $1 and event_row.event_id = $2
      for update of event_row
    `,
    [workspaceId, eventId],
  );
  const eventRow = event.rows[0];
  if (!eventRow) {
    throw new EventRegistrationWindowError(
      "EVENT_REGISTRATION_CONFIGURATION_REQUIRED",
      "The canonical event must exist before canonical registration activation.",
    );
  }
  if (eventRow.registration_migration_state === "canonical") {
    const storedCount = Number(eventRow.registration_migration_count);
    const storedHash = eventRow.registration_migration_hash;
    if (
      !Number.isSafeInteger(storedCount) ||
      storedCount < 0 ||
      typeof storedHash !== "string" ||
      !storedHash
    ) {
      throw new EventRegistrationWindowError(
        "EVENT_REGISTRATION_WINDOW_INVALID",
        "Canonical registration activation metadata is incomplete.",
      );
    }
    const activationAudits = await transaction.query<SqlRow>(
      `select
         audit_id, actor_id, aggregate_type, aggregate_id, after_payload,
         evidence_ids, occurred_at
       from event_ops_audit_log
       where workspace_id = $1
         and event_id = $2
         and action = 'registration_migration_activated'
       order by audit_id`,
      [workspaceId, eventId],
    );
    const activationAudit = activationAudits.rows[0];
    if (activationAudits.rows.length !== 1 || !activationAudit) {
      throw new EventRegistrationWindowError(
        "EVENT_REGISTRATION_WINDOW_INVALID",
        "Canonical registration activation audit identity is missing or ambiguous.",
      );
    }
    if (
      !validateCanonicalRegistrationActivationAudit({
        audit: activationAudit,
        count: storedCount,
        eventId,
        hash: storedHash,
        migratedAt: eventRow.registration_migrated_at,
      })
    ) {
      throw new EventRegistrationWindowError(
        "EVENT_REGISTRATION_WINDOW_INVALID",
        "Canonical registration activation audit does not match the immutable migration baseline.",
      );
    }
    return { count: storedCount, hash: storedHash, state: "canonical" };
  }

  const deadline = migrationProfileDeadline(
    eventId,
    eventRow,
    registrationMigrationOptions,
  );

  await transaction.query(
    `
      update event_ops_events
      set registration_migration_state = 'importing',
        revision = revision + 1,
        updated_at = statement_timestamp()
      where workspace_id = $1 and event_id = $2
    `,
    [workspaceId, eventId],
  );
  const existing = await transaction.query<{ count: string }>(
    `
      select count(*)::text as count
      from event_ops_membership_heads
      where workspace_id = $1 and event_id = $2
    `,
    [workspaceId, eventId],
  );
  if (Number(existing.rows[0]?.count ?? -1) !== 0) {
    throw new EventRegistrationWindowError(
      "EVENT_REGISTRATION_WINDOW_INVALID",
      "Canonical registration activation found unverified shadow records.",
    );
  }

  const window = {
    profile_edit_deadline_at: deadline.profileEditDeadlineAt,
  };
  const migratedAt = timestamp(eventRow.db_now, "db_now");
  for (const registration of ordered) {
    const stages = legacyMembershipStages(registration);
    for (const [index, stage] of stages.entries()) {
      await appendRegistrationVersion({
        effectiveAt: stage.effectiveAt,
        eventId,
        interviewResponses:
          index === 0
            ? registration.participantProfile.interviewResponses
            : undefined,
        membershipVersion: index + 1,
        observedAt: migratedAt,
        profileChanged: index === 0,
        profileEffectiveAt: registration.participantProfile.updatedAt,
        profileVersion: 1,
        registration: stage.registration,
        transaction,
        window,
        workspaceId,
      });
    }
  }

  const verification = await transaction.query<{
    head_count: string;
    orphan_count: string;
  }>(
    `
      select
        count(*)::text as head_count,
        count(*) filter (
          where membership_version.actor_id is null
            or profile_version.participant_id is null
        )::text as orphan_count
      from event_ops_membership_heads membership_head
      left join event_ops_membership_versions membership_version
        on membership_version.workspace_id = membership_head.workspace_id
        and membership_version.event_id = membership_head.event_id
        and membership_version.actor_id = membership_head.actor_id
        and membership_version.membership_version = membership_head.membership_version
      left join event_ops_profile_versions profile_version
        on profile_version.workspace_id = membership_head.workspace_id
        and profile_version.event_id = membership_head.event_id
        and profile_version.participant_id = membership_head.participant_id
        and profile_version.profile_version = membership_head.profile_version
      where membership_head.workspace_id = $1
        and membership_head.event_id = $2
    `,
    [workspaceId, eventId],
  );
  if (
    Number(verification.rows[0]?.head_count ?? -1) !== ordered.length ||
    Number(verification.rows[0]?.orphan_count ?? -1) !== 0
  ) {
    throw new EventRegistrationWindowError(
      "EVENT_REGISTRATION_WINDOW_INVALID",
      "Canonical registration activation failed count or orphan verification.",
    );
  }
  await transaction.query(
    `
      update event_ops_events
      set registration_migration_state = 'canonical',
        registration_migration_count = $3,
        registration_migration_hash = $4,
        registration_migrated_at = $5,
        revision = revision + 1,
        updated_at = $5
      where workspace_id = $1 and event_id = $2
        and registration_migration_state = 'importing'
    `,
    [workspaceId, eventId, ordered.length, migrationHash, migratedAt],
  );
  await transaction.query(
    `
      insert into event_ops_audit_log (
        workspace_id, audit_id, event_id, actor_id, action,
        aggregate_type, aggregate_id, before_payload, after_payload,
        evidence_ids, occurred_at
      ) values (
        $1, $2, $3, null, 'registration_migration_activated',
        'event', $3, null, $4::jsonb, $5::text[], $6
      )
    `,
    [
      workspaceId,
      `audit:registration-migration:${encodeURIComponent(eventId)}:${migrationHash}`,
      eventId,
      JSON.stringify({
        contractVersion: 2,
        count: ordered.length,
        hash: migrationHash,
        profileDeadlineAt: deadline.profileEditDeadlineAt,
        profileDeadlineEvidenceId: deadline.evidenceId,
        profileDeadlineReason: deadline.reason,
        profileDeadlineSource: deadline.source,
      }),
      [deadline.evidenceId],
      migratedAt,
    ],
  );
  return {
    count: ordered.length,
    hash: migrationHash,
    state: "canonical" as const,
  };
}

export async function activateCanonicalRegistrationsWithExecutor(input: {
  eventId: string;
  executor: EventOperationsSqlExecutor;
  registrationMigrationOptions?: CanonicalRegistrationMigrationOptions;
  registrations: readonly EventRegistration[];
  workspaceId: string;
}): Promise<{ count: number; hash: string; state: "canonical" }> {
  return activatePreparedCanonicalRegistrationsWithExecutor({
    eventId: input.eventId,
    executor: input.executor,
    prepared: prepareCanonicalRegistrationActivation(
      input.eventId,
      input.registrations,
    ),
    registrationMigrationOptions: input.registrationMigrationOptions,
    workspaceId: input.workspaceId,
  });
}

export function createPostgresCanonicalRegistrationMethods({
  client,
  workspaceId,
}: EventOperationsPostgresRuntime): CanonicalRegistrationMethods {
  return {
    async activateCanonicalRegistrations(
      eventId,
      registrations,
      registrationMigrationOptions,
    ) {
      const prepared = prepareCanonicalRegistrationActivation(
        eventId,
        registrations,
      );
      return client.transaction((transaction) =>
        activatePreparedCanonicalRegistrationsWithExecutor({
          eventId,
          executor: transaction,
          prepared,
          registrationMigrationOptions,
          workspaceId,
        }),
      );
    },

    async cancelCanonicalRegistration({ eventId, userId }) {
      return client.transaction(async (transaction) => {
        // Sprint 0113: event head tables carry sync_revision (strict trigger); take the commit-order lock first.
        await acquireSyncCommitOrderLock(transaction);
        await transaction.query(
          `select pg_advisory_xact_lock(hashtextextended($1, 0))`,
          [`event-operations-registration:${workspaceId}:${eventId}:${userId}`],
        );
        // Cancelling existing membership does not write a profile or enroll a
        // new participant. Lock its canonical event without requiring a new
        // registration window; retain lifecycle and migration restrictions.
        const scope = await transaction.query<{ db_now: Date | string }>(
          `select statement_timestamp() as db_now from event_ops_events
           where workspace_id = $1 and event_id = $2
             and lifecycle_state_v2 = 'published'
             and registration_migration_state = 'canonical'
           for share`,
          [workspaceId, eventId],
        );
        if (!scope.rows[0]) {
          throw new EventRegistrationWindowError(
            "EVENT_REGISTRATION_CONFIGURATION_REQUIRED",
            "The published canonical event is unavailable; no registration was changed.",
          );
        }
        const existing = await getRegistrationWith(
          transaction,
          workspaceId,
          eventId,
          userId,
        );
        if (!existing || existing.status === "cancelled") return existing;
        const versions = await currentVersions(
          transaction,
          workspaceId,
          eventId,
          userId,
        );
        const committed = await transaction.query<SqlRow>(
          `select membership.late_registration
           from event_ops_membership_versions membership
           where membership.workspace_id = $1 and membership.event_id = $2
             and membership.actor_id = $3 and membership.membership_version = $4`,
          [workspaceId, eventId, userId, versions.membershipVersion],
        );
        if (typeof committed.rows[0]?.late_registration !== "boolean") {
          throw new Error("Canonical cancellation requires its committed membership late flag.");
        }
        const updatedAt = timestamp(scope.rows[0].db_now, "db_now");
        return appendCanonicalMembershipVersion({
          admissionApplicationVersion: null,
          executor: transaction,
          origin: "legacy_registration",
          membershipVersion: versions.membershipVersion + 1,
          profileChanged: false,
          lateRegistration: committed.rows[0].late_registration,
          profileEditDeadlineAt: null,
          profileVersion: versions.profileVersion,
          registration: {
            ...existing,
            cancelledAt: updatedAt,
            sideEffects: noSideEffects(),
            status: "cancelled",
            updatedAt,
          },
          workspaceId,
        });
      });
    },

    getCanonicalRegistration(eventId, userId) {
      return getRegistrationWith(client, workspaceId, eventId, userId);
    },

    async getCanonicalRegistrationStatus(eventId, userId) {
      const result = await client.query<SqlRow>(
        `${registrationStatusSelect()}
         where membership_head.workspace_id = $1
           and membership_head.event_id = $2
           and membership_head.actor_id = $3`,
        [workspaceId, eventId, userId],
      );
      return result.rows[0] ? registrationStatusFromRow(result.rows[0]) : null;
    },

    async listCanonicalRegistrations(eventId) {
      return listCanonicalRegistrationsWithExecutor({
        eventId,
        executor: client,
        workspaceId,
      });
    },

    async listCanonicalRegistrationsForDisplay(eventId) {
      const result = await client.query<SqlRow>(
        `${registrationSelect(`,
      ${profileNameSql("membership_head.workspace_id", "membership_head.actor_id")} as profile_name`)}
         where membership_head.workspace_id = $1
           and membership_head.event_id = $2
         order by membership_head.participant_id`,
        [workspaceId, eventId],
      );
      return result.rows.map((row) => {
        const registration = registrationFromRow(row);
        const name = typeof row.profile_name === "string" ? row.profile_name.trim() : "";
        return name
          ? { ...registration, participantProfile: { ...registration.participantProfile, displayName: name } }
          : registration;
      });
    },

    async listCanonicalRosterEntries(eventId, fields) {
      // Not gated, like the full read it replaces.
      const result = await client.query<SqlRow>(registrationRosterSelect(fields), [
        workspaceId,
        eventId,
      ]);
      if (result.rows.some((row) => row.k === "invalid")) {
        throw new Error("Canonical event registration rows contain invalid data.");
      }
      return result.rows.map((row) =>
        rosterEntryFromRow(row as unknown as RosterEntryRow, fields),
      );
    },

    async listCanonicalRosterEntriesForEvents(eventIds, fields) {
      const ids = [...new Set(eventIds.filter(Boolean))];
      const byEvent = new Map<string, EventRegistrationRosterEntry[]>();
      if (ids.length === 0) return byEvent;
      // Same enrollment test as the window provider's getEnrollment: only a
      // `canonical` migration state reads canonical heads.
      const canonical = await client.query<SqlRow>(
        `select event_id from event_ops_events
          where workspace_id = $1 and event_id = any($2::text[])
            and registration_migration_state = 'canonical'`,
        [workspaceId, ids],
      );
      const canonicalIds = canonical.rows.map((row) => String(row.event_id));
      for (const id of canonicalIds) byEvent.set(id, []);
      if (canonicalIds.length === 0) return byEvent;
      const result = await client.query<SqlRow>(registrationRosterSelect(fields, true), [workspaceId, canonicalIds]);
      if (result.rows.some((row) => row.k === "invalid")) {
        throw new Error("Canonical event registration rows contain invalid data.");
      }
      for (const row of result.rows) {
        byEvent.get(String(row.roster_event_id))?.push(rosterEntryFromRow(row as unknown as RosterEntryRow, fields));
      }
      return byEvent;
    },

    async listCanonicalRegistrationsForUser(userId, eventIds) {
      if (eventIds.length === 0) return [];
      const result = await client.query<SqlRow>(
        `${registrationSelect()}
         where membership_head.workspace_id = $1
           and membership_head.actor_id = $2
           and membership_head.event_id = any($3::text[])
         order by membership_head.event_id`,
        [workspaceId, userId, [...new Set(eventIds)]],
      );
      return result.rows.map(registrationFromRow);
    },

    async listCanonicalRegistrationStatusesForUser(userId, eventIds) {
      if (eventIds.length === 0) return [];
      const result = await client.query<SqlRow>(
        `${registrationStatusSelect()}
         where membership_head.workspace_id = $1
           and membership_head.actor_id = $2
           and membership_head.event_id = any($3::text[])
         order by membership_head.event_id`,
        [workspaceId, userId, [...new Set(eventIds)]],
      );
      return result.rows.map(registrationStatusFromRow);
    },

    async listPublishedCanonicalRegistrationStatusesForUser(userId, window) {
      // W0041: published events are joined here (same test as the catalogue's
      // lifecycle_state_v2 = 'published'); every joined row keeps the W28-4 A
      // validity verdict, so a damaged cancelled row still rejects.
      // Agent v2 fix: with a window, only the events starting in it (the agent's agenda reads only the window it asked for).
      const values: unknown[] = [workspaceId, userId];
      const bounds = [
        window?.from ? `and published_event.starts_at >= $${values.push(window.from)}::timestamptz` : "",
        window?.to ? `and published_event.starts_at < $${values.push(window.to)}::timestamptz` : "",
        // Agent v3b: a word search matches in SQL, so only the matching registrations are read
        ...(window?.words ?? []).filter((word) => word.trim()).map((word) => `and strpos(lower(concat_ws(' ', published_event.title, published_event.venue, published_event.description)), lower($${values.push(word.trim())})) > 0`),
      ].filter(Boolean).map((line) => `\n           ${line}`).join("");
      const result = await client.query<SqlRow>(
        `${registrationStatusSelect()}
         join event_ops_events published_event
           on published_event.workspace_id = membership_head.workspace_id
           and published_event.event_id = membership_head.event_id
           and published_event.lifecycle_state_v2 = 'published'
         where membership_head.workspace_id = $1
           and membership_head.actor_id = $2${bounds}
         order by membership_head.event_id`,
        values,
      );
      return result.rows.map(registrationStatusFromRow);
    },

    async registerCanonicalParticipant({
      answers,
      displayName,
      eventId,
      interviewResponses,
      questionSetHash,
      questionSetVersion,
      userId,
    }: RegisterForEventInput) {
      return client.transaction(async (transaction) => {
        // Sprint 0113: event head tables carry sync_revision (strict trigger); take the commit-order lock first.
        await acquireSyncCommitOrderLock(transaction);
        const window = await lockRegistrationScope(
          transaction,
          workspaceId,
          eventId,
          userId,
        );
        const existing = await getRegistrationWith(
          transaction,
          workspaceId,
          eventId,
          userId,
        );
        const normalizedAnswers = normalizeEventParticipantAnswers(answers);
        const normalizedResponseAnswers = interviewResponses?.length
          ? normalizeEventParticipantAnswers(
              answersFromProfileResponses(interviewResponses),
            )
          : null;
        if (
          normalizedResponseAnswers &&
          !eventParticipantAnswersEqual(
            normalizedAnswers,
            normalizedResponseAnswers,
          )
        ) {
          throw new EventRegistrationWindowError(
            "EVENT_REGISTRATION_WINDOW_INVALID",
            "Verified interview responses do not match the submitted participant answers.",
          );
        }
        const normalizedDisplayName = displayName?.trim() || undefined;
        const suppliedQuestionSetVersion =
          typeof questionSetVersion === "number" &&
          Number.isSafeInteger(questionSetVersion) &&
          questionSetVersion > 0
            ? questionSetVersion
            : undefined;
        const suppliedQuestionSetHash =
          typeof questionSetHash === "string" && questionSetHash.trim()
            ? questionSetHash.trim()
            : undefined;
        const responseSnapshotUpgrade = Boolean(
          interviewResponses?.length &&
            !existing?.participantProfile.interviewResponses?.length,
        );
        const profileChanged = existing
          ? !eventParticipantAnswersEqual(
              existing.participantProfile.answers,
              normalizedAnswers,
            ) ||
            Boolean(
              normalizedDisplayName &&
                normalizedDisplayName !== existing.participantProfile.displayName,
            ) ||
            responseSnapshotUpgrade ||
            Boolean(
              (suppliedQuestionSetVersion !== undefined || suppliedQuestionSetHash) &&
                (existing.participantProfile.questionSetVersion !== suppliedQuestionSetVersion ||
                  existing.participantProfile.questionSetHash !== suppliedQuestionSetHash),
            )
          : Object.keys(normalizedAnswers).length > 0 ||
            Boolean(normalizedDisplayName) ||
            suppliedQuestionSetVersion !== undefined ||
            Boolean(suppliedQuestionSetHash);
        if (
          existing?.status === "rsvped" &&
          !profileChanged
        ) {
          return existing;
        }

        const dbNow = timestamp(window.db_now, "db_now");
        const responseAnsweredAts = (interviewResponses ?? []).map((response) =>
          strictIsoTimestamp(response.answeredAt, "interviewResponses.answeredAt"),
        );
        if (
          responseAnsweredAts.some(
            (answeredAt) => Date.parse(answeredAt) > Date.parse(dbNow),
          )
        ) {
          throw new EventRegistrationWindowError(
            "EVENT_REGISTRATION_WINDOW_INVALID",
            "Verified interview response timestamps must fall within the participant profile timeline.",
          );
        }
        const profileDeadline = timestamp(
          window.profile_edit_deadline_at,
          "profile_edit_deadline_at",
        );
        const registrationCutoff = timestamp(
          window.registration_cutoff_at,
          "registration_cutoff_at",
        );
        if (Date.parse(dbNow) >= Date.parse(profileDeadline) && profileChanged) {
          throw new EventRegistrationWindowError(
            "EVENT_REGISTRATION_PROFILE_EDIT_DEADLINE_PASSED",
            "The event profile editing deadline has passed; matching-profile answers can no longer be changed.",
          );
        }
        if (Date.parse(dbNow) >= Date.parse(registrationCutoff)) {
          throw new EventRegistrationWindowError(
            "EVENT_REGISTRATION_CUTOFF_PASSED",
            "The event registration cutoff has passed; new registrations and reactivations are closed.",
          );
        }

        const versions = await currentVersions(
          transaction,
          workspaceId,
          eventId,
          userId,
        );
        const participantProfileId =
          existing?.participantProfileId ??
          stableParticipantProfileId(eventId, userId);
        const registration: EventRegistration = existing
          ? {
              ...existing,
              cancelledAt: null,
              participantProfile: profileChanged
                ? {
                    ...existing.participantProfile,
                    answers: normalizedAnswers,
                    displayName:
                      normalizedDisplayName ??
                      existing.participantProfile.displayName,
                    interviewResponses:
                      interviewResponses?.length
                        ? clone(interviewResponses)
                        : eventParticipantAnswersEqual(
                              existing.participantProfile.answers,
                              normalizedAnswers,
                            )
                          ? existing.participantProfile.interviewResponses
                          : undefined,
                    questionSetHash:
                      suppliedQuestionSetHash ?? existing.participantProfile.questionSetHash,
                    questionSetVersion:
                      suppliedQuestionSetVersion ?? existing.participantProfile.questionSetVersion,
                    updatedAt: dbNow,
                  }
                : existing.participantProfile,
              reactivatedAt:
                existing.status === "cancelled"
                  ? dbNow
                  : existing.reactivatedAt,
              sideEffects: noSideEffects(),
              status: "rsvped",
              updatedAt: dbNow,
            }
          : {
              cancelledAt: null,
              eventId,
              id: stableRegistrationId(eventId, userId),
              participantProfile: {
                answers: normalizedAnswers,
                createdAt: dbNow,
                displayName: normalizedDisplayName,
                eventId,
                id: participantProfileId,
                interviewResponses: interviewResponses?.length
                  ? clone(interviewResponses)
                  : undefined,
                questionSetHash: suppliedQuestionSetHash,
                questionSetVersion: suppliedQuestionSetVersion,
                updatedAt: dbNow,
                userId,
              },
              participantProfileId,
              reactivatedAt: null,
              registeredAt: dbNow,
              sideEffects: noSideEffects(),
              status: "rsvped",
              updatedAt: dbNow,
              userId,
            };
        const shouldAppendProfile = !existing || profileChanged;
        const answersUnchanged = existing
          ? eventParticipantAnswersEqual(
              existing.participantProfile.answers,
              normalizedAnswers,
            )
          : false;
        return appendRegistrationVersion({
          copyResponsesFromProfileVersion:
            shouldAppendProfile &&
            answersUnchanged &&
            !interviewResponses?.length
              ? versions.profileVersion
              : undefined,
          eventId,
          interviewResponses: interviewResponses ?? undefined,
          membershipVersion: versions.membershipVersion + 1,
          profileChanged: shouldAppendProfile,
          profileVersion: shouldAppendProfile
            ? versions.profileVersion + 1
            : versions.profileVersion,
          registration,
          transaction,
          window,
          workspaceId,
        });
      });
    },

    async seedCanonicalRegistration(value) {
      return client.transaction(async (transaction) => {
        // Sprint 0113: event head tables carry sync_revision (strict trigger); take the commit-order lock first.
        await acquireSyncCommitOrderLock(transaction);
        const window = await lockRegistrationScope(
          transaction,
          workspaceId,
          value.eventId,
          value.userId,
        );
        const existing = await getRegistrationWith(
          transaction,
          workspaceId,
          value.eventId,
          value.userId,
        );
        if (existing) return existing;
        return appendRegistrationVersion({
          eventId: value.eventId,
          interviewResponses: value.participantProfile.interviewResponses,
          membershipVersion: 1,
          profileChanged: true,
          profileVersion: 1,
          registration: clone(value),
          transaction,
          window,
          workspaceId,
        });
      });
    },
  };
}
