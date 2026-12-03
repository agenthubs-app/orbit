import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

import {
  createEventOperationsEngine,
  maxRoundTwoRepeatRate,
  type EventOperationsEngine,
} from "../../features/events/event-operations/engine";
import {
  EventOperationsError,
  type EventOperationsAiProvider,
  type EventOperationsConfiguration,
  type EventOperationsParticipant,
} from "../../features/events/event-operations/contract";
import type { EventOperationsRepository } from "../../features/events/event-operations/repository";
import { createMemoryEventOperationsRepository } from "../../features/events/event-operations/storage/memory-repository";

const EVENT_ID = "event:event-operations-test";
const ORGANIZER_ID = "actor:organizer";

test("ALG-A #1: generation excludes the owner and current co-hosts from every target shortlist, preserving snapshot membership", async () => {
  const { engine, repository } = harness();
  const values = participants(8).map((p, i) => ({ ...p, actorId: i === 0 ? ORGANIZER_ID : p.actorId }));
  repository.readRecommendationExcludedActorIds = async () => new Set([values[1]!.actorId]);
  const generation = await engine.createGeneration({ actorId: ORGANIZER_ID, capturedSnapshot: capturedSnapshot(values) });
  const candidates = await repository.listCandidates(generation.generationId, values.map((p) => p.participantId));
  assert.equal(generation.snapshot.participants.length, values.length);
  assert.ok(candidates.length > 0);
  assert.ok(candidates.every((c) => c.targetParticipantId !== values[0]!.participantId && c.targetParticipantId !== values[1]!.participantId));
});

function participants(count = 8): EventOperationsParticipant[] {
  return Array.from({ length: count }, (_, index) => ({
    actorId: `actor:${index + 1}`,
    company: `Company ${String.fromCharCode(65 + index)}`,
    displayName: `Participant ${index + 1}`,
    energyStyle: index % 2 === 0 ? "structured" : "exploratory",
    evidenceIds: [`evidence:registration:${index + 1}`],
    experienceHighlight: `Led a distinct initiative numbered ${index + 1}`,
    industry: ["AI", "Climate", "Healthcare", "Fintech"][index % 4],
    languages: index % 3 === 0 ? ["ja", "en"] : ["zh", "en"],
    lateRegistration: index === count - 1,
    needs: [`Need ${index + 1}`],
    offers: [`Offer ${index + 1}`],
    participantId: `participant:${index + 1}`,
    profileCompleteness: index === count - 2 ? "partial" : "complete",
    role: `Role ${index + 1}`,
    seniority: index % 2 === 0 ? "founder" : "director",
    topics: [`Topic ${index + 1}`, `Shared ${index % 3}`],
  }));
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

function capturedSnapshot(
  values: readonly EventOperationsParticipant[],
  configured = configuration(),
) {
  const ordered = [...values].sort((left, right) =>
    left.participantId.localeCompare(right.participantId),
  );
  return {
    configuration: configured,
    configurationHash: createHash("sha256")
      .update(JSON.stringify(stableValue(configured)))
      .digest("hex"),
    configurationVersion: 1,
    snapshot: {
      capturedAt: "2026-08-02T09:00:00.000Z",
      hash: createHash("sha256")
        .update(JSON.stringify(stableValue(ordered)))
        .digest("hex"),
      participants: ordered,
    },
    sourceVersions: ordered.map((participant) => ({
      actorId: participant.actorId,
      membershipVersion: 1,
      participantId: participant.participantId,
      profileVersion: 1,
    })),
  };
}

function configuration(
  overrides: Partial<EventOperationsConfiguration> = {},
): EventOperationsConfiguration {
  return {
    checkInOpensAt: "2026-08-02T08:00:00.000Z",
    eventEndsAt: "2026-08-02T13:00:00.000Z",
    eventId: EVENT_ID,
    eventStartsAt: "2026-08-02T09:00:00.000Z",
    maxAttemptsPerTask: 2,
    organizerActorId: ORGANIZER_ID,
    profileEditDeadlineAt: "2026-08-02T07:00:00.000Z",
    recommendationCount: 2,
    registrationCutoffAt: "2026-08-02T08:00:00.000Z",
    resultsAvailableAt: "2026-08-02T08:30:00.000Z",
    roundOneStartsAt: "2026-08-02T09:30:00.000Z",
    roundTwoStartsAt: "2026-08-02T10:30:00.000Z",
    shardSize: 2,
    tableSize: 4,
    updatedAt: "2026-08-01T00:00:00.000Z",
    ...overrides,
  };
}

function createAiProvider(input: {
  alwaysFailParticipantId?: string;
  failParticipantId?: string;
  requestFingerprint?: string;
  shouldFail?: () => boolean;
  tracker?: { active: number; maxActive: number; calls: Map<string, number> };
} = {}): EventOperationsAiProvider {
  return {
    requestFingerprint: input.requestFingerprint,
    async generateRecommendations(request) {
      const shardKey = request.sources
        .map(({ sourceParticipant }) => sourceParticipant.participantId)
        .join(",");
      if (input.tracker) {
        input.tracker.active += 1;
        input.tracker.maxActive = Math.max(
          input.tracker.maxActive,
          input.tracker.active,
        );
        input.tracker.calls.set(
          shardKey,
          (input.tracker.calls.get(shardKey) ?? 0) + 1,
        );
        await new Promise((resolve) => setTimeout(resolve, 2));
        input.tracker.active -= 1;
      }
      if (
        request.sources.some(
          ({ sourceParticipant }) =>
            sourceParticipant.participantId === input.alwaysFailParticipantId ||
            (sourceParticipant.participantId === input.failParticipantId &&
              input.shouldFail?.()),
        )
      ) {
        return {
          error: {
            code: "AI_UNAVAILABLE" as const,
            message: "The configured model is unavailable.",
          },
          success: false as const,
        };
      }
      const rows = request.sources.map(
        ({ candidateParticipants, sourceParticipant: source }) => {
        return {
          noMatchReason: null,
          recommendations: candidateParticipants
            .slice(0, request.recommendationCount)
            .map((target, rank) => ({
              icebreakers: [
                `Discuss concrete overlap with ${target.participantId}`,
                `Compare a next step with ${target.participantId}`,
              ] as [string, string],
              memberHint: `Start with evidence-backed context for rank ${rank + 1}.`,
              rank: rank + 1,
              reasons: [
                `AI identified offer/need evidence for ${target.participantId}.`,
                `AI identified a topic bridge for ${target.participantId}.`,
              ] as [string, ...string[]],
              score: 90 - rank * 5,
              targetParticipantId: target.participantId,
            })),
          sourceParticipantId: source.participantId,
        };
        },
      );
      return {
        data: rows,
        model: "test-model",
        provider: "test-provider",
        success: true as const,
      };
    },
    async generateGroupingFeatures(request) {
      return {
        data: request.sources.map(
          ({ recommendations, sourceParticipant }) => ({
            affinityParticipantIds: recommendations.recommendations
              .slice(0, request.maxAffinityCount)
              .map((recommendation) => recommendation.targetParticipantId),
            facilitationHint: `Ask ${sourceParticipant.displayName} about concrete evidence.`,
            participantId: sourceParticipant.participantId,
            primaryTopic: sourceParticipant.topics[0] ?? "peer exchange",
            secondaryTopic: sourceParticipant.needs[0] ?? "next steps",
          }),
        ),
        model: "test-model",
        provider: "test-provider",
        success: true,
      };
    },
    async generateTableContent(request) {
      return {
        data: {
          icebreakers: [
            `Round ${request.roundNumber} opening`,
            `Table ${request.tableNumber} connection`,
            `Table ${request.tableNumber} next step`,
          ],
          memberPrompts: Object.fromEntries(
            request.members.map((participant) => [
              participant.participantId,
              [
                `Ask ${participant.displayName} about their concrete work`,
                `Ask ${participant.displayName} what introduction helps`,
              ],
            ]),
          ),
          memberRationales: Object.fromEntries(
            request.members.map((participant) => [
              participant.participantId,
              `AI grouped ${participant.displayName} here because their supplied offers, needs, and topics contribute specifically to this table.`,
            ]),
          ),
          members: request.members.map((participant, index) => ({
            participantId: participant.participantId,
            seat: `R${request.roundNumber}-T${request.tableNumber}-S${index + 1}`,
          })),
          rationale: `AI rationale for assigned round ${request.roundNumber} table ${request.tableNumber}.`,
          tableNumber: request.tableNumber,
          theme: `AI table theme ${request.roundNumber}-${request.tableNumber}`,
        },
        model: "test-model",
        provider: "test-provider",
        success: true,
      };
    },
  };
}

function harness(input: {
  aiProvider?: EventOperationsAiProvider;
  monotonicNow?: () => number;
  now?: () => string;
  repositoryNow?: () => string;
} = {}) {
  const repository = createMemoryEventOperationsRepository({
    configurations: [configuration()],
    now: input.repositoryNow,
  });
  let tick = 0;
  const now =
    input.now ??
    (() => `2026-08-02T09:${String(tick++).padStart(2, "0")}:00.000Z`);
  let monotonicTick = 0;
  const engine = createEventOperationsEngine({
    aiProvider: input.aiProvider ?? createAiProvider(),
    monotonicNow: input.monotonicNow ?? (() => ++monotonicTick),
    now,
    repository,
    token: () => `lease:${tick}`,
  });
  return { engine, repository };
}

async function createAndRun(
  engine: EventOperationsEngine,
  input: { idempotencyKey?: string; values?: readonly EventOperationsParticipant[] } = {},
) {
  const generation = await engine.createGeneration({
    actorId: ORGANIZER_ID,
    capturedSnapshot: capturedSnapshot(input.values ?? participants()),
    idempotencyKey: input.idempotencyKey,
  });
  const progress = await runUntilTerminal(engine, generation.generationId, 2);
  return { generation, progress };
}

async function runUntilTerminal(
  engine: EventOperationsEngine,
  generationId: string,
  maxConcurrency: number,
) {
  for (let batch = 0; batch < 20; batch += 1) {
    const progress = await engine.runGeneration({
      actorId: ORGANIZER_ID,
      generationId,
      maxConcurrency,
      workerId: `worker:test:${batch}`,
    });
    if (progress.status !== "queued" && progress.status !== "running") {
      return progress;
    }
  }
  throw new Error("Event operations generation did not reach a terminal state.");
}

test("event operations runs recommendation shards with bounded concurrency and atomically publishes complete AI results", async () => {
  const tracker = { active: 0, maxActive: 0, calls: new Map<string, number>() };
  const { engine, repository } = harness({ aiProvider: createAiProvider({ tracker }) });
  const { generation, progress } = await createAndRun(engine);

  assert.equal(progress.status, "completed");
  assert.equal(progress.percent, 100);
  assert.equal(progress.totalTasks, 13);
  assert.equal(tracker.maxActive, 2);
  const attempts = await repository.listTaskAttempts(generation.generationId);
  assert.equal(attempts.length, progress.totalTasks);
  assert.ok(attempts.every((attempt) => attempt.outcome === "completed"));
  assert.ok(
    attempts.every(
      (attempt) =>
        attempt.finishedAt !== null &&
        attempt.domainValidationDurationMs !== null &&
        attempt.requestBytes !== null &&
        attempt.requestBytes > 0 &&
        attempt.responseBytes !== null &&
        attempt.responseBytes > 0,
    ),
  );
  const initialAttempt = attempts.find(
    (attempt) => attempt.kind === "recommendation_shard",
  );
  const initialTask = initialAttempt
    ? await repository.getTask(initialAttempt.taskId)
    : null;
  assert.equal(initialAttempt?.eligibleAt, initialTask?.createdAt);
  const dependentAttempt = attempts.find(
    (attempt) => attempt.kind === "grouping_feature_shard",
  );
  if (dependentAttempt) {
    const dependentTask = await repository.getTask(dependentAttempt.taskId);
    const dependencyFinished = attempts
      .filter((attempt) =>
        dependentTask?.dependsOnTaskIds.includes(attempt.taskId),
      )
      .map((attempt) => attempt.finishedAt)
      .filter((value): value is string => value !== null)
      .sort()
      .at(-1);
    assert.equal(dependentAttempt.eligibleAt, dependencyFinished);
  }
  assert.ok(
    attempts
      .filter((attempt) => attempt.kind !== "grouping_reduce")
      .every(
        (attempt) =>
          attempt.provider === "test-provider" &&
          attempt.model === "test-model" &&
          (attempt.providerAdapterDurationMs ?? 0) > 0,
      ),
  );
  assert.ok(
    attempts
      .filter((attempt) => attempt.kind === "grouping_reduce")
      .every(
        (attempt) =>
          attempt.provider === "orbit-hard-constraint-reducer" &&
          attempt.model === "grouping-assignment-v1" &&
          attempt.providerAdapterDurationMs === 0 &&
          (attempt.domainValidationDurationMs ?? 0) > 0,
      ),
  );

  const published = await engine.publishGeneration({
    actorId: ORGANIZER_ID,
    generationId: generation.generationId,
  });
  assert.equal(published.directory.length, 8);
  assert.equal(published.recommendations.length, 8);
  assert.equal(published.grouping.roundOne.flatMap((table) => table.members).length, 8);
  assert.equal(published.grouping.roundTwo.flatMap((table) => table.members).length, 8);
  for (const table of [
    ...published.grouping.roundOne,
    ...published.grouping.roundTwo,
  ]) {
    assert.deepEqual(
      Object.keys(table.memberRationales).sort(),
      table.members.map((member) => member.participantId).sort(),
    );
    assert.ok(Object.values(table.memberRationales).every((value) => value.trim()));
  }
  assert.ok(
    published.graph.edges.some((edge) => edge.kind === "recommendation"),
  );
  assert.ok(published.graph.edges.some((edge) => edge.kind === "round_one_table"));
  assert.ok(published.graph.edges.some((edge) => edge.kind === "round_two_topic"));
});

test("rolling task concurrency refills a free slot before the slowest peer finishes", async () => {
  const baseProvider = createAiProvider();
  let recommendationCalls = 0;
  let releaseFirst!: () => void;
  let signalThird!: () => void;
  let firstStillBlocked = true;
  const firstGate = new Promise<void>((resolve) => {
    releaseFirst = () => {
      firstStillBlocked = false;
      resolve();
    };
  });
  const thirdStarted = new Promise<void>((resolve) => {
    signalThird = resolve;
  });
  const aiProvider: EventOperationsAiProvider = {
    ...baseProvider,
    async generateRecommendations(input) {
      recommendationCalls += 1;
      const callNumber = recommendationCalls;
      if (callNumber === 1) await firstGate;
      if (callNumber === 3) signalThird();
      return baseProvider.generateRecommendations(input);
    },
  };
  const repository = createMemoryEventOperationsRepository({
    configurations: [configuration({ shardSize: 1 })],
  });
  const engine = createEventOperationsEngine({ aiProvider, repository });
  const generation = await engine.createGeneration({
    actorId: ORGANIZER_ID,
    capturedSnapshot: capturedSnapshot(
      participants(4),
      configuration({ shardSize: 1 }),
    ),
    idempotencyKey: "rolling-slot-refill",
  });
  const run = engine.runGeneration({
    actorId: ORGANIZER_ID,
    generationId: generation.generationId,
    maxConcurrency: 2,
    workerId: "worker:rolling-refill",
  });
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      thirdStarted,
      new Promise<never>((_resolve, reject) => {
        timeout = setTimeout(
          () => reject(new Error("A free task slot was not refilled.")),
          1_000,
        );
      }),
    ]);
    assert.equal(recommendationCalls >= 3, true);
    assert.equal(firstStillBlocked, true);
  } finally {
    if (timeout) clearTimeout(timeout);
    releaseFirst();
  }
  const progress = await run;
  assert.equal(progress.status, "completed");
  assert.equal(progress.claimedTasks, progress.totalTasks);
});

test("a rolling claim failure waits for in-flight tasks before rejecting", async () => {
  const baseProvider = createAiProvider();
  let recommendationCalls = 0;
  let releaseFirst!: () => void;
  let signalSecondClaimFailed!: () => void;
  const firstGate = new Promise<void>((resolve) => {
    releaseFirst = resolve;
  });
  const secondClaimFailed = new Promise<void>((resolve) => {
    signalSecondClaimFailed = resolve;
  });
  const aiProvider: EventOperationsAiProvider = {
    ...baseProvider,
    async generateRecommendations(input) {
      recommendationCalls += 1;
      if (recommendationCalls === 1) await firstGate;
      return baseProvider.generateRecommendations(input);
    },
  };
  const baseRepository = createMemoryEventOperationsRepository({
    configurations: [configuration({ shardSize: 1 })],
  });
  const claimFailure = new Error("claim storage unavailable");
  let claimCalls = 0;
  const repository: EventOperationsRepository = {
    ...baseRepository,
    async claimTasks(input) {
      claimCalls += 1;
      if (claimCalls === 2) {
        signalSecondClaimFailed();
        throw claimFailure;
      }
      return baseRepository.claimTasks(input);
    },
  };
  const engine = createEventOperationsEngine({ aiProvider, repository });
  const generation = await engine.createGeneration({
    actorId: ORGANIZER_ID,
    capturedSnapshot: capturedSnapshot(
      participants(4),
      configuration({ shardSize: 1 }),
    ),
    idempotencyKey: "rolling-claim-failure",
  });
  let settled = false;
  const run = engine
    .runGeneration({
      actorId: ORGANIZER_ID,
      generationId: generation.generationId,
      maxConcurrency: 2,
      workerId: "worker:rolling-claim-failure",
    })
    .finally(() => {
      settled = true;
    });

  await secondClaimFailed;
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(settled, false);
  releaseFirst();
  await assert.rejects(run, claimFailure);
  assert.equal(recommendationCalls, 2);
});

test("aborting a rolling generation stops new claims after active tasks settle", async () => {
  const baseProvider = createAiProvider();
  let recommendationCalls = 0;
  let releaseActive!: () => void;
  let signalTwoStarted!: () => void;
  const activeGate = new Promise<void>((resolve) => {
    releaseActive = resolve;
  });
  const twoStarted = new Promise<void>((resolve) => {
    signalTwoStarted = resolve;
  });
  const aiProvider: EventOperationsAiProvider = {
    ...baseProvider,
    async generateRecommendations(input) {
      recommendationCalls += 1;
      if (recommendationCalls === 2) signalTwoStarted();
      await activeGate;
      return baseProvider.generateRecommendations(input);
    },
  };
  const repository = createMemoryEventOperationsRepository({
    configurations: [configuration({ shardSize: 1 })],
  });
  const engine = createEventOperationsEngine({ aiProvider, repository });
  const generation = await engine.createGeneration({
    actorId: ORGANIZER_ID,
    capturedSnapshot: capturedSnapshot(
      participants(4),
      configuration({ shardSize: 1 }),
    ),
    idempotencyKey: "rolling-abort",
  });
  const controller = new AbortController();
  const interruptedRun = engine.runGeneration({
    actorId: ORGANIZER_ID,
    generationId: generation.generationId,
    maxConcurrency: 2,
    signal: controller.signal,
    workerId: "worker:rolling-abort",
  });
  await twoStarted;
  controller.abort();
  releaseActive();

  const interrupted = await interruptedRun;
  assert.equal(interrupted.claimedTasks, 2);
  assert.equal(interrupted.status, "running");
  assert.equal(interrupted.runningTasks, 0);
  assert.equal(recommendationCalls, 2);

  const completed = await runUntilTerminal(engine, generation.generationId, 2);
  assert.equal(completed.status, "completed");
});

test("rolling workers skip other AI fingerprints without poisoning or blocking publication", async () => {
  const repository = createMemoryEventOperationsRepository({
    configurations: [configuration()],
  });
  const generationEngine = createEventOperationsEngine({
    aiProvider: createAiProvider({ requestFingerprint: "ai-stack:v1" }),
    now: () => "2026-08-02T09:00:00.000Z",
    repository,
    token: () => "lease:generation-worker",
  });
  const generation = await generationEngine.createGeneration({
    actorId: ORGANIZER_ID,
    capturedSnapshot: capturedSnapshot(participants()),
  });
  assert.equal(generation.aiRequestFingerprint, "ai-stack:v1");

  const tracker = { active: 0, maxActive: 0, calls: new Map<string, number>() };
  const upgradedWorker = createEventOperationsEngine({
    aiProvider: createAiProvider({
      requestFingerprint: "ai-stack:v2",
      tracker,
    }),
    now: () => "2026-08-02T09:01:00.000Z",
    repository,
    token: () => "lease:upgraded-worker",
  });
  const progress = await upgradedWorker.runGeneration({
    actorId: ORGANIZER_ID,
    generationId: generation.generationId,
    maxConcurrency: 2,
    workerId: "worker:rolling-v2",
  });

  assert.equal(progress.status, "queued");
  assert.equal(tracker.calls.size, 0);
  const untouchedTasks = await repository.listTasks(generation.generationId);
  assert.ok(
    untouchedTasks.every(
      (task) => task.status === "queued" && task.attempts === 0,
    ),
  );

  const completed = await runUntilTerminal(
    generationEngine,
    generation.generationId,
    2,
  );
  assert.equal(completed.status, "completed");
  const published = await upgradedWorker.publishGeneration({
    actorId: ORGANIZER_ID,
    generationId: generation.generationId,
  });
  assert.equal(published.generationId, generation.generationId);
  const upgradedGeneration = await upgradedWorker.createGeneration({
    actorId: ORGANIZER_ID,
    capturedSnapshot: capturedSnapshot(participants()),
  });
  assert.notEqual(upgradedGeneration.generationId, generation.generationId);
  assert.equal(upgradedGeneration.aiRequestFingerprint, "ai-stack:v2");
});

test("engine fails a table task when member rationales have missing, extra, or unknown members", async (context) => {
  for (const variant of ["missing", "extra", "unknown-replacement"] as const) {
    await context.test(variant, async () => {
      const delegate = createAiProvider();
      let tableContentCalls = 0;
      const aiProvider: EventOperationsAiProvider = {
        generateGroupingFeatures: (request) =>
          delegate.generateGroupingFeatures(request),
        generateRecommendations: (request) =>
          delegate.generateRecommendations(request),
        async generateTableContent(request) {
          tableContentCalls += 1;
          const result = await delegate.generateTableContent(request);
          if (result.success === false) return result;
          const memberRationales = { ...result.data.memberRationales };
          const firstParticipantId = request.members[0]!.participantId;
          if (variant === "missing") {
            delete memberRationales[firstParticipantId];
          } else if (variant === "extra") {
            memberRationales["participant:unknown"] =
              "An unknown member must never enter a table artifact.";
          } else {
            delete memberRationales[firstParticipantId];
            memberRationales["participant:unknown"] =
              "An unknown replacement must never satisfy exact member counts.";
          }
          return {
            ...result,
            data: { ...result.data, memberRationales },
          };
        },
      };
      const configured = configuration({ maxAttemptsPerTask: 3 });
      const repository = createMemoryEventOperationsRepository({
        configurations: [configured],
      });
      const engine = createEventOperationsEngine({
        aiProvider,
        now: () => "2026-08-02T09:00:00.000Z",
        repository,
        token: () => `lease:member-rationale:${variant}`,
      });
      const generation = await engine.createGeneration({
        actorId: ORGANIZER_ID,
        capturedSnapshot: capturedSnapshot(participants(4), configured),
        idempotencyKey: `invalid-member-rationale:${variant}`,
      });
      const progress = await runUntilTerminal(
        engine,
        generation.generationId,
        4,
      );
      assert.equal(progress.status, "failed");
      const failedTableTasks = (
        await repository.listTasks(generation.generationId)
      ).filter(
        (task) =>
          task.kind === "table_content_shard" &&
          task.status === "failed",
      );
      assert.ok(failedTableTasks.length > 0);
      // 2026-11-22: an engine-side schema rejection of model output is retried up to the attempt limit.
      assert.equal(tableContentCalls, failedTableTasks.length * 3);
      const attempts = await repository.listTaskAttempts(generation.generationId);
      for (const failedTableTask of failedTableTasks) {
        assert.equal(
          failedTableTask.errorCode,
          "EVENT_OPERATIONS_AI_SCHEMA_INVALID",
        );
        assert.match(failedTableTask.errorMessage ?? "", /rationales/u);
        assert.equal(failedTableTask.attempts, 3);
        assert.deepEqual(
          attempts
            .filter((attempt) => attempt.taskId === failedTableTask.taskId)
            .map((attempt) => attempt.outcome),
          ["retryable_failed", "retryable_failed", "terminal_failed"],
        );
      }
    });
  }
});

test("a failed shard fails the whole new generation and keeps the old published generation visible", async () => {
  const { engine, repository } = harness();
  const first = await createAndRun(engine, { idempotencyKey: "published-good" });
  const oldPublished = await engine.publishGeneration({
    actorId: ORGANIZER_ID,
    generationId: first.generation.generationId,
  });

  const failingEngine = createEventOperationsEngine({
    aiProvider: createAiProvider({ alwaysFailParticipantId: "participant:1" }),
    now: () => "2026-08-02T11:00:00.000Z",
    repository,
    token: () => "lease:failing",
  });
  const changedParticipants = participants().map((participant) => ({
    ...participant,
    topics: [...participant.topics, "changed snapshot"],
  }));
  const failing = await failingEngine.createGeneration({
    actorId: ORGANIZER_ID,
    capturedSnapshot: capturedSnapshot(changedParticipants),
    idempotencyKey: "new-failing-generation",
  });
  const failedProgress = await runUntilTerminal(
    failingEngine,
    failing.generationId,
    3,
  );

  assert.equal(failedProgress.status, "failed");
  await assert.rejects(
    () =>
      failingEngine.publishGeneration({
        actorId: ORGANIZER_ID,
        generationId: failing.generationId,
      }),
    /fully completed AI generation/u,
  );
  assert.equal(
    (await repository.getPublishedResult(EVENT_ID))?.generationId,
    oldPublished.generationId,
  );
  const exhausted = (await repository.listTasks(failing.generationId)).find(
    (task) => task.errorCode === "EVENT_OPERATIONS_AI_UNAVAILABLE",
  );
  assert.equal(exhausted?.attempts, exhausted?.attemptLimit);
  const failedAttempts = (
    await repository.listTaskAttempts(failing.generationId)
  ).filter((attempt) => attempt.taskId === exhausted?.taskId);
  assert.deepEqual(
    failedAttempts.map((attempt) => attempt.outcome),
    ["retryable_failed", "terminal_failed"],
  );
  assert.equal(failedAttempts[1]?.eligibleAt, failedAttempts[0]?.finishedAt);
  assert.ok(
    failedAttempts.every(
      (attempt) =>
        attempt.failureCode === "EVENT_OPERATIONS_AI_UNAVAILABLE" &&
        (attempt.providerAdapterDurationMs ?? -1) >= 0 &&
        (attempt.requestBytes ?? 0) > 0 &&
        attempt.responseBytes === 0,
    ),
  );
});

test("engine honors provider retryability when closing failed recommendation attempts", async (t) => {
  for (const [name, retryable] of [
    ["terminal provider failure", false],
    ["transient provider failure", true],
  ] as const) {
    await t.test(name, async () => {
      const base = createAiProvider();
      let recommendationCalls = 0;
      const { engine, repository } = harness({
        aiProvider: {
          ...base,
          async generateRecommendations() {
            recommendationCalls += 1;
            return {
              error: { code: "AI_REQUEST_FAILED" as const, message: name },
              retryable,
              success: false as const,
            };
          },
        },
      });
      const generation = await engine.createGeneration({
        actorId: ORGANIZER_ID,
        capturedSnapshot: capturedSnapshot(participants(2)),
        idempotencyKey: `retryability:${name}`,
      });
      await runUntilTerminal(engine, generation.generationId, 1);
      const task = (await repository.listTasks(generation.generationId)).find(
        (value) => value.kind === "recommendation_shard",
      );
      assert.ok(task);
      const attempts = (await repository.listTaskAttempts(generation.generationId))
        .filter((attempt) => attempt.taskId === task.taskId);
      const expectedCalls = retryable ? task.attemptLimit : 1;
      assert.equal(recommendationCalls, expectedCalls);
      assert.equal(attempts.length, expectedCalls);
      assert.deepEqual(
        attempts.map((attempt) => attempt.outcome),
        retryable
          ? [...Array(expectedCalls - 1).fill("retryable_failed"), "terminal_failed"]
          : ["terminal_failed"],
      );
      if (!retryable) assert.equal(task.attempts, task.attemptLimit);
    });
  }
});

test("hard topology/configuration failures are terminal on the first provider attempt", async () => {
  const delegate = createAiProvider();
  let groupingCalls = 0;
  const repository = createMemoryEventOperationsRepository({
    configurations: [configuration({ maxAttemptsPerTask: 3, shardSize: 2 })],
  });
  const engine = createEventOperationsEngine({
    aiProvider: {
      generateRecommendations: (request) => delegate.generateRecommendations(request),
      async generateGroupingFeatures() {
        groupingCalls += 1;
        throw new EventOperationsError(
          "EVENT_OPERATIONS_CONFIGURATION_INVALID",
          "Injected impossible hard grouping constraint.",
        );
      },
      generateTableContent: (request) => delegate.generateTableContent(request),
    },
    now: () => "2026-08-02T11:30:00.000Z",
    repository,
    token: () => "lease:terminal-constraint",
  });
  const generation = await engine.createGeneration({
    actorId: ORGANIZER_ID,
    capturedSnapshot: capturedSnapshot(
      participants(2),
      configuration({ maxAttemptsPerTask: 3, shardSize: 2 }),
    ),
    idempotencyKey: "terminal-hard-constraint",
  });

  const progress = await runUntilTerminal(engine, generation.generationId, 2);
  assert.equal(progress.status, "failed");
  assert.equal(groupingCalls, 1);
  const failed = (await repository.listTasks(generation.generationId)).find(
    (task) => task.kind === "grouping_feature_shard",
  );
  assert.equal(failed?.attempts, 3);
  assert.equal(failed?.errorCode, "EVENT_OPERATIONS_CONFIGURATION_INVALID");
});

test("manual retry resumes only failed shards and never reruns completed shards", async () => {
  let shouldFail = true;
  let repositoryTime = "2026-08-02T09:00:00.000Z";
  const tracker = { active: 0, maxActive: 0, calls: new Map<string, number>() };
  const { engine, repository } = harness({
    aiProvider: createAiProvider({
      failParticipantId: "participant:1",
      shouldFail: () => shouldFail,
      tracker,
    }),
    now: () => repositoryTime,
    repositoryNow: () => repositoryTime,
  });
  const generation = await engine.createGeneration({
    actorId: ORGANIZER_ID,
    capturedSnapshot: capturedSnapshot(
      participants(),
      configuration({ maxAttemptsPerTask: 1 }),
    ),
    idempotencyKey: "retry-resume",
  });
  const firstProgress = await engine.runGeneration({
    actorId: ORGANIZER_ID,
    generationId: generation.generationId,
    maxConcurrency: 4,
    workerId: "worker:first",
  });
  assert.equal(firstProgress.status, "failed");
  const completedShardCalls = new Map(tracker.calls);

  shouldFail = false;
  repositoryTime = "2026-08-02T10:00:00.000Z";
  await engine.retryGeneration({
    actorId: ORGANIZER_ID,
    generationId: generation.generationId,
  });
  const retried = await runUntilTerminal(engine, generation.generationId, 4);
  assert.equal(retried.status, "completed");
  for (const [shard, calls] of completedShardCalls) {
    if (!shard.includes("participant:1")) {
      assert.equal(tracker.calls.get(shard), calls);
    }
  }
  assert.equal(tracker.calls.get("participant:1,participant:2"), 2);
  const retriedShard = (
    await repository.listTasks(generation.generationId)
  ).find(
    (task) =>
      task.kind === "recommendation_shard" &&
      task.participantIds.includes("participant:1"),
  );
  const shardAttempts = (
    await repository.listTaskAttempts(generation.generationId)
  ).filter((attempt) => attempt.taskId === retriedShard?.taskId);
  assert.deepEqual(
    shardAttempts.map((attempt) => ({
      attempt: attempt.attempt,
      outcome: attempt.outcome,
      retryRound: attempt.retryRound,
    })),
    [
      { attempt: 1, outcome: "terminal_failed", retryRound: 0 },
      { attempt: 1, outcome: "completed", retryRound: 1 },
    ],
  );
  assert.equal(shardAttempts[1]?.eligibleAt, repositoryTime);
  assert.equal(shardAttempts[1]?.claimedAt, repositoryTime);
});

test("manual retry waits until every task from the failed run has settled", async () => {
  const repository = createMemoryEventOperationsRepository({
    configurations: [configuration()],
  });
  const engine = createEventOperationsEngine({
    aiProvider: createAiProvider(),
    repository,
  });
  const generation = await engine.createGeneration({
    actorId: ORGANIZER_ID,
    capturedSnapshot: capturedSnapshot(participants(2)),
    idempotencyKey: "retry-in-flight-guard",
  });
  const [task] = await repository.listTasks(generation.generationId);
  assert.ok(task);
  await repository.replaceGenerationForTest({
    ...generation,
    errorCode: "EVENT_OPERATIONS_SHARD_FAILED",
    errorMessage: "A peer task exhausted its attempts.",
    status: "failed",
  });
  await repository.replaceTaskForTest({
    ...task,
    attempts: 1,
    leaseExpiresAt: "2026-08-02T10:05:00.000Z",
    leaseToken: "lease:still-running",
    status: "running",
    workerId: "worker:still-running",
  });

  await assert.rejects(
    engine.retryGeneration({
      actorId: ORGANIZER_ID,
      generationId: generation.generationId,
    }),
    (error: unknown) =>
      error instanceof EventOperationsError &&
      error.code === "EVENT_OPERATIONS_GENERATION_NOT_READY",
  );
});

test("an expired running lease is requeued and resumes within the original retry budget", async () => {
  const tracker = { active: 0, maxActive: 0, calls: new Map<string, number>() };
  const repository = createMemoryEventOperationsRepository({
    configurations: [configuration({ maxAttemptsPerTask: 2, shardSize: 2 })],
  });
  let lease = 0;
  const engine = createEventOperationsEngine({
    aiProvider: createAiProvider({ tracker }),
    leaseMs: 1_000,
    now: () => "2026-08-02T10:00:00.000Z",
    repository,
    token: () => `lease:recovered:${++lease}`,
  });
  const generation = await engine.createGeneration({
    actorId: ORGANIZER_ID,
    capturedSnapshot: capturedSnapshot(participants(2)),
    idempotencyKey: "expired-running-lease",
  });
  const shard = (await repository.listTasks(generation.generationId)).find(
    (task) => task.kind === "recommendation_shard",
  );
  assert.ok(shard);
  await repository.replaceTaskForTest({
    ...shard,
    attempts: 1,
    leaseExpiresAt: "2026-08-02T09:59:59.000Z",
    leaseToken: "lease:crashed-worker",
    status: "running",
    updatedAt: "2026-08-02T09:59:58.000Z",
    workerId: "worker:crashed",
  });

  const progress = await runUntilTerminal(engine, generation.generationId, 1);

  assert.equal(progress.status, "completed");
  assert.equal(tracker.calls.get("participant:1,participant:2"), 1);
  const recovered = await repository.getTask(shard.taskId);
  assert.equal(recovered?.status, "completed");
  assert.equal(recovered?.attempts, 2);
  assert.equal(recovered?.leaseToken, null);
});

test("a live lease is not stolen and an expired exhausted lease fails explicitly", async () => {
  const tracker = { active: 0, maxActive: 0, calls: new Map<string, number>() };
  let currentTime = "2026-08-02T10:00:00.000Z";
  const repository = createMemoryEventOperationsRepository({
    configurations: [configuration({ maxAttemptsPerTask: 1, shardSize: 2 })],
    now: () => currentTime,
  });
  const engine = createEventOperationsEngine({
    aiProvider: createAiProvider({ tracker }),
    now: () => currentTime,
    repository,
    token: () => "lease:unexpected",
  });
  const generation = await engine.createGeneration({
    actorId: ORGANIZER_ID,
    capturedSnapshot: capturedSnapshot(
      participants(2),
      configuration({ maxAttemptsPerTask: 1, shardSize: 2 }),
    ),
    idempotencyKey: "live-then-exhausted-lease",
  });
  const shard = (await repository.listTasks(generation.generationId)).find(
    (task) => task.kind === "recommendation_shard",
  );
  assert.ok(shard);
  await repository.replaceTaskForTest({
    ...shard,
    attempts: 1,
    leaseExpiresAt: "2026-08-02T10:00:30.000Z",
    leaseToken: "lease:active-worker",
    status: "running",
    updatedAt: currentTime,
    workerId: "worker:active",
  });

  const liveProgress = await engine.runGeneration({
    actorId: ORGANIZER_ID,
    generationId: generation.generationId,
    maxConcurrency: 1,
    workerId: "worker:observer",
  });
  assert.equal(liveProgress.status, "running");
  assert.equal(liveProgress.runningTasks, 1);
  assert.equal(tracker.calls.size, 0);
  assert.equal((await repository.getTask(shard.taskId))?.leaseToken, "lease:active-worker");

  currentTime = "2026-08-02T10:01:00.000Z";
  const failedProgress = await engine.runGeneration({
    actorId: ORGANIZER_ID,
    generationId: generation.generationId,
    maxConcurrency: 1,
    workerId: "worker:recovery",
  });
  assert.equal(failedProgress.status, "failed");
  assert.equal(tracker.calls.size, 0);
  const exhausted = await repository.getTask(shard.taskId);
  assert.equal(exhausted?.status, "failed");
  assert.equal(exhausted?.errorCode, "EVENT_OPERATIONS_LEASE_LOST");
  assert.equal(exhausted?.leaseToken, null);
});

test("a recovered lease fences the stale worker result", async () => {
  const delegate = createAiProvider();
  let recommendationCalls = 0;
  let releaseFirst!: () => void;
  let signalFirstStarted!: () => void;
  const firstGate = new Promise<void>((resolve) => {
    releaseFirst = resolve;
  });
  const firstStarted = new Promise<void>((resolve) => {
    signalFirstStarted = resolve;
  });
  const aiProvider: EventOperationsAiProvider = {
    generateGroupingFeatures: (request) =>
      delegate.generateGroupingFeatures(request),
    generateTableContent: (request) =>
      delegate.generateTableContent(request),
    async generateRecommendations(request) {
      recommendationCalls += 1;
      const callNumber = recommendationCalls;
      const result = await delegate.generateRecommendations(request);
      if (result.success === false) return result;
      const marker = callNumber === 1 ? "stale-first-worker" : "recovered-worker";
      const marked = {
        ...result,
        data: result.data.map((row) => ({
          ...row,
          recommendations: row.recommendations.map((recommendation) => ({
            ...recommendation,
            reasons: [`${marker} produced this recommendation`] as [string],
          })),
        })),
      };
      if (callNumber === 1) {
        signalFirstStarted();
        await firstGate;
      }
      return marked;
    },
  };
  let currentTime = "2026-08-02T10:00:00.000Z";
  const repository = createMemoryEventOperationsRepository({
    configurations: [configuration({ maxAttemptsPerTask: 2, shardSize: 2 })],
    now: () => currentTime,
  });
  let lease = 0;
  const engine = createEventOperationsEngine({
    aiProvider,
    leaseMs: 1_000,
    now: () => currentTime,
    repository,
    token: () => `lease:concurrent:${++lease}`,
  });
  const generation = await engine.createGeneration({
    actorId: ORGANIZER_ID,
    capturedSnapshot: capturedSnapshot(participants(2)),
    idempotencyKey: "fence-stale-worker",
  });

  const staleRun = engine.runGeneration({
    actorId: ORGANIZER_ID,
    generationId: generation.generationId,
    maxConcurrency: 1,
    workerId: "worker:stale",
  });
  await firstStarted;
  currentTime = "2026-08-02T10:00:02.000Z";
  const recoveredProgress = await engine.runGeneration({
    actorId: ORGANIZER_ID,
    generationId: generation.generationId,
    maxConcurrency: 1,
    workerId: "worker:recovered",
  });
  assert.equal(recoveredProgress.status, "completed");

  releaseFirst();
  assert.equal((await staleRun).status, "completed");
  const shard = (await repository.listTasks(generation.generationId)).find(
    (task) => task.kind === "recommendation_shard",
  );
  assert.equal(shard?.attempts, 2);
  assert.equal(shard?.output?.kind, "recommendation_shard");
  if (shard?.output?.kind === "recommendation_shard") {
    assert.match(
      shard.output.recommendations[0].recommendations[0].reasons[0],
      /recovered-worker/u,
    );
  }
  const attempts = (
    await repository.listTaskAttempts(generation.generationId)
  ).filter((attempt) => attempt.taskId === shard?.taskId);
  assert.deepEqual(
    attempts.map((attempt) => attempt.outcome),
    ["lease_lost", "completed"],
  );
  assert.equal(attempts[0]?.workerId, "worker:stale");
  assert.equal(attempts[1]?.workerId, "worker:recovered");
  assert.equal(attempts[0]?.finishedAt, "2026-08-02T10:00:02.000Z");
  assert.equal(attempts[1]?.eligibleAt, "2026-08-02T10:00:02.000Z");
  assert.equal(attempts[0]?.providerAdapterDurationMs, null);
  assert.equal(attempts[0]?.domainValidationDurationMs, null);
  assert.equal(attempts[0]?.requestBytes, null);
  assert.equal(attempts[0]?.responseBytes, null);
});

test("memory generation authorization rejects delegates by default", async () => {
  const { engine } = harness();
  await assert.rejects(
    () =>
      engine.createGeneration({
        actorId: "actor:not-organizer",
        capturedSnapshot: capturedSnapshot(participants()),
      }),
    /Event generation access is denied/u,
  );
});

test("an authorized delegate creates an owner-held generation", async () => {
  const configured = configuration();
  const repository = createMemoryEventOperationsRepository({
    canAuthorizeGeneration: ({ actingActorId, capability }) =>
      actingActorId === "actor:operations" && capability === "generation.run",
    configurations: [configured],
  });
  const engine = createEventOperationsEngine({
    aiProvider: createAiProvider(),
    now: () => "2026-08-02T09:00:00.000Z",
    repository,
  });
  const generation = await engine.createGeneration({
    actorId: "actor:operations",
    capturedSnapshot: capturedSnapshot(participants(), configured),
  });
  assert.equal(generation.organizerActorId, ORGANIZER_ID);
});

test("a revoked delegate cannot replay an engine-level publication", async () => {
  let authorized = true;
  const configured = configuration();
  const repository = createMemoryEventOperationsRepository({
    canAuthorizeGeneration: ({ actingActorId }) =>
      authorized && actingActorId === "actor:operations",
    configurations: [configured],
  });
  const engine = createEventOperationsEngine({
    aiProvider: createAiProvider(),
    now: () => "2026-08-02T09:00:00.000Z",
    repository,
  });
  const generation = await engine.createGeneration({
    actorId: "actor:operations",
    capturedSnapshot: capturedSnapshot(participants(), configured),
  });
  await runUntilTerminal(engine, generation.generationId, 8);
  await engine.publishGeneration({
    actorId: "actor:operations",
    generationId: generation.generationId,
  });

  authorized = false;
  await assert.rejects(
    () =>
      engine.publishGeneration({
        actorId: "actor:operations",
        generationId: generation.generationId,
      }),
    /Event generation access is denied/u,
  );
});

test("N=13 tableSize=6 uses balanced non-singleton tables and bounded round-two remix", async () => {
  const values = participants(13).map((participant, index) => ({
    ...participant,
    company: index < 6 ? "Shared Company" : participant.company,
  }));
  const configured = configuration({ shardSize: 3, tableSize: 6 });
  const repository = createMemoryEventOperationsRepository({
    configurations: [configured],
  });
  const engine = createEventOperationsEngine({
    aiProvider: createAiProvider(),
    now: () => "2026-08-02T09:00:00.000Z",
    repository,
    token: () => "lease:balanced",
  });
  const generation = await engine.createGeneration({
    actorId: ORGANIZER_ID,
    capturedSnapshot: capturedSnapshot(values, configured),
    idempotencyKey: "balanced-13-by-6",
  });
  const progress = await runUntilTerminal(engine, generation.generationId, 8);
  assert.equal(progress.status, "completed");
  const published = await engine.publishGeneration({
    actorId: ORGANIZER_ID,
    generationId: generation.generationId,
  });
  assert.deepEqual(
    published.grouping.roundOne.map((table) => table.members.length),
    [5, 4, 4],
  );
  assert.deepEqual(
    published.grouping.roundTwo.map((table) => table.members.length),
    [5, 4, 4],
  );
  const participantById = new Map(
    values.map((participant) => [participant.participantId, participant]),
  );
  for (const table of published.grouping.roundOne) {
    const sharedCompanyCount = table.members.filter(
      (member) =>
        participantById.get(member.participantId)?.company === "Shared Company",
    ).length;
    assert.ok(sharedCompanyCount <= 2);
  }
  const origin = new Map(
    published.grouping.roundOne.flatMap((table) =>
      table.members.map((member) => [
        member.participantId,
        table.tableNumber,
      ] as const),
    ),
  );
  let repeatedPairs = 0;
  let totalPairs = 0;
  for (const table of published.grouping.roundTwo) {
    const originCounts = new Map<number, number>();
    for (const member of table.members) {
      const value = origin.get(member.participantId)!;
      originCounts.set(value, (originCounts.get(value) ?? 0) + 1);
    }
    assert.ok(
      Math.max(...originCounts.values()) <= Math.ceil(table.members.length / 2),
    );
    for (let left = 0; left < table.members.length; left += 1) {
      for (let right = left + 1; right < table.members.length; right += 1) {
        totalPairs += 1;
        if (
          origin.get(table.members[left]!.participantId) ===
          origin.get(table.members[right]!.participantId)
        ) {
          repeatedPairs += 1;
        }
      }
    }
  }
  assert.ok(repeatedPairs / totalPairs <= 0.34);
});

test("R17: publish composes the host's table moves before the freeze; an oversize table is refused", async () => {
  const { composeGrouping, hostTablesFor } = await import("../../features/events/host/storage/matching");
  const { applyMatchingMoves } = await import("../../shared/compute/table-constraints");
  const { engine } = harness();
  const { generation } = await createAndRun(engine, { idempotencyKey: "r17-compose" });
  const directory = new Map(participants().map((participant) => [participant.participantId, participant]));
  let base: Parameters<typeof composeGrouping>[0] | null = null;
  const moved: string[] = [];
  const published = await engine.publishGeneration({
    actorId: ORGANIZER_ID,
    composeGrouping: (grouping) => {
      base = grouping;
      const tables = [...hostTablesFor(grouping.roundOne, 1, directory), ...hostTablesFor(grouping.roundTwo, 2, directory)];
      const [first, second] = tables.filter((table) => table.round === 1);
      const a = first!.members[0]!.participantId;
      const b = second!.members[0]!.participantId;
      moved.push(a, b);
      const swapped = applyMatchingMoves({ tables, unplaced: [] }, [{ participantId: a, round: 1, toTable: second!.table }, { participantId: b, round: 1, toTable: first!.table }]);
      return composeGrouping(grouping, swapped.tables, 8);
    },
    generationId: generation.generationId,
  });
  assert.ok(base, "the hook saw the generated grouping");
  const tableOf = (id: string) => published.grouping.roundOne.find((table) => table.members.some((member) => member.participantId === id))!;
  assert.notEqual(tableOf(moved[0]!).tableNumber, (base! as unknown as { roundOne: Array<{ tableNumber: number; members: Array<{ participantId: string }> }> }).roundOne.find((table) => table.members.some((member) => member.participantId === moved[0]))!.tableNumber);
  assert.equal(tableOf(moved[0]!).memberRationales[moved[0]!], "主催者が配置");
  const { engine: second } = harness();
  const other = await createAndRun(second, { idempotencyKey: "r17-oversize" });
  await assert.rejects(second.publishGeneration({
    actorId: ORGANIZER_ID,
    composeGrouping: (grouping) => composeGrouping(grouping, hostTablesFor(grouping.roundOne, 1, directory).map((table, index) => (index === 0 ? { ...table, members: hostTablesFor(grouping.roundOne, 1, directory).flatMap((item) => item.members) } : { ...table, members: [] })), 3),
    generationId: other.generation.generationId,
  }), /TABLE_TOO_LARGE/u);
});

test("a provider's maxRecommendationShardSize caps the configured shard size (trilingual output, 2026-11-22)", async () => {
  const sizes: number[] = [];
  const baseProvider = createAiProvider();
  const aiProvider: EventOperationsAiProvider = {
    ...baseProvider,
    maxRecommendationShardSize: 2,
    async generateRecommendations(input) {
      sizes.push(input.sources.length);
      return baseProvider.generateRecommendations(input);
    },
  };
  const repository = createMemoryEventOperationsRepository({ configurations: [configuration({ shardSize: 6 })] });
  const engine = createEventOperationsEngine({ aiProvider, repository });
  const generation = await engine.createGeneration({
    actorId: ORGANIZER_ID,
    capturedSnapshot: capturedSnapshot(participants(5), configuration({ shardSize: 6 })),
    idempotencyKey: "shard-cap",
  });
  const progress = await engine.runGeneration({ actorId: ORGANIZER_ID, generationId: generation.generationId, workerId: "worker:shard-cap" });
  assert.equal(progress.status, "completed");
  assert.deepEqual(sizes.sort(), [1, 2, 2]);
});


test("round-two repeat bound follows what the table sizes allow (2026-11-22: 6–10 person events could never publish)", () => {
  assert.equal(maxRoundTwoRepeatRate([6, 6], [6, 6]), 0.4 + 0.05, "2 tables of 6: a perfect 3+3 split still repeats 40%");
  assert.equal(maxRoundTwoRepeatRate([5, 5], [5, 5]), 0.4 + 0.05, "2 tables of 5: 3+2 repeats 4 of 10 pairs");
  assert.equal(maxRoundTwoRepeatRate([4, 4, 4], [4, 4, 4]), 0.34, "3 tables: the 34% target is reachable and stays");
  assert.equal(maxRoundTwoRepeatRate([5, 5, 5, 5], [5, 5, 5, 5]), 0.34);
});

for (const count of [6, 7, 8, 9, 10]) {
  test(`a ${count}-person event with tables of 5 generates and publishes both rounds`, async () => {
    const repository = createMemoryEventOperationsRepository({ configurations: [configuration({ tableSize: 5 })] });
    const engine = createEventOperationsEngine({ aiProvider: createAiProvider(), repository });
    const generation = await engine.createGeneration({ actorId: ORGANIZER_ID, capturedSnapshot: capturedSnapshot(participants(count), configuration({ tableSize: 5 })), idempotencyKey: `small-${count}` });
    const progress = await runUntilTerminal(engine, generation.generationId, 2);
    assert.equal(progress.status, "completed");
    const published = await engine.publishGeneration({ actorId: ORGANIZER_ID, generationId: generation.generationId });
    assert.equal(published.grouping.roundOne.length, 2);
    assert.equal(published.grouping.roundTwo.length, 2);
  });
}
