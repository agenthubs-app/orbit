import assert from "node:assert/strict";
import test from "node:test";

import type { EventOperationsAiProvider } from "../../features/events/event-operations/contract";
import type { EventAccessCapability } from "../../features/events/event-access/contract";
import { createEventOperationsEngine } from "../../features/events/event-operations/engine";
import { createMemoryEventOperationsRepository } from "../../features/events/event-operations/storage/memory-repository";
import { createEventOperationsService } from "../../features/events/event-operations/service";
import {
  createEventRegistrationService,
  createMemoryEventRegistrationProvider,
} from "../../features/events/registration/service";

const eventId = "event:operations-service";
const organizerActorId = "actor:organizer";
type OperationsCapability = EventAccessCapability;

const unusedAiProvider: EventOperationsAiProvider = {
  async generateGroupingFeatures() {
    return {
      error: { code: "AI_UNAVAILABLE", message: "not used" },
      success: false,
    };
  },
  async generateRecommendations() {
    return {
      error: { code: "AI_UNAVAILABLE", message: "not used" },
      success: false,
    };
  },
  async generateTableContent() {
    return {
      error: { code: "AI_UNAVAILABLE", message: "not used" },
      success: false,
    };
  },
};

async function createHarness(extra: { onSelfCheckedIn?: (input: { actorId: string; eventId: string }) => Promise<void>; onParticipantCheckedIn?: (input: { actorId: string; eventId: string; kind: "staff" }) => Promise<void> } = {}) {
  let timestamp = "2026-08-02T09:15:00.000Z";
  const capabilitiesByActor = new Map<string, Set<OperationsCapability>>([
    [
      organizerActorId,
      new Set([
        "check_in.roster.read_limited",
        "check_in.roster.write",
        "operations.configure",
        "operations.read_sensitive",
        "generation.publish",
        "generation.run",
      ]),
    ],
  ]);
  const revokeConfigureAfterServiceCheck = new Set<string>();
  const revokeLimitedRosterAfterServiceCheck = new Set<string>();
  const revokeGenerationAfterServiceCheck = new Set<string>();
  const repository = createMemoryEventOperationsRepository({
    canAuthorizeGeneration: (input) =>
      capabilitiesByActor
        .get(input.actingActorId)
        ?.has(input.capability) ?? false,
    canConfigureEvent: (input) =>
      capabilitiesByActor
        .get(input.actorId)
        ?.has("operations.configure") ?? false,
    canReadLimitedCheckInRoster: (input) =>
      capabilitiesByActor
        .get(input.actorId)
        ?.has("check_in.roster.read_limited") ?? false,
    now: () => timestamp,
  });
  const repositoryCalls: string[] = [];
  const workerWakeReasons: string[] = [];
  const observedRepository = new Proxy(repository, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver);
      if (typeof value !== "function") return value;
      return (...args: unknown[]) => {
        repositoryCalls.push(String(property));
        return Reflect.apply(value, target, args);
      };
    },
  });
  const registrationService = createEventRegistrationService({
    now: () => "2026-08-01T06:00:00.000Z",
    provider: createMemoryEventRegistrationProvider(),
  });
  const people = [
    {
      actorId: "actor:akira",
      displayName: "Akira Mori",
      answers: {
        positioning: "Founder @ Kintsugi Robotics",
        industry: "industrial AI",
        targetAttendees: "manufacturing operators",
        valueOffered: "factory computer vision deployments",
        desiredOutcome: "find a pilot design partner",
        energyStyle: "structured, small group",
        experienceHighlight: "scaled quality inspection across 12 factories",
        followUpPreference: "ja, en",
      },
    },
    {
      actorId: "actor:mei",
      displayName: "Mei Lin",
      answers: {
        positioning: "Director @ Blue Harbor Climate",
        industry: "climate finance",
        targetAttendees: "enterprise sustainability leaders",
        valueOffered: "transition-risk underwriting models",
        desiredOutcome: "compare procurement blockers",
        energyStyle: "energetic workshop",
        experienceHighlight: "launched a cross-border climate credit fund",
        followUpPreference: "zh, en",
      },
    },
    {
      actorId: "actor:sora",
      displayName: "Sora Tanaka",
      answers: {
        positioning: "Researcher @ Independent",
        industry: "healthcare",
        desiredOutcome: "learn what evidence buyers trust",
      },
    },
  ] as const;
  for (const person of people) {
    await registrationService.register({
      answers: person.answers,
      displayName: person.displayName,
      eventId,
      userId: person.actorId,
    });
  }
  const engine = createEventOperationsEngine({
    aiProvider: unusedAiProvider,
    now: () => timestamp,
    repository,
    token: () => "lease:test",
  });
  const registeredActors = new Set<string>(people.map((person) => person.actorId));
  const service = createEventOperationsService({
    access: {
      async requireCapability(input) {
        if (
          input.eventId !== eventId ||
          !capabilitiesByActor.get(input.actorId)?.has(input.capability)
        ) {
          throw new Error("denied");
        }
        if (
          input.capability === "check_in.roster.read_limited" &&
          revokeLimitedRosterAfterServiceCheck.delete(input.actorId)
        ) {
          capabilitiesByActor
            .get(input.actorId)
            ?.delete("check_in.roster.read_limited");
        }
        if (
          input.capability === "operations.configure" &&
          revokeConfigureAfterServiceCheck.delete(input.actorId)
        ) {
          capabilitiesByActor
            .get(input.actorId)
            ?.delete("operations.configure");
        }
        if (
          (input.capability === "generation.run" ||
            input.capability === "generation.publish") &&
          revokeGenerationAfterServiceCheck.delete(input.actorId)
        ) {
          capabilitiesByActor.get(input.actorId)?.delete(input.capability);
        }
      },
      async isOrganizer(input) {
        return input.eventId === eventId && input.actorId === organizerActorId;
      },
      async isRegistered(input) {
        return input.eventId === eventId && registeredActors.has(input.actorId as never);
      },
    },
    engine,
    eventSchedule: {
      async getCanonicalSchedule({ eventId: requestedEventId }) {
        return requestedEventId === eventId
          ? {
              endsAt: "2026-08-02T12:00:00.000Z",
              startsAt: "2026-08-02T09:30:00.000Z",
            }
          : null;
      },
    },
    now: () => timestamp,
    notifyWorker: async ({ reason }) => {
      workerWakeReasons.push(reason);
    },
    ...(extra.onSelfCheckedIn ? { onSelfCheckedIn: extra.onSelfCheckedIn } : {}),
    ...(extra.onParticipantCheckedIn ? { onParticipantCheckedIn: extra.onParticipantCheckedIn } : {}),
    registrationService,
    repository: observedRepository,
  });
  await service.configure({
    actorId: organizerActorId,
    configuration: {
      checkInOpensAt: "2026-08-02T09:00:00.000Z",
      eventEndsAt: "2026-08-02T12:00:00.000Z",
      eventId,
      eventStartsAt: "2026-08-02T09:30:00.000Z",
      maxAttemptsPerTask: 2,
      profileEditDeadlineAt: "2026-08-02T08:00:00.000Z",
      recommendationCount: 3,
      registrationCutoffAt: "2026-08-02T09:00:00.000Z",
      resultsAvailableAt: "2026-08-02T09:20:00.000Z",
      roundOneStartsAt: "2026-08-02T10:00:00.000Z",
      roundTwoStartsAt: "2026-08-02T11:00:00.000Z",
      shardSize: 2,
      tableSize: 4,
    },
  });
  return {
    grantAdminCapability(actorId: string) {
      const capabilities = capabilitiesByActor.get(actorId) ?? new Set();
      capabilities.add("operations.read_sensitive");
      capabilitiesByActor.set(actorId, capabilities);
    },
    grantConfigureCapability(actorId: string) {
      const capabilities = capabilitiesByActor.get(actorId) ?? new Set();
      capabilities.add("operations.configure");
      capabilitiesByActor.set(actorId, capabilities);
    },
    grantGenerationCapabilities(actorId: string) {
      const capabilities = capabilitiesByActor.get(actorId) ?? new Set();
      capabilities.add("generation.publish");
      capabilities.add("generation.run");
      capabilitiesByActor.set(actorId, capabilities);
    },
    grantCheckInCapability(actorId: string) {
      const capabilities = capabilitiesByActor.get(actorId) ?? new Set();
      capabilities.add("check_in.roster.read_limited");
      capabilities.add("check_in.roster.write");
      capabilitiesByActor.set(actorId, capabilities);
    },
    repository,
    repositoryCallCount() {
      return repositoryCalls.length;
    },
    workerWakeReasons() {
      return [...workerWakeReasons];
    },
    revokeLimitedRosterOnNextRepositoryRead(actorId: string) {
      revokeLimitedRosterAfterServiceCheck.add(actorId);
    },
    revokeConfigureOnNextRepositoryWrite(actorId: string) {
      revokeConfigureAfterServiceCheck.add(actorId);
    },
    revokeGenerationOnNextRepositoryOperation(actorId: string) {
      revokeGenerationAfterServiceCheck.add(actorId);
    },
    service,
    markRegistered(actorId: string) {
      registeredActors.add(actorId);
    },
    setTimestamp(value: string) {
      timestamp = value;
    },
  };
}

test("admin workspace enforces capability before repository reads and admits an operations delegate", async () => {
  const harness = await createHarness();
  const beforeDeniedRequest = harness.repositoryCallCount();

  await assert.rejects(
    () =>
      harness.service.adminWorkspace({
        actorId: "actor:unauthorized",
        eventId,
      }),
    /denied/u,
  );
  assert.equal(harness.repositoryCallCount(), beforeDeniedRequest);

  harness.grantAdminCapability("actor:operations-delegate");
  const workspace = await harness.service.adminWorkspace({
    actorId: "actor:operations-delegate",
    eventId,
  });
  assert.equal(workspace.metrics.participantCount, 3);
  assert.ok(harness.repositoryCallCount() > beforeDeniedRequest);
});

test("event configuration preserves the owner and fails closed when delegated capability is revoked between layers", async () => {
  const harness = await createHarness();
  const current = await harness.repository.getConfiguration(eventId);
  assert.ok(current);
  const { organizerActorId: _owner, updatedAt: _updatedAt, ...configuration } =
    current;

  const delegate = "actor:operations-configure";
  harness.grantConfigureCapability(delegate);
  const saved = await harness.service.configure({
    actorId: delegate,
    configuration: {
      ...configuration,
      recommendationCount: configuration.recommendationCount + 1,
    },
  });
  assert.equal(saved.organizerActorId, organizerActorId);
  assert.equal(
    saved.recommendationCount,
    configuration.recommendationCount + 1,
  );

  const revokedDelegate = "actor:revoked-configure";
  harness.grantConfigureCapability(revokedDelegate);
  harness.revokeConfigureOnNextRepositoryWrite(revokedDelegate);
  await assert.rejects(
    () =>
      harness.service.configure({
        actorId: revokedDelegate,
        configuration,
      }),
    /configuration access is denied/u,
  );
});

test("event operations reject a schedule that diverges from the canonical published event", async () => {
  const harness = await createHarness();
  const current = await harness.repository.getConfiguration(eventId);
  assert.ok(current);
  const { organizerActorId: _owner, updatedAt: _updatedAt, ...configuration } =
    current;

  await assert.rejects(
    () =>
      harness.service.configure({
        actorId: organizerActorId,
        configuration: {
          ...configuration,
          eventStartsAt: "2026-08-02T09:31:00.000Z",
        },
      }),
    /canonical published event schedule/u,
  );
});

test("generation start preserves the owner and fails closed when delegated capability is revoked between layers", async () => {
  const harness = await createHarness();
  const delegate = "actor:operations-generation";
  harness.grantGenerationCapabilities(delegate);

  const generated = await harness.service.startGeneration({
    actorId: delegate,
    eventId,
    idempotencyKey: "delegate-generation",
  });
  assert.equal(generated.organizerActorId, organizerActorId);
  assert.deepEqual(harness.workerWakeReasons(), ["generation"]);

  harness.revokeGenerationOnNextRepositoryOperation(delegate);
  await assert.rejects(
    () =>
      harness.service.startGeneration({
        actorId: delegate,
        eventId,
        idempotencyKey: "revoked-between-layers",
      }),
    /Event generation access is denied/u,
  );
  assert.equal(
    await harness.repository.findGenerationByIdempotencyKey(
      eventId,
      "revoked-between-layers",
    ),
    null,
  );
});

test("attendee workspace exposes the real registration directory and a real idempotent check-in", async () => {
  const harness = await createHarness();
  const before = await harness.service.attendeeWorkspace({
    actorId: "actor:akira",
    eventId,
  });
  assert.equal(before.directory.length, 3);
  assert.equal(before.directory[0].displayName, "Akira Mori");
  assert.equal(before.resultsState, "locked");
  assert.equal(before.checkInAvailable, true);

  const first = await harness.service.checkIn({
    actorId: "actor:akira",
    eventId,
  });
  const repeated = await harness.service.checkIn({
    actorId: "actor:akira",
    eventId,
  });
  assert.deepEqual(repeated, first);
  assert.equal(
    (await harness.service.attendeeWorkspace({ actorId: "actor:akira", eventId }))
      .checkIn?.checkedInAt,
    "2026-08-02T09:15:00.000Z",
  );

  harness.setTimestamp("2026-08-02T12:30:00.000Z");
  await assert.rejects(
    () => harness.service.checkIn({ actorId: "actor:mei", eventId }),
    /outside its configured time window/u,
  );
});

test("R24 review M4: a self check-in tells the plan (best effort); a failing plan hook never fails the check-in", async (t) => {
  const seen: Array<{ actorId: string; eventId: string }> = [];
  const harness = await createHarness({ onSelfCheckedIn: async (input) => { seen.push(input); } });
  const checkIn = await harness.service.checkIn({ actorId: "actor:akira", eventId });
  assert.deepEqual(seen, [{ actorId: "actor:akira", eventId }]);
  assert.equal(checkIn.actorId, "actor:akira");

  const errors: string[] = [];
  t.mock.method(console, "error", (line: string) => errors.push(line));
  const failing = await createHarness({ onSelfCheckedIn: async () => { throw new Error("plans down"); } });
  const ok = await failing.service.checkIn({ actorId: "actor:akira", eventId });
  assert.equal(ok.actorId, "actor:akira");
  assert.equal(JSON.parse(errors[0]!).event, "event_operations_plan_attendance_failed");
});

// R26 staff-checkin-plan-score（R26-04，DESIGN §6.3）：代签成功 → 按参加者的 actor 通知计划（与本人签到同一函数）；
// 计划侧失败不影响代签；返回值不变。重复代签由计划侧幂等（recordEventAttendanceForPlans 同场只记一次，见 plans 测试）。
test("R26-04: a staff check-in tells the plan for the participant's actor; a failing plan hook never fails the check-in", async (t) => {
  const seen: Array<{ actorId: string; eventId: string; kind: string }> = [];
  const harness = await createHarness({ onParticipantCheckedIn: async (input) => { seen.push(input); } });
  const workspace = await harness.service.adminWorkspace({ actorId: organizerActorId, eventId });
  const mei = workspace.participants.find((participant) => participant.actorId === "actor:mei");
  assert.ok(mei);
  const result = await harness.service.checkInParticipant({ actorId: organizerActorId, eventId, participantId: mei.participantId });
  assert.equal(result.actorId, "actor:mei");
  assert.deepEqual(seen, [{ actorId: "actor:mei", eventId, kind: "staff" }]);

  const errors: string[] = [];
  t.mock.method(console, "error", (line: string) => errors.push(line));
  const failing = await createHarness({ onParticipantCheckedIn: async () => { throw new Error("plans down"); } });
  const failingWorkspace = await failing.service.adminWorkspace({ actorId: organizerActorId, eventId });
  const target = failingWorkspace.participants.find((participant) => participant.actorId === "actor:mei")!;
  const ok = await failing.service.checkInParticipant({ actorId: organizerActorId, eventId, participantId: target.participantId });
  assert.equal(ok.actorId, "actor:mei");
  assert.equal(JSON.parse(errors[0]!).kind, "staff");
});

test("authorized event staff can mark one participant arrived idempotently while attendees cannot", async () => {
  const harness = await createHarness();
  const workspace = await harness.service.adminWorkspace({
    actorId: organizerActorId,
    eventId,
  });
  const mei = workspace.participants.find(
    (participant) => participant.actorId === "actor:mei",
  );
  assert.ok(mei);

  const first = await harness.service.checkInParticipant({
    actorId: organizerActorId,
    eventId,
    participantId: mei.participantId,
  });
  const replay = await harness.service.checkInParticipant({
    actorId: organizerActorId,
    eventId,
    participantId: mei.participantId,
  });
  assert.deepEqual(replay, first);
  assert.equal(first.actorId, "actor:mei");
  assert.equal(first.participantId, mei.participantId);
  assert.equal(
    (
      await harness.service.adminWorkspace({
        actorId: organizerActorId,
        eventId,
      })
    ).checkIns.filter((checkIn) => checkIn.participantId === mei.participantId)
      .length,
    1,
  );

  const beforeDeniedRequest = harness.repositoryCallCount();
  await assert.rejects(
    () =>
      harness.service.checkInParticipant({
        actorId: "actor:akira",
        eventId,
        participantId: mei.participantId,
      }),
    /denied/u,
  );
  assert.equal(harness.repositoryCallCount(), beforeDeniedRequest);

  const sora = workspace.participants.find(
    (participant) => participant.actorId === "actor:sora",
  );
  assert.ok(sora);
  harness.grantCheckInCapability("actor:check-in-staff");
  const delegated = await harness.service.checkInParticipant({
    actorId: "actor:check-in-staff",
    eventId,
    participantId: sora.participantId,
  });
  assert.equal(delegated.actorId, "actor:sora");
  assert.equal(delegated.participantId, sora.participantId);
});

test("limited check-in roster rejects before repository reads and exposes only its four-field projection", async () => {
  const harness = await createHarness();
  const beforeDeniedRequest = harness.repositoryCallCount();
  await assert.rejects(
    () =>
      harness.service.getLimitedCheckInRoster({
        actorId: "actor:unauthorized",
        eventId,
      }),
    /denied/u,
  );
  assert.equal(harness.repositoryCallCount(), beforeDeniedRequest);

  harness.grantCheckInCapability("actor:check-in-staff");
  const roster = await harness.service.getLimitedCheckInRoster({
    actorId: "actor:check-in-staff",
    eventId,
  });
  assert.equal(roster.participants.length, 3);
  assert.deepEqual(Object.keys(roster).sort(), ["eventId", "participants"]);
  for (const participant of roster.participants) {
    assert.deepEqual(Object.keys(participant).sort(), [
      "checkedIn",
      "checkedInAt",
      "displayName",
      "participantId",
    ]);
  }

  const revokedActorId = "actor:revoked-between-layers";
  harness.grantCheckInCapability(revokedActorId);
  harness.revokeLimitedRosterOnNextRepositoryRead(revokedActorId);
  await assert.rejects(
    () =>
      harness.service.getLimitedCheckInRoster({
        actorId: revokedActorId,
        eventId,
      }),
    /access is denied/u,
  );
});

test("event persona stays editable past the profile deadline and becomes read-only exactly when the event ends (2026-11-28)", async () => {
  const harness = await createHarness();
  harness.setTimestamp("2026-08-02T08:00:00.000Z");
  assert.equal((await harness.service.attendeeWorkspace({ actorId: "actor:akira", eventId })).profileEditable, true);
  harness.setTimestamp("2026-08-02T12:00:00.000Z");
  assert.equal((await harness.service.attendeeWorkspace({ actorId: "actor:akira", eventId })).profileEditable, false);
});

test("business-card requests stay closed until the event starts", async () => {
  const harness = await createHarness();
  const mei = (
    await harness.service.attendeeWorkspace({ actorId: "actor:akira", eventId })
  ).directory.find((participant) => participant.actorId === "actor:mei");
  assert.ok(mei);

  await assert.rejects(
    () =>
      harness.service.createContactRequest({
        actorId: "actor:akira",
        expectedRevision: null,
        eventId,
        targetParticipantId: mei.participantId,
      }),
    /open when the event starts/u,
  );

  harness.setTimestamp("2026-08-02T09:30:00.000Z");
  const request = await harness.service.createContactRequest({
    actorId: "actor:akira",
    expectedRevision: null,
    eventId,
    targetParticipantId: mei.participantId,
  });
  assert.equal(request.status, "awaiting_target_consent");
});

test("business-card requests close 30 days after the event ends; answering an existing request still works", async () => {
  const harness = await createHarness();
  harness.setTimestamp("2026-08-20T00:00:00.000Z");
  const directory = (
    await harness.service.attendeeWorkspace({ actorId: "actor:akira", eventId })
  ).directory;
  const mei = directory.find((participant) => participant.actorId === "actor:mei");
  assert.ok(mei);
  // Within 30 days of the end (2026-08-02T12:00Z): a new request is accepted.
  const request = await harness.service.createContactRequest({
    actorId: "actor:akira",
    expectedRevision: null,
    eventId,
    targetParticipantId: mei.participantId,
  });
  assert.equal(request.status, "awaiting_target_consent");

  harness.setTimestamp("2026-09-01T12:00:00.001Z");
  const akira = directory.find((participant) => participant.actorId === "actor:akira") ??
    (await harness.service.attendeeWorkspace({ actorId: "actor:mei", eventId })).directory.find((participant) => participant.actorId === "actor:akira");
  assert.ok(akira);
  await assert.rejects(
    () =>
      harness.service.createContactRequest({
        actorId: "actor:mei",
        expectedRevision: null,
        eventId,
        targetParticipantId: akira.participantId,
      }),
    (error: unknown) =>
      (error as { code?: string }).code === "EVENT_OPERATIONS_CONTACT_REQUEST_CLOSED",
  );
  const accepted = await harness.service.respondToContactRequest({
    accept: true,
    actorId: "actor:mei",
    expectedRevision: request.revision,
    eventId,
    requestId: request.requestId,
  });
  assert.equal(accepted.status, "accepted");
});

test("business-card requests are individual and create bilateral records only after target consent", async () => {
  const harness = await createHarness();
  harness.setTimestamp("2026-08-02T09:31:00.000Z");
  const mei = (
    await harness.service.attendeeWorkspace({ actorId: "actor:akira", eventId })
  ).directory.find((participant) => participant.actorId === "actor:mei");
  assert.ok(mei);

  const request = await harness.service.createContactRequest({
    actorId: "actor:akira",
    expectedRevision: null,
    eventId,
    targetParticipantId: mei.participantId,
  });
  assert.equal(request.status, "awaiting_target_consent");
  assert.equal(request.contactId, null);

  await assert.rejects(
    () =>
      harness.service.respondToContactRequest({
        accept: true,
        actorId: "actor:akira",
        expectedRevision: request.revision,
        eventId,
        requestId: request.requestId,
      }),
    /Only the target participant/u,
  );
  const accepted = await harness.service.respondToContactRequest({
    accept: true,
    actorId: "actor:mei",
    expectedRevision: request.revision,
    eventId,
    requestId: request.requestId,
  });
  assert.equal(accepted.status, "accepted");
  assert.ok(accepted.contactId);
  const requesterView = await harness.service.attendeeWorkspace({
    actorId: "actor:akira",
    eventId,
  });
  const requesterRequest = requesterView.contactRequests.find(
    (value) => value.requestId === request.requestId,
  );
  assert.ok(requesterRequest?.contactId);
  assert.notEqual(requesterRequest.contactId, accepted.contactId);
  const sides = await harness.repository.listAcceptedRelationshipSides({ eventId, ownerActorId: "actor:akira" });
  assert.equal(sides.length, 1);
  const otherSides = await harness.repository.listAcceptedRelationshipSides({ eventId, ownerActorId: "actor:mei" });
  assert.equal(otherSides.length, 1);
  assert.equal(otherSides[0].contact.id, accepted.contactId);
  assert.equal(sides[0].contact.id, requesterRequest.contactId);
  for (const side of [...sides, ...otherSides]) {
    assert.equal(side.contact.stage, "captured");
    assert.equal(side.connection.stage, "captured");
    assert.equal(side.contact.version, 1);
    assert.equal(side.connection.version, 1);
    assert.equal(side.contact.lifecycleInitialization, "pending");
    assert.equal(side.connection.lifecycleInitialization, "pending");
    assert.equal(side.connection.suggestedActions, undefined);
    assert.equal(side.connection.relationshipStrength, undefined);
    assert.deepEqual(side.connection.valueTypes, ["community_context"]);
    assert.equal("activeGoal" in side.connection, false);
    assert.equal("nextFollowup" in side.connection, false);
  }
  sides[0].contact.stage = "active";
  await harness.service.respondToContactRequest({ accept: true, actorId: "actor:mei", expectedRevision: request.revision, eventId, requestId: request.requestId });
  assert.equal((await harness.repository.listAcceptedRelationshipSides({ eventId, ownerActorId: "actor:akira" }))[0].contact.stage, "captured");
  assert.deepEqual(await harness.repository.listAcceptedRelationshipSides({ eventId, ownerActorId: "actor:outsider" }), []);
  assert.deepEqual(Object.keys(accepted).sort(), [
    "acceptedAt",
    "contactId",
    "createdAt",
    "declinedAt",
    "eventId",
    "requestId",
    "requesterParticipantId",
    "revision",
    "status",
    "targetParticipantId",
    "updatedAt",
    "withdrawnAt",
  ]);
});

test("requesters can idempotently withdraw a pending business-card request and request again", async () => {
  const harness = await createHarness();
  harness.setTimestamp("2026-08-02T09:31:00.000Z");
  const mei = (
    await harness.service.attendeeWorkspace({ actorId: "actor:akira", eventId })
  ).directory.find((participant) => participant.actorId === "actor:mei");
  assert.ok(mei);
  const request = await harness.service.createContactRequest({
    actorId: "actor:akira",
    expectedRevision: null,
    eventId,
    targetParticipantId: mei.participantId,
  });

  await assert.rejects(
    () =>
      harness.service.withdrawContactRequest({
        actorId: "actor:mei",
        expectedRevision: request.revision,
        eventId,
        requestId: request.requestId,
      }),
    /Only the requester/u,
  );
  const withdrawn = await harness.service.withdrawContactRequest({
    actorId: "actor:akira",
    expectedRevision: request.revision,
    eventId,
    requestId: request.requestId,
  });
  assert.equal(withdrawn.status, "withdrawn");
  assert.ok(withdrawn.withdrawnAt);
  const repeated = await harness.service.withdrawContactRequest({
    actorId: "actor:akira",
    expectedRevision: request.revision,
    eventId,
    requestId: request.requestId,
  });
  assert.deepEqual(repeated, withdrawn);

  await assert.rejects(
    () =>
      harness.service.createContactRequest({
        actorId: "actor:akira",
        expectedRevision: null,
        eventId,
        targetParticipantId: mei.participantId,
      }),
    /pending business-card request|lifecycle changed/u,
    "an original create command must not reopen a withdrawn lifecycle",
  );

  const reopened = await harness.service.createContactRequest({
    actorId: "actor:akira",
    expectedRevision: withdrawn.revision,
    eventId,
    targetParticipantId: mei.participantId,
  });
  assert.equal(reopened.requestId, request.requestId);
  assert.equal(reopened.status, "awaiting_target_consent");
  assert.equal(reopened.withdrawnAt, null);
  assert.deepEqual(
    await harness.service.createContactRequest({
      actorId: "actor:akira",
      expectedRevision: withdrawn.revision,
      eventId,
      targetParticipantId: mei.participantId,
    }),
    reopened,
    "retrying the same reopen command is idempotent",
  );

  await assert.rejects(
    () =>
      harness.service.withdrawContactRequest({
        actorId: "actor:akira",
        expectedRevision: request.revision,
        eventId,
        requestId: request.requestId,
      }),
    /pending business-card request|lifecycle changed/u,
    "a delayed withdrawal from the earlier lifecycle must not withdraw the reopened request",
  );
});

test("declined business-card requests never create contacts or evidence", async () => {
  const harness = await createHarness();
  harness.setTimestamp("2026-08-02T09:31:00.000Z");
  const sora = (
    await harness.service.attendeeWorkspace({ actorId: "actor:akira", eventId })
  ).directory.find((participant) => participant.actorId === "actor:sora");
  assert.ok(sora);
  const request = await harness.service.createContactRequest({
    actorId: "actor:akira",
    expectedRevision: null,
    eventId,
    targetParticipantId: sora.participantId,
  });
  const declined = await harness.service.respondToContactRequest({
    accept: false,
    actorId: "actor:sora",
    expectedRevision: request.revision,
    eventId,
    requestId: request.requestId,
  });
  assert.equal(declined.status, "declined");
  assert.equal(declined.contactId, null);
});

test("publication membership stays stable while attendee cards and me read current profiles", async () => {
  const harness = await createHarness();
  harness.setTimestamp("2026-08-02T09:31:00.000Z");
  const beforePublication = await harness.service.attendeeWorkspace({
    actorId: "actor:akira",
    eventId,
  });
  const immutableDirectory = beforePublication.directory.map((participant) => ({
    ...participant,
    evidenceIds: [...participant.evidenceIds],
    languages: [...participant.languages],
    needs: [...participant.needs],
    offers: [...participant.offers],
    topics: [...participant.topics],
  }));
  const published = {
    directory: immutableDirectory,
    eventId,
    generationId: "generation:immutable-directory",
    graph: { edges: [], nodes: [] },
    grouping: { roundOne: [], roundTwo: [] },
    profileEditDeadlineAt:
      beforePublication.configuration.profileEditDeadlineAt,
    publishedAt: "2026-08-02T09:10:00.000Z",
    recommendations: [],
    resultsAvailableAt: beforePublication.configuration.resultsAvailableAt,
    snapshotHash: "snapshot:immutable-directory",
  };
  harness.repository.getPublishedResult = async (requestedEventId) =>
    requestedEventId === eventId ? published : null;

  await harness.service.configure({
    actorId: organizerActorId,
    configuration: {
      checkInOpensAt: beforePublication.configuration.checkInOpensAt,
      eventEndsAt: beforePublication.configuration.eventEndsAt,
      eventId,
      eventStartsAt: beforePublication.configuration.eventStartsAt,
      maxAttemptsPerTask: beforePublication.configuration.maxAttemptsPerTask,
      profileEditDeadlineAt:
        beforePublication.configuration.profileEditDeadlineAt,
      recommendationCount: beforePublication.configuration.recommendationCount,
      registrationCutoffAt:
        beforePublication.configuration.registrationCutoffAt,
      resultsAvailableAt: "2026-08-02T09:05:00.000Z",
      roundOneStartsAt: beforePublication.configuration.roundOneStartsAt,
      roundTwoStartsAt: beforePublication.configuration.roundTwoStartsAt,
      shardSize: beforePublication.configuration.shardSize,
      tableSize: beforePublication.configuration.tableSize,
    },
  });

  await harness.repository.registerCanonicalParticipant({
    answers: { industry: "Changed after publication" },
    displayName: "Akira Changed",
    eventId,
    userId: "actor:akira",
  });
  const addedAfterPublication =
    await harness.repository.registerCanonicalParticipant({
      displayName: "New After Publication",
      eventId,
      userId: "actor:new-after-publication",
    });

  const lockedWorkspace = await harness.service.attendeeWorkspace({
    actorId: "actor:akira",
    eventId,
  });
  assert.equal(lockedWorkspace.resultsState, "locked");
  assert.deepEqual(lockedWorkspace.directory.map((person) => person.participantId), immutableDirectory.map((person) => person.participantId));
  assert.equal(lockedWorkspace.me.displayName, "Akira Changed");
  assert.equal(lockedWorkspace.me.industry, "Changed after publication");
  assert.equal(published.directory.find((person) => person.actorId === "actor:akira")?.displayName, "Akira Mori");
  assert.equal(
    lockedWorkspace.directory.some(
      (participant) =>
        participant.participantId ===
        addedAfterPublication.participantProfileId,
    ),
    false,
  );
  await assert.rejects(
    harness.service.createContactRequest({
      actorId: "actor:akira",
      expectedRevision: null,
      eventId,
      targetParticipantId: addedAfterPublication.participantProfileId,
    }),
    /must target one other registered participant/i,
  );
});

// R26-04 兜底（复核 M7）：对账任务的「已签到（本人 / 代签）未记分」一路——与名片归属一路去重、共用上限、按 skipIfEverScored 补记。
test("R26-04: attendance reconcile also scores checked-in but unscored events (deduplicated with the card path)", async () => {
  const { reconcileEventAttendanceBatch } = await import("../../features/plans/event-attendance-reconcile");
  const recorded: Array<{ actorId: string; eventId: string; skip: boolean | undefined }> = [];
  const result = await reconcileEventAttendanceBatch({
    planServiceFor: () => ({ markEventAttended: async () => ({ changed: false }) }) as never,
    planV2ServiceFor: async (actorId: string) => ({ recordEventAttendanceForPlans: async ({ eventId, skipIfEverScored }: { eventId: string; skipIfEverScored?: boolean }) => { recorded.push({ actorId, eventId, skip: skipIfEverScored }); return [{ part: "base", planId: "p", points: 5 }]; } }) as never,
    repository: {
      listUnattendedAttributedEvents: async () => [],
      listUnscoredAttributedEventsV2: async () => [{ actorId: "actor:a", eventId: "event:1" }],
      listUnscoredCheckedInEventsV2: async () => [{ actorId: "actor:a", eventId: "event:1" }, { actorId: "actor:b", eventId: "event:2" }],
    },
  } as never, { limit: 10 });
  assert.deepEqual(recorded, [{ actorId: "actor:a", eventId: "event:1", skip: true }, { actorId: "actor:b", eventId: "event:2", skip: true }]);
  assert.equal((result.summary as Record<string, number>).v2Marked, 2);
});

// 2026-11-28 用户定：匹配发布后才来的人也有分桌和给自己的推荐，其他人的推荐与桌次不变（late-joiner.ts）。
test("a late joiner gets their own recommendations and a seat at an existing table; everyone else's published result is byte-for-byte unchanged", async () => {
  const harness = await createHarness();
  harness.setTimestamp("2026-08-02T09:31:00.000Z");
  const before = await harness.service.attendeeWorkspace({ actorId: "actor:akira", eventId });
  const [akira, mei, sora] = ["actor:akira", "actor:mei", "actor:sora"].map((actorId) => before.directory.find((participant) => participant.actorId === actorId)!);
  const table = (round: 1 | 2, tableNumber: number, ids: string[]) => ({
    icebreakers: ["q1", "q2", "q3"] as const, memberPrompts: {}, memberRationales: {},
    members: ids.map((participantId, index) => ({ participantId, seat: `R${round}-T${tableNumber}-S${index + 1}` })),
    rationale: "r", tableNumber, theme: "t",
  });
  const published = {
    directory: before.directory,
    eventId,
    generationId: "generation:late-joiner",
    graph: { edges: [], nodes: [] },
    grouping: {
      roundOne: [table(1, 1, [akira!.participantId, mei!.participantId]), table(1, 2, [sora!.participantId])],
      roundTwo: [table(2, 1, [akira!.participantId, sora!.participantId]), table(2, 2, [mei!.participantId])],
    },
    profileEditDeadlineAt: before.configuration.profileEditDeadlineAt,
    publishedAt: "2026-08-02T09:10:00.000Z",
    recommendations: [
      { noMatchReason: null, recommendations: [{ icebreakers: ["a", "b"] as const, memberHint: "h", rank: 1, reasons: ["because"] as [string], score: 50, targetParticipantId: mei!.participantId }], sourceParticipantId: akira!.participantId },
      { noMatchReason: null, recommendations: [{ icebreakers: ["a", "b"] as const, memberHint: "h", rank: 1, reasons: ["because"] as [string], score: 50, targetParticipantId: akira!.participantId }], sourceParticipantId: mei!.participantId },
    ],
    resultsAvailableAt: "2026-08-02T09:05:00.000Z",
    snapshotHash: "snapshot:late-joiner",
  };
  const publishedBytes = JSON.stringify(published);
  harness.repository.getPublishedResult = async (requestedEventId) => (requestedEventId === eventId ? published : null);
  harness.repository.getPublishedResultForAttendee = async (requestedEventId) => (requestedEventId === eventId ? published : null);
  const view = async (actorId: string) => {
    const workspace = await harness.service.attendeeWorkspace({ actorId, eventId });
    return JSON.stringify({ directory: workspace.directory, recommendations: workspace.recommendations, roundOneTable: workspace.roundOneTable, roundTwoTable: workspace.roundTwoTable });
  };
  const othersBefore = await Promise.all(["actor:akira", "actor:mei", "actor:sora"].map(view));

  // Someone registers after the matching was published, wanting what Akira offers.
  const late = await harness.repository.registerCanonicalParticipant({
    answers: { desiredOutcome: "find a pilot design partner", industry: "industrial AI", targetAttendees: "factory computer vision deployments" },
    displayName: "Late Comer",
    eventId,
    userId: "actor:late",
  });
  harness.markRegistered("actor:late");
  const mine = await harness.service.attendeeWorkspace({ actorId: "actor:late", eventId });
  assert.equal(mine.resultsState, "ready");
  assert.equal(mine.me.participantId, late.participantProfileId);
  assert.equal(mine.recommendations?.sourceParticipantId, late.participantProfileId);
  assert.ok(mine.recommendations!.recommendations.length > 0, "the person offering what they want is recommended");
  assert.ok(mine.recommendations!.recommendations.every((recommendation) => recommendation.targetParticipantId !== late.participantProfileId));
  // One existing table per round (the smaller one), with the late joiner added; no new table.
  assert.deepEqual(mine.roundOneTable?.tableNumber, 2);
  assert.deepEqual(mine.roundOneTable?.members.map((member) => member.participantId), [sora!.participantId, late.participantProfileId]);
  assert.deepEqual(mine.roundTwoTable?.tableNumber, 2);
  assert.ok(mine.roundTwoTable?.members.some((member) => member.participantId === late.participantProfileId));
  assert.equal(await view("actor:late"), await view("actor:late"), "the same person always gets the same answer");

  // Everyone else: byte-for-byte the same, and the published result itself was not touched.
  assert.deepEqual(await Promise.all(["actor:akira", "actor:mei", "actor:sora"].map(view)), othersBefore);
  assert.equal(JSON.stringify(published), publishedBytes);
});
